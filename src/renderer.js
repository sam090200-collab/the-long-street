'use strict';
const { SmartSpectraSDK, ValidationCode, SmartSpectraErrorCode, MetricType } = require('@smartspectra/node-sdk/renderer');
const { decodeMetrics } = require('@smartspectra/node-sdk/messages');
const { createSettle } = require('./settle');
const readFace = require('./face');
const { STREET, LINES, CLOSING, LOST, again, resume } = require('./story');

const LIMIT_S = { camera: 12 * 60, none: 5 * 60 };
const HINTS = {
  kNoFaceFound: 'I can\'t see your face.', kMultipleFacesFound: 'I can see more than one face.',
  kTooDark: 'It\'s too dark to read you. A small lamp facing you helps.', kTooBright: 'The light on your face is too bright.',
  kChestNotVisible: 'I can see your face, but not your chest. Tilt the screen down a little, or sit further back.',
  kExcessiveMotion: 'You\'re moving, so I\'m not trusting this reading.', kFaceNotForward: 'Turn a little towards the camera.',
  kFaceTooFar: 'You\'re a little far away.', kFaceTooClose: 'You\'re very close to the camera.',
  kFaceNotCentered: 'You\'re off to one side.', kFaceTooHigh: 'Your face is too high in the picture. Tilt the screen up a little.', kFaceTooLow: 'Your face is too low in the picture. Tilt the screen down a little.',
  kFrameRateTooLow: 'The camera is running slowly.', kCameraTuning: 'The camera is adjusting.',
};
const nameOf = (table, code) => Object.keys(table).find((k) => table[k] === code);
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => performance.now() / 1000;

// ---- bookmark: the only thing kept between nights ----
const loadPlace = () => {
  try {
    const p = JSON.parse(localStorage.getItem('place'));
    return p && Number.isInteger(p.line) && LINES[p.line] ? p : null;
  } catch { return null; }
};
const savePlace = (line, why) => localStorage.setItem('place', JSON.stringify({ line, why, at: new Date().toISOString() }));

const WHY = { settled: 'where your pulse settled', timer: 'because it was getting late', you: 'because you stopped it' };
function showDoor() {
  document.body.dataset.scene = 'door';
  luci.forEach((v) => v.pause());
  document.body.style.setProperty('--calm', 0);
  $('panel').hidden = $('controls').hidden = true;
  const place = loadPlace();
  $('bookmark').hidden = $('forget').hidden = !place;
  if (place) {
    const when = new Date(place.at).toLocaleString('en', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
    const tonight = resume(place.line).lost ? 'Luci may have lost her place since.' : 'Tonight carries on from there.';
    $('bookmark').textContent = place.why === 'ending'
      ? `You heard the ending on ${when}. The lamplighter is back at the corner.`
      : place.why === 'settled'
        ? `You missed the ending on ${when}. You got as far as ${LINES[place.line].place}, ${WHY.settled}. ${tonight}`
        : `On ${when} the story stopped at ${LINES[place.line].place}, ${WHY[place.why] ?? ''}. ${tonight}`;
  }
  lightFrom(place ? LINES[resume(place.line).line].stop : 0);
}

// ---- the street ----
const luci = document.querySelectorAll('#luci video');
const HOME = [235, 440]; // the lamp by Havenby's own door, never turned down
const LAMPS = [...STREET.map((s) => s.lamp), HOME];
function drawStreet() {
  $('lamps').innerHTML = LAMPS.map(([x, y]) => `<div class="lamp lit" style="--x:${x}px;--y:${y}px"></div>`).join('');
}
// Moves the painting so this stop's lamp hangs above and to the right of Luci.
function walkTo(stop, who = STREET[stop]?.who) {
  const [x, y] = LAMPS[stop];
  const at = (v, size, view, want) => Math.min(0, Math.max(view - size, want - v)); // never past the painting's edge
  $('world').style.translate = `${at(x, 1904, 1280, 760)}px ${at(y, 1328, 720, 330)}px`;
  for (const img of document.querySelectorAll('#residents img')) img.classList.toggle('here', img.dataset.who === who);
}
function lightFrom(stop) {
  document.querySelectorAll('.lamp').forEach((el, i) => el.classList.toggle('lit', i >= stop));
  walkTo(stop);
}
const lampOut = (stop) => document.querySelectorAll('.lamp')[stop].classList.remove('lit');

// ---- voice ----
// Narration is recorded (audio/<id>.mp3). A missing clip falls back to the computer's voice, then to captions alone.
let voice, clip = null;
const pickVoice = () => { voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('en') && v.localService); };
pickVoice();
speechSynthesis.addEventListener('voiceschanged', pickVoice);

const played = (id, calm) => new Promise((done, fail) => {
  clip = new Audio(`audio/${id}.mp3`);
  clip.volume = 1 - 0.4 * calm;
  clip.onended = clip.onpause = done;
  clip.onerror = fail;
  clip.play().catch(fail);
});
const spoken = (text, calm) => new Promise((done, fail) => {
  if (!voice) return fail();
  const u = new SpeechSynthesisUtterance(text);
  Object.assign(u, { voice, rate: 0.92 - 0.2 * calm, volume: 1 - 0.4 * calm, onend: done, onerror: done });
  speechSynthesis.speak(u);
});
function speak(id, text, calm) {
  $('line').textContent = text;
  return played(id, calm).catch(() => spoken(text, calm)).catch(() => wait(Math.max(2500, text.length * 65)));
}

// ---- signal ----
function openSignal(config, onReading, onFace, onHint, onError) {
  if (config.replay) {
    const t0 = now(), first = config.replay.find((x) => x.t).t;
    const timers = config.replay.map((x) => setTimeout(() => {
      if (x.pulse) return onReading({ ...x.pulse, t: now() });
      onHint(x.hint);
      if (x.face && !x.hint) onFace({ ...x.face, t: now() });
    }, ((x.pulse ?? x).t - first) * 1000 - (now() - t0) * 1000));
    return { start: async () => {}, close: async () => timers.forEach(clearTimeout) };
  }
  if (config.simulated) {
    const t0 = now();
    const id = setInterval(() => {
      const t = now() - t0;
      onFace({ t: now(), x: 640, y: 370, eyes: 100 });
      if (t > 5) onReading({ t: now(), value: Math.max(66, 78 - t / 8) + Math.sin(t / 4), confidence: 95, stable: true });
    }, 1000);
    return { start: async () => {}, close: async () => clearInterval(id) };
  }
  const sdk = new SmartSpectraSDK({ apiKey: config.apiKey, requestedMetrics: [MetricType.PULSE_RATE, MetricType.FACE_LANDMARKS], enableTelemetry: false });
  let lastStamp;
  sdk.on('streamAvailable', (stream) => { $('preview').srcObject = stream; });
  sdk.on('validationStatus', (code) => onHint(HINTS[nameOf(ValidationCode, code)] ?? ''));
  sdk.on('metrics', (buf) => {
    const m = decodeMetrics(buf);
    const f = m.face?.landmarks?.at(-1), face = f?.stable && readFace(f.value);
    if (face) onFace({ t: now(), ...face });
    const p = m.cardio?.pulseRate?.at(-1);
    if (!p || String(p.timestamp) === lastStamp) return; // packets can repeat the newest reading
    lastStamp = String(p.timestamp);
    onReading({ t: now(), value: p.value, confidence: p.confidence, stable: p.stable });
  });
  sdk.on('error', (code, message, retryable) => onError(nameOf(SmartSpectraErrorCode, code) ?? code, message, retryable));
  return {
    start: () => sdk.start(),
    close: async () => {
      $('preview').srcObject = null;
      try { await sdk.stop(); } finally { sdk.destroy(); }
    },
  };
}

// ---- one night ----
let night = null;

async function begin(useCamera) {
  if (night) return;
  $('problem').textContent = '';
  const config = await window.goodnight.config();
  if (useCamera && !config.simulated && !config.apiKey) {
    $('problem').textContent = 'No Presage API key found. Put it in presage-key.txt, or begin without a camera.';
    return;
  }
  const me = night = { stopped: null, lost: null };
  const settle = createSettle();
  let latest = null, face = null, hint = config.simulated ? '' : 'Starting the camera.', signal = null;
  const place = loadPlace();
  const from = resume(place?.line ?? 0);
  let i = from.line;

  document.body.dataset.scene = useCamera && !config.simulated ? 'framing' : 'story';
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) luci.forEach((v) => v.play());
  $('controls').hidden = false;
  $('panel').hidden = $('toggle-panel').hidden = !useCamera;
  $('simulated').textContent = [config.simulated && (config.replay ? 'REPLAYED RECORDING' : 'SIMULATED SIGNAL'), config.logging && 'SAVING A TEST LOG'].filter(Boolean).join(' · ');
  $('simulated').hidden = !$('simulated').textContent;
  $('preview').hidden = config.simulated;
  $('line').textContent = '';
  lightFrom(LINES[i].stop);

  if (useCamera) {
    signal = openSignal(config, (r) => { latest = r; settle.add(r); if (config.logging) window.goodnight.log({ pulse: r }); }, (f) => { settle.addFace(f); face = f; }, (h) => { hint = h; },
      (code, message, retryable) => { console.error('SmartSpectra', code, message, retryable); 
        // Marked retryable, but the SDK has already ended the session by then. A dark room makes webcams this slow.
        if (code === 'kSustainedLowFrameRate') me.lost = 'The camera is too slow to read you, which usually means the room is too dark. Try a small lamp facing you.';
        else if (!retryable) me.lost = `The camera reading stopped (${code}).`;
      });
    signal.start().catch((e) => { console.error(e); me.lost = 'The camera could not start.'; });
  }

  // The SDK reads nothing until the face and chest are both in the picture, so get that right before the lights go down.
  for (let good = 0; document.body.dataset.scene === 'framing' && !me.stopped && !me.lost && !me.anyway && good < 24; good++) {
    if (hint) good = -1;
    $('line').textContent = hint || 'There you are. Get comfortable, and stay like that.';
    await wait(250);
  }
  if (me.stopped || (me.lost && document.body.dataset.scene === 'framing')) {
    $('problem').textContent = me.stopped ? '' : me.lost;
    await signal.close().catch((e) => console.error(e));
    night = null;
    return showDoor();
  }
  $('line').textContent = '';
  document.body.dataset.scene = 'story';

  const startedAt = now();
  let calm = 0, settled = false;
  const ticker = setInterval(() => {
    const s = settle.state(now());
    // Losing the signal must never close the story, and must not keep a camera-length night waiting.
    // Kept once reached: the story can only stop between lines, and the moment may have passed by then.
    settled ||= useCamera && !me.lost && s.settled;
    calm = s.calm;
    document.body.style.setProperty('--calm', calm.toFixed(3));
    if (!useCamera) return;
    if (config.logging) window.goodnight.log({ t: now(), line: i, hint, lost: me.lost, ...s, settled, face });
    $('pulse').firstElementChild.textContent = s.readable && !me.lost ? Math.round(latest.value) : '--';
    $('meter').setAttribute('aria-valuenow', Math.round(calm * 100));
    $('why').textContent = me.lost ? `${me.lost} The story will close on a timer.`
      : (hint || (!s.readable ? 'Looking for your pulse. This takes about half a minute.'
        : s.baseline === null ? 'Finding tonight\'s starting point.'
        : !s.judged ? 'Waiting for half a minute of clear readings.'
        : settled ? 'Settled. The story will stop at this lamp.'
        : `Started near ${Math.round(s.baseline)}. Last half minute: ${Math.round(s.median)}, varying by ${Math.round(s.spread)}. ${s.still ? 'Head still.' : s.drift === null ? 'Still looking for your head.' : 'Your head is moving.'}`));
  }, 500);

  const outOfTime = () => now() - startedAt > (useCamera && !me.lost ? LIMIT_S.camera : LIMIT_S.none);
  let why = null;
  me.leave = () => savePlace(i, 'you'); // closing the window keeps the place too
  if (from.lost) await speak('lost', LOST, 0);
  else if (place && place.why !== 'ending') await speak(`again-${LINES[i].stop}`, again(LINES[i].place), 0);
  while (!me.stopped) {
    const line = LINES[i];
    if (line.first) lightFrom(line.stop);
    await speak(`line-${i}`, line.text, calm);
    if (me.stopped) break; // interrupted: keep this line as the place, so it is heard again
    if (line.last) lampOut(line.stop);
    i = (i + 1) % LINES.length;
    why = i === 0 ? 'ending' : settled ? 'settled' : outOfTime() ? 'timer' : null;
    if (why) break;
    await wait(1100 + 2200 * calm);
  }
  me.leave = null;
  why = me.stopped ? 'you' : why;
  savePlace(i, why);
  clearInterval(ticker);
  $('panel').hidden = $('controls').hidden = true;
  if (signal) await signal.close().catch((e) => console.error(e));
  if (why !== 'you') {
    document.body.dataset.scene = why === 'ending' ? 'ending' : 'closed';
    if (why === 'ending') walkTo(STREET.length);
    for (const [n, text] of CLOSING[why].entries()) { if (me.stopped) break; await speak(`${why}-${n}`, text, why === 'ending' ? calm : 1); await wait(1200); }
    $('line').textContent = '';
    document.body.dataset.scene = 'closed';
    if (!me.stopped) await new Promise((r) => { me.wake = r; }); // stay dark until a key or click
  }
  night = null;
  showDoor();
}

function stop() {
  if (!night) return;
  night.stopped = true;
  clip?.pause();
  speechSynthesis.cancel();
  night.wake?.();
}

$('begin').onclick = () => begin(true);
$('no-camera').onclick = () => begin(false);
$('stop').onclick = stop;
$('anyway').onclick = () => { if (night) night.anyway = true; };
$('forget').onclick = () => { localStorage.removeItem('place'); showDoor(); };
$('toggle-panel').onclick = (e) => {
  const hide = !$('panel').hidden;
  $('panel').hidden = hide;
  e.target.setAttribute('aria-pressed', String(!hide));
  e.target.textContent = hide ? 'Show signal' : 'Hide signal';
};
addEventListener('keydown', (e) => { if (e.key === 'Escape' || night?.wake) stop(); });
addEventListener('click', () => { if (night?.wake) stop(); });

addEventListener('pagehide', () => night?.leave?.());

drawStreet();
showDoor();
