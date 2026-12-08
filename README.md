# Silicon Egypt: Chronicles of the Halo

Silicon Egypt is a browser-based, third-person 3D cyber-fantasy action game built with React, TypeScript, Three.js, and Vite. Play as Princess Katruyah, defend the desert arena from the Crimson Rift, and build your character with spells, loot, equipment, and a branching skill tree.

The game runs entirely in the browser. It does not need a Gemini API key, application server, account, or database. Game saves, audio preferences, and high scores are stored in the current browser's local storage; they are not synced to other browsers or devices.

## Gameplay

- Fight through five increasingly difficult waves of scarabs, stalkers, wraiths, and Anubis wardens. Defeat the Apex Anubis Mech-Warden in wave five to win, then choose to continue into an endless surge.
- Explore a procedurally generated desert arena. Terrain and props stream in as you travel.
- Equip staff, sword, and gun weapons for different attacks, or use Hex Hacker gear to disable enemies and breach towers.
- Cast four spells, dash through danger, and use health, mana, and overdrive consumables.
- Earn experience and shards, find gear and relics, and improve your equipment in the Arsenal & Relic Forge. Spend skill points across the blade, arcana, and sovereign skill branches.
- Pause, resume, restart, or return to the title screen at any time. Runs checkpoint automatically while playing and when paused.
- Review saved adventures and completed-run high scores from the title screen. Adjust music and volume there or during a run.

## Controls

| Input                            | Action                                                                    |
| -------------------------------- | ------------------------------------------------------------------------- |
| `W` `A` `S` `D` or arrow keys    | Move                                                                      |
| Left mouse button or `J`         | Attack / weapon combo                                                     |
| Right mouse button               | Cast Solar Circuit Bolt toward the cursor                                 |
| Hold and drag right mouse button | Rotate the camera                                                         |
| Mouse wheel                      | Zoom the camera                                                           |
| `Z` / `C`                        | Rotate the camera                                                         |
| `1` / `2` / `3` / `4`            | Cast Solar Circuit Bolt / Binary Nova / Crimson Firewall / Halo Sanctuary |
| `Space` or left `Shift`          | Dash                                                                      |
| `Q` / `R` / `F`                  | Use health vial / mana cell / overdrive core                              |
| `E`                              | Open a nearby chest or hack a nearby tower                                |
| `I`                              | Open or close the Arsenal inventory                                       |
| `K`                              | Open or close the skill tree                                              |
| `Escape`                         | Pause, resume, or close an open panel                                     |

Spell casting uses mana and cooldowns. Consumables must be available in your inventory. The game also displays the controls and interaction prompts in the HUD.

## Requirements

- A modern desktop browser with WebGL 2 support (for example, current Chrome, Edge, or Firefox).
- For local development: Bun (recommended; the repository includes `bun.lock`) or Node.js 22.12+ with npm.
- For Docker: Docker Engine or Docker Desktop with Docker Compose.

No environment variables or API credentials are required.

## Run locally

Clone the repository and change into its directory. With Bun:

```sh
bun install --frozen-lockfile
bun run dev
```

Open [http://localhost:3000](http://localhost:3000). Vite serves the development app with hot module replacement.

Alternatively, with Node.js and npm:

```sh
npm install
npm run dev
```

The development server is configured to listen on `127.0.0.1:3000`.

## Run with Docker

The multi-stage `Dockerfile` installs the locked Bun dependencies, builds the static site, and serves the production output with Nginx. Build and start it with Docker Compose:

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). To stop the container, press `Ctrl+C`; to stop and remove the Compose service, run:

```sh
docker compose down
```

To build and run the image without Compose:

```sh
docker build -t silicon-egypt .
docker run --rm -p 3000:80 silicon-egypt
```

The Docker image contains only the built static app and Nginx; it has no game server or persistent save volume. Saves and preferences remain in the player's browser local storage.

## Test and build

Run the test suite, TypeScript check, and production build with Bun:

```sh
bun run test
bun run lint
bun run build
```

The equivalent npm commands are:

```sh
npm test
npm run lint
npm run build
```

`lint` runs `tsc --noEmit`. `build` creates the deployable static site in `dist/`. To serve a local production build for a manual check, run:

```sh
bun run preview
```

Vite's preview server prints the local URL when it starts.

## Formatting

Format source and configuration files with Prettier:

```sh
bun run format
bun run format:check
```

The equivalent npm commands are `npm run format` and `npm run format:check`.

## Saving and browser data

Adventures, high scores, and audio settings are kept in browser local storage for the current site origin. An active run is checkpointed every 10 seconds, when paused, and when the page is hidden or closed. Continue Adventure loads the latest save; Start New Run begins a fresh run. Loading resumes at the saved wave, where that wave's enemies are spawned again. Up to 20 saves and 10 high-score entries are retained in the browser.

Using a different browser, device, or site origin creates a separate local save collection. Clearing that browser's site data removes its saves and preferences.

## Project layout

- `src/` — React UI, game data, Three.js engine, world generation, and game types.
- `tests/` — Node test-runner tests for audio settings, save validation, and world chunks.
- `public/assets/` — Portrait and audio assets copied into the production site.
- `Dockerfile`, `compose.yaml` — Production container build and local Compose service.
