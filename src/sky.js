import * as THREE from 'three';

/* Painted night skies. Everything is tuned for the lowest 25 degrees, which is
 * the part seen over the rooftops.
 *   dome   : one opaque sphere glued to the camera; gradient, stars, moon or
 *            sun and lit clouds. Six or seven small texture reads per pixel.
 *   aurora : Lapland only, gone at sunrise. Real folded curtains, bent in the vertex shader and
 *            screen-blended in one draw call, so folds overlap and brighten
 *            where we look along the sheet. Hidden parts fail the depth test. */

const D = Math.PI / 180;
const aim = (az, el) => new THREE.Vector3(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D));
const C = hex => new THREE.Color(hex);
const SUNRISE = { right: 16, from: -4, to: 10 }; // degrees, Lapland at dawn

// top, middle and horizon glow; clouds in shade and light; moon or sun
const LOOK = [
  { top: 0x03122e, mid: 0x06304f, low: 0x0c5f73, dark: 0x0a2a44, lit: 0x4fa9a4, lamp: 0xe9f6ff, at: aim(-19, 18.5), size: 1.15, cover: .30, stars: 1, star: 0xd9f1ff },
  { top: 0x0a1747, mid: 0x27418f, low: 0xf08aa2, dark: 0x3a3f86, lit: 0xffa9ae, lamp: 0xfff0cf, at: aim(-21, 16), size: 1.35, cover: .43, stars: .95, star: 0xffd98a },
  { top: 0x080b34, mid: 0x231862, low: 0x9a2ea6, dark: 0x17113f, lit: 0x9a50d0, lamp: 0xffd3ee, at: aim(20, 16), size: 1.7, cover: .60, stars: .5, star: 0xd5c8ff },
  { top: 0x17134a, mid: 0x47348c, low: 0xc678b4, dark: 0x3b2f78, lit: 0xd79ad0, lamp: 0xfff1e2, at: aim(-17, 15), size: 1.9, cover: .57, stars: .7, star: 0xf3e2ff },
  { top: 0x2b3f92, mid: 0xdc4f74, low: 0xffa63a, dark: 0xa03a66, lit: 0xffa858, lamp: 0xfff0b0, at: aim(-9, 8), size: 2.5, cover: .47, stars: .12, star: 0xfff0d0 }
];

/* One tiling 256px texture feeds everything: r and g cloud shapes, b fine
 * streaks for the auroral rays, a broad and slow patches. */
let bytes;
function noiseBytes() {
  if (bytes) return bytes;
  const N = 256;
  bytes = new Uint8Array(N * N * 4);
  let seed = 90210;
  const rnd = () => (seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (seed >>> 0) / 4294967296);
  const layer = new Float32Array(N * N);
  const recipes = [
    [[4, 4, 1], [8, 8, .55], [16, 16, .3], [32, 32, .17], [64, 64, .09]],
    [[6, 6, 1], [12, 12, .6], [24, 24, .36], [48, 48, .2], [96, 96, .1]],
    [[24, 4, .8], [48, 6, 1], [96, 8, .8], [128, 8, .35]],
    [[3, 3, 1], [7, 5, .55], [13, 9, .22]]
  ];
  recipes.forEach((octaves, channel) => {
    layer.fill(0);
    for (const [cols, rows, gain] of octaves) {
      const grid = Float32Array.from({ length: cols * rows }, rnd);
      for (let y = 0, k = 0; y < N; y++) {
        const v = y * rows / N, j = v | 0, g = v - j, q = g * g * g * (g * (g * 6 - 15) + 10);
        const a = j * cols, b = (j + 1) % rows * cols;
        for (let x = 0; x < N; x++, k++) {
          const u = x * cols / N, i = u | 0, f = u - i, p = f * f * f * (f * (f * 6 - 15) + 10), i2 = (i + 1) % cols;
          const m = grid[a + i] + (grid[a + i2] - grid[a + i]) * p, n = grid[b + i] + (grid[b + i2] - grid[b + i]) * p;
          layer[k] += gain * (m + (n - m) * q);
        }
      }
    }
    let lo = 1e9, hi = -1e9;
    for (const v of layer) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let k = 0; k < layer.length; k++) bytes[k * 4 + channel] = 255 * (layer[k] - lo) / (hi - lo);
  });
  return bytes;
}

const shared = /* glsl */`
  precision highp float;
  uniform sampler2D map;
  uniform float t, storm, flash;
  // Breaks up banding in the dark gradients.
  vec3 grain(vec3 c) {
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    return c + (n - .5) / 255.;
  }
  // Broad, slow cloud cover. Shared so that clouds also veil the aurora.
  vec2 cloudSpace(vec3 d) { return d.xz / (max(d.y, 0.) + .27); }
`;

const domeVertex = /* glsl */`
  varying vec3 ray;
  void main() {
    ray = position;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
    gl_Position.z = gl_Position.w * .99999;
  }`;

const domeFragment = /* glsl */`
  ${shared}
  uniform vec3 haze, top, mid, low, dark, lit, lamp, star, at;
  uniform vec3 sun, dawnTop, dawnMid, dawnLow, dawnDark, dawnLit;
  uniform float size, cover, stars, dawn, finale;
  uniform vec2 drift;
  varying vec3 ray;

  // Disc, glare and soft crepuscular rays. Returns light in rgb, disc in a.
  vec4 sunshine(vec3 d, vec3 s, float radius, float px) {
    vec3 R = normalize(cross(s, vec3(0., 1., 0.))), U = cross(R, s);
    vec2 q = vec2(dot(d, R), dot(d, U)) / radius;
    float r = length(q), ahead = step(0., dot(d, s)), aa = px * 1.4 / radius;
    float beams = textureLod(map, vec2(atan(q.y, q.x) * .4774648, t * .004), .5).b;
    vec3 light = vec3(1., .49, .10) * (.50 * exp(-r * .45) + .20 * exp(-r * .15) * (.5 + beams))
      + vec3(1., .80, .38) * .9 * exp(-max(r - .8, 0.) * 2.2);
    return vec4(light, 1. - smoothstep(1. - aa, 1. + aa, r)) * ahead;
  }

  uvec2 pcg(uvec2 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u;
    v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u;
    return v;
  }
  // One star per cell. Rows hold fewer cells higher up, so density is even.
  vec2 field(float az, float el, float n, float px, float keep, float glint) {
    float row = floor(el * n), cells = floor(6.2831853 * n * cos((row + .5) / n));
    float x = (az / 6.2831853 + .5) * cells, col = floor(x);
    uvec2 h = pcg(uvec2(uint(col), uint(row + 300.) * 7u + uint(n) + uint(LOOK) * 977u));
    vec4 r = vec4(float(h.x & 65535u), float(h.x >> 16u), float(h.y & 65535u), float(h.y >> 16u)) / 65535.;
    if (r.z > keep) return vec2(0.);
    vec2 q = (vec2(x - col, el * n - row) - .22 - .56 * r.xy) / (n * px);
    float m = r.z / keep, mag = .07 + .93 * m * m * m * m * m;
    float beat = .68 + .32 * sin(t * (1.3 + 3.6 * r.w) + 40. * r.x) * sin(t * .71 + 25. * r.y);
    float s = exp(-dot(q, q) * mix(.95, .42, glint * m));
    // Four fine points on the brightest ones.
    vec2 a = abs(q);
    s += glint * m * m * .5 * (exp(-a.x * 1.7 - a.y * .27) + exp(-a.y * 1.7 - a.x * .27)) * beat;
    return vec2(s * mag * beat, r.w);
  }

  void main() {
    vec3 d = normalize(ray);
    float px = max(length(fwidth(d)) * .72, 1e-5), h = d.y;
    vec3 color = haze;
    if (h > -.015) {
      float up = max(h, 0.), az = atan(d.x, -d.z), el = asin(min(up, 1.));
      vec2 p = cloudSpace(d);
      float near = max(dot(d, at), 0.);
      vec3 lightAt = at, zenith = top, middle = mid, shade = dark, sunlit = lit;
      float night = 1.;
      #if LOOK == 0
        // Morning starts low around the sun and climbs through rose to gold.
        float east = max(dot(d, sun), 0.), turn = smoothstep(.05, .55, dawn);
        float rise = clamp(dawn * (1.25 + .55 * east * east * east) - .55 * up * (1. - dawn), 0., 1.);
        near = mix(near, east, turn);
        lightAt = normalize(mix(at, sun, turn));
        night = 1. - smoothstep(.10, .62, dawn);
        zenith = mix(top, dawnTop, smoothstep(.1, 1., dawn));
        middle = mix(mix(mid, vec3(.085, .050, .24), smoothstep(.05, .5, rise)), dawnMid, smoothstep(.35, 1., rise));
        shade = mix(dark, dawnDark, smoothstep(.1, .7, rise));
        sunlit = mix(mix(lit, vec3(.56, .15, .36), smoothstep(.08, .5, rise)), dawnLit, smoothstep(.4, 1., rise));
      #endif
      vec4 slow = textureLod(map, vec2(az * .3183099 + t * .0015, .37), 1.);

      // Sky, warmer or brighter around the lamp.
      vec3 glow = low;
      #if LOOK == 2
        glow = mix(vec3(.95, .05, .50), vec3(.05, .20, .90), smoothstep(.32, .68, slow.a));
      #elif LOOK == 0
        glow = mix(mix(low, vec3(.66, .11, .20), smoothstep(.05, .5, rise)), dawnLow, smoothstep(.38, 1., rise));
      #endif
      float reach = 1. + .45 * near * near;
      color = mix(glow, middle, smoothstep(0., .19 * reach, up));
      color = mix(color, zenith, smoothstep(.12, .58 - .10 * (1. - night), up));

      // Clouds: two reads of shape, one towards the light for the lit rim.
      vec2 wind = drift + vec2(.0042, .0011) * t;
      float a = texture2D(map, p * .115 + wind).r;
      float b = texture2D(map, p * .37 + wind * 1.9 + a * .06).g;
      float toward = texture2D(map, (p + normalize(lightAt.xz - p * .22) * .42) * .115 + wind).r;
      float body = a * .64 + b * .36;
      float amount = cover + .30 * storm;
      #if LOOK == 0
        amount += .17 * turn;
      #endif
      float cloud = smoothstep(1. - amount, 1.29 - amount, body + .20 - .16 * smoothstep(.12, .42, up));
      cloud *= 1. - .8 * smoothstep(.975, .9992, near) * (1. - .8 * storm) * BURN; // the lamp burns through
      // Thin, wind-combed veil above.
      float veil = texture2D(map, p * vec2(.09, .26) + wind * 2.6 + .4).g;
      veil = smoothstep(.5, .95, veil + .12 * slow.a) * .42 * (1. - cloud);
      float clear = (1. - cloud * .97) * (1. - veil * .6);

      // Stars
      float gate = smoothstep(.035, .16, up) * clear * stars * (1. - .75 * storm) * night;
      if (gate > .01) {
        vec2 s = field(az, el, 34., px, .62, 0.);
        vec2 g = field(az, el, 9., px, .55, 1.);
        vec3 tint = mix(star, vec3(1.), .35);
        color += gate * (tint * s.x * .75 + mix(star, vec3(.72, .84, 1.), step(.72, g.y)) * g.x * 1.25);
      }

      // Moon
      #if LOOK != 4
        vec3 R = normalize(cross(at, vec3(0., 1., 0.))), U = cross(R, at);
        vec2 q = vec2(dot(d, R), dot(d, U)) / size;
        float r = length(q), ahead = step(0., dot(d, at)), aa = px * 1.4 / size;
        float disc = ahead * (1. - smoothstep(1. - aa, 1. + aa, r)), z = sqrt(max(0., 1. - r * r));
        float sea = r < 1.1 ? textureLod(map, q * .075 + .31, 0.).r : 0.;
        vec3 face = lamp * (.60 + .5 * z) * (1. - .42 * smoothstep(.42, .72, sea));
        float day = smoothstep(-.12, .30, dot(vec3(q, z), PHASE));
        color += lamp * ahead * clear * night * (.20 * exp(-r * .55) + .055 * exp(-r * .13)) * MOON;
        color = mix(color, mix(color * .9 + .008, face, day), disc * (1. - .9 * cloud) * (1. - .5 * storm) * night);
      #endif

      // Light through and under the clouds
      float rim = clamp(.42 + (a - toward) * 2.6 + (b - .5) * .55, 0., 1.);
      float edge = cloud * (1. - cloud) * 4.;
      // High clouds have lost the light at the horizon and turn towards the sky.
      vec3 cream = mix(sunlit, mix(middle, sunlit, .22), smoothstep(.16, .46, up) * (1. - .5 * near * near));
      vec3 puff = mix(shade, cream, rim * (.55 + .45 * near * near));
      puff += glow * .42 * exp(-up * 9.) * (1.2 - rim);
      puff += mix(lamp, sunlit, .5) * edge * pow(near, 40.) * SILVER;
      #if LOOK == 0
        // The aurora lights sky and clouds from behind.
        float wave = slow.a + .25 * sin(az * 5. + t * .07);
        float bloom = exp(-pow((el - .20 - .05 * sin(az * 3.1 + t * .05)) / .125, 2.)) * smoothstep(.15, .85, wave);
        color += vec3(.006, .19, .135) * bloom * (1. - .5 * storm) * night;
        puff += vec3(.01, .30, .20) * bloom * (.4 + rim) * (1. - .5 * storm) * night;
      #endif
      color = mix(color, mix(middle, cream, .45), veil * (.5 + .5 * near));
      color = mix(color, puff * (1. - .35 * storm), cloud * CLOUD);
      color *= 1. - .22 * storm;
      // Lightning inside the clouds
      float strike = exp(-pow((az - .55 * sin(t * .37 + 1.)) * 1.5, 2.));
      color += flash * vec3(.42, .47, .85) * (.06 + .75 * strike * (.25 + cloud * (.3 + b)));

      // Melt into the fog at the horizon
      color = mix(color, haze, exp(-pow(up * HAZE, 1.4)));

      // The sun shines through the haze
      #if LOOK == 0 || LOOK == 4
        float gleam = smoothstep(-.012, .03, h);
      #endif
      #if LOOK == 4
        vec4 fire = gleam * sunshine(d, at, size, px) * (1. - .5 * cloud) * (1. - .7 * storm);
        color = mix(color + fire.rgb, vec3(1., .96, .74), fire.a);
      #elif LOOK == 0
        if (dawn > .002) {
          vec4 fire = gleam * sunshine(d, sun, .0384, px) * (1. - .5 * cloud) * (1. - .7 * storm) * smoothstep(.0, .55, dawn);
          fire.a *= smoothstep(.22, .46, dawn);
          color = mix(color + fire.rgb * mix(vec3(1., .42, .40), vec3(1., .92, .90), dawn), mix(vec3(1., .52, .26), vec3(1., .95, .76), dawn), fire.a);
        }
      #endif
    }
    if(finale>0.){
      float east=max(0.,dot(d,normalize(vec3(.13,.01+finale*.135,-1.))));
      color+=finale*(vec3(.69,.21,.062)*pow(east,12.)+vec3(2.,1.4,.65)*pow(east,1400.)+vec3(.13,.042,.016)*exp(-9.*abs(d.y)));
    }
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb = grain(gl_FragColor.rgb);
  }`;

const auroraVertex = /* glsl */`
  uniform float t;
  varying vec2 at;      // along the curtain, height in the curtain
  varying vec3 fold;    // sheet direction (across, along the view), end fade
  varying vec3 ray;
  varying float id;
  // Plan view of a curtain as (bearing, distance); altitude of its foot is 1.
  vec2 path(float u, float k) {
    float m = .5 + .5 * sin(u * 8.3 + k * 2.4 + t * .037);
    float f = u * (43. + 6. * k) + 1.4 * sin(u * 10. + k * 4. + t * .061) + t * (.085 - .05 * k);
    float c = 2.63 * f - t * .16 + k;
    float th = mix(-2.05, 2.05, u) + (.035 + .125 * m) * sin(f) + .033 * sin(c) + .006 * sin(c * 2.7 + 2.);
    float far = k < .5 ? 4.6 : k < 1.5 ? 6.6 : 3.8;
    float D = far * (1. + .20 * sin(u * 9.4 + k * 1.9 + t * .029) + (.06 + .15 * m) * cos(f + .5) + .035 * cos(c));
    return vec2(th, D);
  }
  void main() {
    float u = position.x, v = position.y, e = .0012;
    id = position.z;
    vec2 p = path(u, id), g = (path(u + e, id) - path(u - e, id)) / (2. * e);
    vec3 dir = vec3(sin(p.x) * p.y, 1. + v * 1.4, -cos(p.x) * p.y);
    at = vec2(u, v);
    fold = vec3(p.y * g.x, g.y, smoothstep(0., .06, u) * smoothstep(1., .94, u));
    ray = normalize(dir);
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * ray, 1.);
    gl_Position.z = gl_Position.w * .99998;
  }`;

const auroraFragment = /* glsl */`
  ${shared}
  uniform vec2 drift;
  uniform float dawn;
  varying vec2 at;
  varying vec3 fold, ray;
  varying float id;
  void main() {
    float u = at.x, v = at.y;
    // Thin glowing sheet: brighter the more we look along it, with the very
    // turn of each fold kept soft so it reads as light and not as glass.
    float across = fold.x * fold.x, turn = across / (across + 190.);
    float dense = (.36 + .80 * min(length(fold.xy) / sqrt(across + 30.), 4.)) * turn;

    vec4 fine = texture2D(map, vec2(u * 5. + id * .37, t * .0085 + id * .21 + v * .015));
    vec4 wide = texture2D(map, vec2(u * 2. - t * .0016 + id * .61, t * .0052 + id * .43));
    float rays = smoothstep(.27, .74, fine.b * .5 + wide.b * .5);
    rays *= .35 + .65 * rays;
    float patches = smoothstep(.22, .70, wide.a + .13 * sin(u * 31. - t * .33 + id * 2.));

    float len = .26 + .46 * wide.r + .42 * rays;
    float x = v / len;
    float foot = smoothstep(0., .035 + .05 * (1. - rays), v);
    float sheet = exp(-2.7 * x) * (.20 + 1.05 * rays);
    float beams = rays * exp(-1.1 * x * x) * .55;
    float hem = exp(-v * 19.) * (.40 + .9 * rays);
    float power = foot * (sheet + beams + hem) * smoothstep(1., .62, v);
    power *= dense * mix(.16, 1., patches) * fold.z;
    power *= .88 + .12 * sin(u * 70. - t * 1.7 + 5. * wide.g);

    vec3 jade = vec3(.012, 1., .30), sea = vec3(.0, .60, .60), violet = mix(vec3(.42, .06, 1.), vec3(1., .08, .52), smoothstep(.05, .5, dawn)), gold = vec3(1., .80, .22);
    float y = v + .10 * (wide.g - .5);
    vec3 c = mix(jade, sea, smoothstep(.16, .42, y));
    c = mix(c, violet, smoothstep(.32, .62, y));
    c = mix(c, gold, exp(-v * 24.) * (.30 + .45 * smoothstep(.45, .75, wide.g)));

    vec3 d = normalize(ray);
    vec2 p = cloudSpace(d);
    float shade = texture2D(map, p * .115 + drift + vec2(.0042, .0011) * t).r;
    power *= 1. - (.45 + .4 * storm) * smoothstep(.62 - .25 * storm, .95 - .2 * storm, shade);
    power *= smoothstep(.02, .10, d.y) * (1. - .45 * storm) * (id < .5 ? 1. : id < 1.5 ? .5 : .55);

    // Daybreak washes it out from the horizon upwards.
    power *= 1. - smoothstep(.12, .72, dawn + .9 * (.26 - d.y) * dawn);

    c = 1. - exp(-c * power * 1.25);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb = max(grain(gl_FragColor.rgb), 0.);
  }`;

function curtains() {
  const cols = 420, rows = 7, sheets = 3, pos = [], idx = [];
  for (let k = 0; k < sheets; k++) for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
    const n = pos.length / 3;
    pos.push(i / cols, (j / rows) ** 1.5, k);
    if (i < cols && j < rows) idx.push(n, n + rows + 1, n + 1, n + 1, n + rows + 1, n + rows + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function makeSky(scene, index = 0) {
  const look = LOOK[index] || LOOK[0], kind = LOOK[index] ? index : 0;
  const map = new THREE.DataTexture(noiseBytes(), 256, 256, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;

  const common = { map: { value: map }, t: { value: 0 }, storm: { value: 0 }, flash: { value: 0 }, dawn: { value: 0 }, drift: { value: new THREE.Vector2(kind * .273, kind * .191) } };
  const haze = C(look.low).lerp(C(look.mid), .4);
  const root = new THREE.Group();
  root.name = 'Sky';

  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({
    name: 'Sky', vertexShader: domeVertex, fragmentShader: domeFragment,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
    defines: {
      LOOK: kind,
      PHASE: ['vec3(.62,.24,.74)', 'vec3(.86,.24,-.10)', 'vec3(-.30,.20,.93)', 'vec3(.30,.25,.92)', 'vec3(0.,0.,1.)'][kind],
      MOON: ['.55', '.9', '.9', '1.', '1.'][kind],
      SILVER: ['.35', '.6', '.2', '.7', '1.1'][kind],
      CLOUD: ['.80', '.90', '.95', '.90', '.92'][kind],
      BURN: ['1.', '1.', '.0', '1.', '1.'][kind],
      HAZE: ['15.', '14.', '12.', '12.', '15.'][kind]
    },
    uniforms: {
      ...common, finale:{value:0}, haze: { value: haze }, top: { value: C(look.top) }, mid: { value: C(look.mid) }, low: { value: C(look.low) },
      dark: { value: C(look.dark) }, lit: { value: C(look.lit) }, lamp: { value: C(look.lamp) }, star: { value: C(look.star) },
      sun: { value: aim(SUNRISE.right, SUNRISE.from) }, dawnTop: { value: C(0x0d2a66) }, dawnMid: { value: C(0xe0689c) }, dawnLow: { value: C(0xffb45c) },
      dawnDark: { value: C(0x7a4a92) }, dawnLit: { value: C(0xffb07c) },
      at: { value: look.at }, size: { value: Math.sin(look.size * D) }, cover: { value: look.cover }, stars: { value: look.stars }
    }
  }));
  dome.name = 'Sky dome';
  dome.renderOrder = -1000;
  dome.frustumCulled = false;
  root.add(dome);

  let aurora;
  if (kind === 0) {
    aurora = new THREE.Mesh(curtains(), new THREE.ShaderMaterial({
      name: 'Aurora', vertexShader: auroraVertex, fragmentShader: auroraFragment, uniforms: common,
      side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false, toneMapped: false,
      // Screen blending: overlapping folds glow without clipping to white.
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
    }));
    aurora.name = 'Aurora';
    aurora.renderOrder = -999;
    aurora.frustumCulled = false;
    root.add(aurora);
  }
  scene.add(root);

  return {
    update(camera, t = 0, storm = 0, flash = 0, dawn = 0) {
      dome.material.uniforms.finale.value=kind?dawn:0;
      common.t.value = t;
      common.storm.value = Math.min(1, Math.max(0, storm));
      common.flash.value = Math.min(1, Math.max(0, flash));
      if (aurora) {
        // Lapland only: the sun climbs from below the horizon.
        const k = common.dawn.value = Math.min(1, Math.max(0, dawn));
        dome.material.uniforms.sun.value.copy(aim(SUNRISE.right, SUNRISE.from + (SUNRISE.to - SUNRISE.from) * k));
        aurora.visible = k < .97;
      }
      if (scene.fog) haze.copy(scene.fog.color);
      // Clouds slide a little as we travel.
      if (camera) common.drift.value.set(kind * .273 + camera.position.x * 2e-5, kind * .191 + camera.position.z * 2.2e-5);
    },
    dispose() {
      root.removeFromParent();
      for (const mesh of root.children) { mesh.geometry.dispose(); mesh.material.dispose(); }
      map.dispose();
      root.clear();
    }
  };
}
