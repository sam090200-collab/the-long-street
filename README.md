# The Long Street

**Can you stay awake for the ending?** Luci, half angel and half demon, walks down a street turning off the lamps, and tells you about the war between heaven and hell. She will say who won at the last lamp.
When your pulse settles, the story stops where it is and the screen goes dark. Tomorrow it carries on from there. It never tells you to relax.

Built for the Presage SmartSpectra SDK Challenge: Round Two.

## Run it

You need Node.js 20 or newer, a webcam, and a Presage API key from <https://physiology.presagetech.com>.

1. `npm install`
2. Put your key in a file called `presage-key.txt` in this folder (git ignores it), or set `PRESAGE_API_KEY`.
3. `npm start`

No key or camera? Choose **Begin without a camera** for a five-minute version, or run
`npm start -- --simulate` to see the pulse logic with a made-up signal, labelled as simulated on screen.

Tested on Windows 11. The first `npm install` is large because the SDK ships a runtime for every platform.

For a good reading: a small lamp facing you, your face towards the camera, and the laptop on something that doesn't move.

## How the pulse decides

[`src/settle.js`](src/settle.js) takes about one SmartSpectra pulse reading a second.

- Readings that are not marked `stable`, or have confidence under 60, are ignored. So are values outside 35 to 180.
- The median of the first 20 good readings is tonight's starting point.
- You have settled when, over the last 30 seconds, the middle 80% of readings are within 6 bpm of each other and the median is no more than 2 bpm above the starting point. At least 90 seconds must have passed since the starting point was found.
- The closer you are to that, the slower and quieter the voice, the longer the pauses and the dimmer the lamps.
- If the camera loses you, the story carries on. Missing data never counts as settling. After 12 minutes it closes by itself.

These numbers are choices for pacing a story. They are not a measure of sleep, stress or health.

`npm test` checks the rule.

## Privacy

- The camera turns on only after you press the button, and turns off when the story stops.
- The app does not save or send video or pulse readings. SDK telemetry is turned off (`enableTelemetry: false`). The SDK still uses the network to check the API key.
- One bookmark is kept on your computer: the line you reached, the time, and why it stopped. **Erase my place** deletes it.
- No microphone, no AI service.

This is not a medical device, and it does not diagnose or treat anything.

## Credits

**Existing work:** the characters, the street painting and the logo come from [Havenby](https://havenby.com.tw), an earlier project by the same maker.
They were not made for this challenge. The app, the story text, the night lighting and the pulse logic are new.
Everything in `art/` belongs to Havenby and is not covered by the MIT licence.

[SmartSpectra Node SDK](https://presagetech.com/docs/smartspectra-sdk/nodejs) by Presage, under its own licence. Electron and esbuild.
The window setup follows the pattern in the SDK's Electron documentation. Code in this repository is MIT.
