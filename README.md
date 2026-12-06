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

## Game features

- Pause a run with Escape and return to the main menu without closing the game.
- Save a named run from the pause menu; automatic checkpoints are also saved every 10 seconds, when paused, and when leaving the page. Saves and audio settings are stored in this browser.
- Continue Adventure resumes the latest save; Start New Run begins from the beginning.
- Adjust overall game volume or turn background music on/off from the title screen or in-game HUD.
- Completed runs are ranked on the title screen’s High Scores board.

The save captures player progression, vitals, position, wave, score, and kills. Loading resumes at the saved wave with that wave’s enemies respawned.
