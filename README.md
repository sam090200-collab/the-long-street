# The Long Street

**Can you stay awake for the ending?** Luci, half angel and half demon, opens a pop-up book on a rainy night and tells you about the war between heaven and hell, one street lamp at a time. She will say who won at the last lamp.
When your pulse is steady and your head is still, the story stops where it is and the screen goes dark. Tomorrow it carries on from there. It never tells you to relax.

Built for the Presage SmartSpectra SDK Challenge: Round Two.

**[Try it in your browser](https://sam090200-collab.github.io/the-long-street/)**, with no install, key or camera. The signal there is made up: do nothing and the story stops by itself, or press "Turn my head" to keep it going. It uses the same story and stop rule, but the pulse rule runs four times faster. The page is built from [`web/`](web) with `npm run web`.

## Run it

You need Node.js 20 or newer, a webcam, and a Presage API key from <https://physiology.presagetech.com>.

1. `npm install`
2. Put your key in a file called `presage-key.txt` in this folder (git ignores it), or set `PRESAGE_API_KEY`.
3. `npm start`

No key or camera? Choose **Begin without a camera** for a five-minute version, or run
`npm start -- --simulate` to see the logic with a made-up signal, labelled as simulated on screen.
`npm start -- --replay=night-<time>.log` plays a saved test log back through the app, also labelled.

Tested on Windows 11. The first `npm start` downloads Electron, so it takes a little longer.

For a good reading: a small lamp facing you, your face towards the camera, the blanket below your chest, and the laptop on something that doesn't move.

## How your signals decide

[`src/settle.js`](src/settle.js) takes about one SmartSpectra pulse reading a second, and the face landmarks from every frame. Both signals must agree.

- Readings that are not marked `stable`, or have confidence under 40, are ignored. So are values outside 35 to 180.
- The median of the first 20 good readings is tonight's starting point.
- You have settled when, over the last 30 seconds, the middle 80% of readings are within 10 bpm of each other, the median is no more than 3 bpm above the starting point, and the newer half is not climbing (at most 1.5 bpm above the older half). At least 60 seconds must have passed since the starting point was found.
- Your head must also have been still: over the same 30 seconds, the nose moves no more than 12% of the distance between your eyes from one second to the next, in at least 70% of them. One clear turn of the head, and the story waits for 15 quiet seconds, even if it was about to stop.
- The closer you are to that, and the longer the story has run, the quieter the voice, the longer the pauses and the dimmer the lamps.
- Turn your head early on and Luci looks up from her book, the lantern flickers, she says something like "Still awake?", and the paper dragon puffs a little fire ([`src/stir.js`](src/stir.js)). She waits for the end of her sentence, speaks up at most once every 40 seconds, and leaves you alone once you are close to settling.
- If the camera loses you, the story carries on. Missing data never counts as settling. After 12 minutes it closes by itself.

Tried and left out: breathing rate, which was often unstable in our tests, and closed eyes, which blink detection did not show reliably.

In our tests the SDK gave no pulse and no face landmarks while it reported that the chest was not visible. So the app first shows you a mirror, and starts the story once your face and chest are both in the picture.

These numbers are choices for pacing a story. They are not a measure of sleep, stress or health.

`npm test` checks both rules.

## Privacy

- The camera turns on only after you press the button, and turns off when the story stops.
- The app does not save or send video or readings. SDK telemetry is turned off (`enableTelemetry: false`). The SDK still uses the network to check the API key.
- One bookmark is kept on your computer: the line you reached, the time, and why it stopped. **Erase my place** deletes it.
- `npm start -- --log` is for testing: it saves the readings behind each decision to a `night-*.log` file in this folder, and says so on screen.
- No microphone. No AI service runs while you use it: the voice and the moving pictures were made beforehand.

This is not a medical device, and it does not diagnose or treat anything.

## Credits

**Existing work:** the characters, the street painting and the logo come from [Havenby](https://havenby.com.tw), an earlier project by the same maker.
The lantern that answers your signals follows an idea from [Havenby Lantern](https://devpost.com/software/havenby-lantern), also earlier; it was drawn and coded again here.
None of that was made for this challenge. The app, the story text, the night lighting and the signal logic are new.
Everything in `art/` belongs to Havenby and is not covered by the MIT licence.

**Made with AI for this entry:** Luci's narration in `audio/` is an AI voice (VoxCPM2, run locally), made from a real person's recording with their consent. It may not be used to make other voices.
The room, and Luci with her pop-up book, were made with Meta Muse Image 2 and Muse Video 2 on fal, from Havenby's character art. The night town outside the window, and the angel and demon who fly past it, are too.

[SmartSpectra Node SDK](https://presagetech.com/docs/smartspectra-sdk/nodejs) by Presage, under its own licence. Electron and esbuild.
The window setup follows the pattern in the SDK's Electron documentation. Code in this repository is MIT.
