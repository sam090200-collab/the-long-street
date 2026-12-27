// Builds the browser demo into web/dist. `npm run web` also serves it on this computer only.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'web/dist');
let html = await readFile(join(root, 'index.html'), 'utf8');
const head = await readFile(join(root, 'web/head.svg'), 'utf8');
function swap(from, to) {
  if (!html.match(from)) throw new Error(`index.html changed: ${from}`);
  html = html.replace(from, () => to);
}
swap('<title>', '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>');
swap('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="web.css">');
swap(/ muted><\/video>/g, ' muted playsinline></video>');
swap('<div id="residents">', '<img class="still" src="art/luci-still.webp" alt="">\n    <div id="residents">');
swap(/<section class="consent"[\s\S]*?<\/section>/, `<section aria-labelledby="demo-title">
    <h2 id="demo-title">A demo with a made-up signal</h2>
    <ul>
      <li><b>Do nothing</b>, and you are lying still. The story stops by itself in about half a minute.</li>
      <li><b>Press "Turn my head"</b>, and Luci notices. Keep doing it, and the story goes on.</li>
      <li>This page uses no camera. The real app reads your pulse and head movement through a webcam, with the Presage SmartSpectra SDK. The story and the stop rule are the same code, but here the pulse rule runs four times faster.</li>
      <li>Your place in the story is kept in this browser. You can erase it here. This is a story, not a medical or sleep device.</li>
    </ul>
  </section>`);
swap('Turn on camera and begin', 'Begin');
swap(/<p class="small">.*<\/p>/, '<p class="small">Best with sound. <a href="https://youtu.be/yKC7fSSiqYg">Watch it with a real pulse</a> · <a href="https://github.com/sam090200-collab/the-long-street">Get the real app</a></p>');
swap('<div id="meter"', `<div id="act">${head}<button id="turn" class="primary">Turn my head</button></div>
    <div id="meter"`);
swap('<script src="dist/renderer.js"></script>', `<section id="rest" aria-labelledby="rest-title" hidden>
  <h2 id="rest-title">You lay still, so the story stopped.</h2>
  <p>That is what it does when you settle. To hear more, carry on, and press "Turn my head" every ten seconds or so. Luci will keep talking.</p>
  <div class="buttons"><button id="carry" class="primary">Carry on with the story</button><button id="leave">Back to the first page</button></div>
</section>
<p id="back">Tap or press any key to go back.</p>\n<script src="web.js"></script>`);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const f of ['art', 'audio', 'style.css', 'web/web.css']) await cp(join(root, f), join(out, f.replace('web/', '')), { recursive: true });
await writeFile(join(out, 'index.html'), html);
const noSdk = join(root, 'web/no-sdk.js');
const options = { entryPoints: [join(root, 'web/web.js')], bundle: true, outfile: join(out, 'web.js'), format: 'iife', logLevel: 'warning', alias: { '@smartspectra/node-sdk/renderer': noSdk, '@smartspectra/node-sdk/messages': noSdk } };
await esbuild.build(options);
if (process.argv.includes('--serve')) {
  const { port } = await (await esbuild.context({})).serve({ servedir: out, host: '127.0.0.1', port: 8137 });
  console.log(`http://localhost:${port}`);
}
