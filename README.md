# roleplay-sim

Sky and Road Simulator: fly, drive and walk, on a built-in island or at a real address anywhere on Earth. It runs in Chrome or as a Windows app.

- 63 real car versions on 33 detailed models, a delivery truck, and 15 aircraft, found by search
- Address search, turn-by-turn directions, house numbers, nearby airports
- Steering wheels, pedals, H-shifters and yokes, with step-by-step setup for any brand
- Jobs with pay: taxi, deliveries, police and airline pilot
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

## One server for everyone

Web players and Windows app players can share one game server.

1. Open https://render.com/deploy?repo=https://github.com/codea259-pixel/roleplay-sim and sign in to Render. It reads `render.yaml` and uses the free plan.
2. When it is running, copy its address, for example `https://roleplay-sim.onrender.com`. Opening that address in Chrome plays the game.
3. Put the address on the first line of `server-address.txt` in this repository. The Windows app reads it at start and joins by itself. Until then, type the address under "Game server address" in the menu.

A free server goes to sleep when nobody has used it for 15 minutes, and takes about a minute to wake up.

## Keys

Driving: W and S go and brake, A and D steer, E and Q change gear, Space handbrake, C change view, X get out or in (also while moving), V cruise control, Z Tesla autopilot, F horn, M map, J jobs, K all controls, P pause.

## Windows app

The app is Electron with this folder's `app/`, `game/`, `public/`, `server.mjs`, `package.json` and `node_modules/` in `resources/app`. `app/ffb.c` is the force feedback helper; its build command is at the top of the file, and `ffb.exe` goes in `app/`. `app/setup.nsi` makes the installer.

## Licences

Models and people come from other authors. See [CREDITS.md](CREDITS.md).
