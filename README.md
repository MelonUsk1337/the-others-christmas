# The Others Christmas 4.6

**Built on an idea by Klaus-Peter Beiersdorf**

One night, five destinations and a sleigh that slides through corners. Take off from Rovaniemi, deliver gifts over Paris and Tokyo, dodge oncoming traffic in New York and watch for moving shadows in the water in Costa Rica. The menus, mission briefings and subtitles are available in English, Swedish, German and French.

## Build and play

Download and extract the repository. Open a terminal in the folder containing `package.json`. Use Node.js with npm. The release was tested with Node.js 26.

```sh
npm install
npm run build
```

Open **The-Others-Christmas.html** in a desktop browser with WebGL 2 and hardware acceleration. Select **Play** to begin or **Choose route** to jump to a destination. The built file is about 133 MB and includes the game, models, music, dialogue and movies. You can play offline without a server or API keys. The first dependency installation normally needs internet access.

For a phone, use a browser over HTTPS and turn the device sideways for a wider view. A static host can serve the generated HTML file as a page. Progress, language and sound settings are kept in the current browser when local storage is available. The optional **Book a meeting** link opens Cal.com.

## First flight

- **Fly through gold rings.** Each miss costs two seconds. Dive for speed and brake into turns. Release the brake at the gold sparks.
- **Throw when Santa lifts a parcel.** Drag upward on the scene with your mouse, trackpad or finger. Drag sideways to aim and farther up to throw longer. Release when the arc turns green. A missed throw costs 100 points.
- **Land low over teal roofs.** Match the wrapped shape to the stocking. Get at least two of the three matches right.
- **Beat the clock.** Deliver to 10 of 15 addresses, including three main stops. Costa Rica requires 12 deliveries including four main stops. Spend earned coins in the workshop to repair the sleigh or upgrade its equipment.

| Action | Keyboard |
| --- | --- |
| Steer and change altitude | A / D and W / S, or arrow keys |
| Turbo and brake | Shift and Z |
| Throw quickly or land | Space |
| Fire snowballs and activate magic | X and N |
| Ring the bell and change camera | J and C |
| Match a stocking or get a hint | 1–4 and H |
| Pause and see current controls | Esc |
| Toggle sound and fullscreen | M and F |

On touchscreens use the left thumb pad and the on-screen buttons. On a standard gamepad, steer with the left stick, use the triggers for boost and braking, and hold the right bumper while aiming with the right stick. Release the bumper to throw.

**Sled Run** starts on the mountainside. Jump with Space and tap A once for a 360°, twice for a 720°, or S for a backflip. Land straight and collect ten stars. In **Elf Hunt**, break the elf's shield by flying through a gold ring, shoot when the reticle turns green and dodge his snowballs. Recover eight gifts in a minute.

## Development

```sh
npm test
```

The 45 test scripts cover route physics, deliveries, collisions, the animated reindeer and piranha, controls, languages, media cues and more. Browser and controller checks simulate device APIs. Try a real phone and controller to assess performance and input feel. The older simulation in `test.mjs` prints a Paris warning at 4 fps. The current quick-throw mechanic is covered separately in `test-quick-frames.mjs` across 60 runs at 4–60 fps.

- `src/game.js` starts the game. `src/run.js` tracks a run, and `src/view.js` coordinates rendering.
- `src/flight.js`, `src/rally.js` and `src/downhill.js` handle flight, street driving and the slope.
- `assets/` contains the 42 game-ready GLB models, fonts, artwork, 12 films, sound effects, film soundtracks and five music tracks. `models/gifts.webp` is the gift sprite sheet. `src/dialogue-bank.json` holds 64 timed in-game voice lines.
- `build.mjs` bundles the source and media into `shell.html`. Run the build again after editing. The repository excludes generated builds and production masters.
- `hosting/country-worker.js` is an optional example for a same-origin `country.json` endpoint. Without a region or saved preference, the game starts in English. A manual selection takes priority.

## Credits and notices

Game design and direction by Klaus-Peter Beiersdorf. Development and testing used OpenAI Codex and Claude. Three.js renders the game and esbuild packages it. The team used Tripo and Blender for 3D assets, OpenAI for title artwork, Suno for music and Kling for cinematic material. The piranha uses a Blender rig animated in real time by the game.

Flight attitude calculations adapt Felix Yang's **Tailfin**. Street handling adapts **spacejack/carphysics2d**. Notices for these projects, Three.js and the Lobster and Barlow Condensed fonts are included in `assets/*-LICENSE.txt` and in the built game. No blanket reuse license is granted here for the original game, artwork, recordings or voices.
