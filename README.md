<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/6653261f-f24a-4621-91f1-b898b1d370e8

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Checks

- Run unit tests: `npm test`
- Type-check: `npm run lint`
- Build the production app: `npm run build`

## Game features

- Explore an unbounded generated desert; terrain and low-poly props stream in 64-unit chunks, with distant chunk geometry and instance buffers released as you travel.
- Equip staff, sword, and gun weapons from the Arsenal; swords use close-range combos, while guns fire aimed projectiles.
- Equip Hex Hacker mode to wield a laptop, disable enemies with hacks, and activate arena towers for temporary life-steal, rapid-regeneration, chain-lightning, or overclock buffs. The hacker outfit switches to black.
- Pause a run with Escape and return to the main menu without closing the game.
- Name a new adventure or save a run from the pause menu; automatic checkpoints update that named adventure every 10 seconds, when paused, and when leaving the page. Saves and audio settings are stored in this browser.
- Continue Adventure resumes the latest save; Start New Run begins from the beginning.
- Adjust overall game volume or turn background music on/off from the title screen or in-game HUD.
- Completed runs are ranked on the title screen’s High Scores board.

The save captures player progression, vitals, position, wave, score, and kills. Loading resumes at the saved wave with that wave’s enemies respawned.
