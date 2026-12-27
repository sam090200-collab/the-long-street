// The browser demo: the app's own story and stop rule, with a signal the visitor acts out. No camera, no key.
'use strict';
const $ = (id) => document.getElementById(id);
const TURN_S = 1.2;
let turnedAt = -Infinity;
const clock = () => performance.now() / 1000;

function signal(onReading, onFace, now) {
  let pulse = 78, n = 0;
  turnedAt = -Infinity;
  const id = setInterval(() => {
    const turned = clock() - turnedAt < TURN_S;
    pulse += turned ? 1.6 : (66 - pulse) * 0.02;
    pulse = Math.min(pulse, 88);
    onFace({ t: now(), x: turned ? 720 : 640, y: 370, eyes: 100 });
    if (++n > 4) onReading({ t: now(), value: pulse + Math.sin(n / 4), confidence: 95, stable: true });
  }, 250); // one simulated second at 4x
  return { start: async () => {}, close: async () => clearInterval(id) };
}
window.goodnight = { config: async () => ({ simulated: true, speed: 4, signal }), log() {} };

$('turn').onclick = () => {
  turnedAt = clock();
  $('head').classList.add('turned');
  setTimeout(() => { if (clock() - turnedAt >= TURN_S) $('head').classList.remove('turned'); }, TURN_S * 1000 + 20);
};

// When the story stops because you lay still, the dark screen says so and offers to carry on.
const rest = $('rest');
function showRest() {
  let why;
  try { why = JSON.parse(localStorage.getItem('place')).why; } catch {}
  // The renderer writes "Tonight you reached lamp ..." once Luci has said good night.
  const show = document.body.dataset.scene === 'closed' && why === 'settled' && $('line').textContent.startsWith('Tonight you reached');
  if (show !== rest.hidden) return;
  rest.hidden = !show;
  document.body.classList.toggle('resting', show);
  if (show) $('carry').focus();
}
const watch = new MutationObserver(showRest);
watch.observe(document.body, { attributeFilter: ['data-scene'] });
watch.observe($('line'), { childList: true });
// Any tap or key leaves the dark screen, so only the buttons and Esc may do that from in here.
rest.addEventListener('click', (e) => { if (!e.target.closest('button')) e.stopPropagation(); });
addEventListener('keydown', (e) => { if (!rest.hidden && e.key !== 'Escape') e.stopImmediatePropagation(); }, true);
$('carry').onclick = () => setTimeout(() => $('begin').click()); // after this click has closed the night

// iPhones only let a player start by itself once a tap has touched it, so two are kept and take turns.
const players = [new Audio(), new Audio()];
let turn = 0;
$('begin').addEventListener('click', () => { players.forEach((p) => p.load()); setTimeout(() => $('turn').focus()); }, true);
window.Audio = function (src) { const p = players[turn ^= 1]; p.src = src; return p; };

// Safari plays these clips without their transparency, which would put Luci in a black box. Then a still picture sits in.
const talk = document.querySelector('#luci .talk');
talk.addEventListener('loadeddata', () => {
  const c = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d');
  c.drawImage(talk, 0, 0, 8, 8);
  $('luci').classList.toggle('flat', c.getImageData(0, 0, 1, 1).data[3] > 200);
});

require('../src/renderer.js');
