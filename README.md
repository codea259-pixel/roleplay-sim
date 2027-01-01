# roleplay-sim

Sky and Road Simulator: fly, drive and walk, on a built-in island or at a real address anywhere on Earth. It runs in Chrome or as a Windows app.

- 63 real car versions on 33 detailed models, a delivery truck, and 15 aircraft, found by search
- Address search, turn-by-turn directions, house numbers, nearby airports
- Steering wheels, pedals, H-shifters and yokes, with step-by-step setup for any brand
- Traffic, air traffic, autopilot, cruise control, characters, and playing together online

## Run it

You need Node.js 20 or newer.

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

Then open http://localhost:8080 in Chrome.

## Keys

Driving: W and S go and brake, A and D steer, E and Q change gear, Space handbrake, C change view, X get out or in, V cruise control, Z Tesla autopilot, F horn, M map, P pause.

## Windows app

The app is Electron with this folder's `app/`, `game/`, `public/`, `server.mjs`, `package.json` and `node_modules/` in `resources/app`. `app/ffb.c` is the force feedback helper; its build command is at the top of the file, and `ffb.exe` goes in `app/`. `app/setup.nsi` makes the installer.

## Licences

Models and people come from other authors. See [CREDITS.md](CREDITS.md).
