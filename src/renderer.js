'use strict';
const { SmartSpectraSDK, ValidationCode, SmartSpectraErrorCode, MetricType } = require('@smartspectra/node-sdk/renderer');
const { decodeMetrics } = require('@smartspectra/node-sdk/messages');
const { createSettle } = require('./settle');
const { STREET, LINES, CLOSING, again } = require('./story');

const LIMIT_S = { camera: 12 * 60, none: 5 * 60 };
const HINTS = {
  kNoFaceFound: 'I can\'t see your face.', kMultipleFacesFound: 'I can see more than one face.',
  kTooDark: 'It\'s too dark to read you. A small lamp facing you helps.', kTooBright: 'The light on your face is too bright.',
  kExcessiveMotion: 'You\'re moving, so I\'m not trusting this reading.', kFaceNotForward: 'Turn a little towards the camera.',
  kFaceTooFar: 'You\'re a little far away.', kFaceTooClose: 'You\'re very close to the camera.',
  kFaceNotCentered: 'You\'re off to one side.', kFaceTooHigh: 'Your face is near the top edge.', kFaceTooLow: 'Your face is near the bottom edge.',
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
  document.body.style.setProperty('--calm', 0);
  $('panel').hidden = $('controls').hidden = true;
  const place = loadPlace();
  $('bookmark').hidden = $('forget').hidden = !place;
  if (place) {
    const when = new Date(place.at).toLocaleString('en', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
    $('bookmark').textContent = place.why === 'ending'
      ? `You heard the ending on ${when}. The lamplighter is back at the corner.`
      : place.why === 'settled'
        ? `You missed the ending on ${when}. You got as far as ${LINES[place.line].place}, ${WHY.settled}. Tonight carries on from there.`
        : `On ${when} the story stopped at ${LINES[place.line].place}, ${WHY[place.why] ?? ''}. Tonight carries on from there.`;
  }
  lightFrom(place ? LINES[place.line].stop : 0);
}

// ---- the street ----
const GAP = 520;
function drawStreet() {
  const walls = ['#1a2239', '#1d2036', '#17243a', '#20233f'];
  $('street').innerHTML = `
    <defs><radialGradient id="g"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".75"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient></defs>
    ${Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 397) % 1280}" cy="${(i * 211) % 380}" r="${1 + (i % 3) * .4}" fill="#cdd6f5" opacity="${.2 + (i % 5) * .1}"/>`).join('')}
    <g id="world">${STREET.map((_, i) => {
      const x = i * GAP, h = 190 + (i * 67) % 110, w = 230 + (i * 41) % 60, top = 640 - h;
      const windows = [0, 1].map((c) => `<rect class="window" x="${x - w + 40 + c * 90}" y="${top + 50}" width="42" height="56" rx="3"/>`).join('');
      return `<g class="stop" data-stop="${i}">
        <path d="M${x - w} 640V${top}l${w / 2} -${50 + (i * 29) % 50}l${w / 2} ${50 + (i * 29) % 50}V640z" fill="${walls[i % 4]}"/>${windows}
        <rect x="${x - w / 2 - 22}" y="560" width="44" height="80" rx="4" fill="#0f1526"/>
        <circle class="glow" cx="${x + 70}" cy="420" r="230" fill="url(#g)"/>
        <path d="M${x + 67} 640V440h6V640z" fill="#39415c"/><path d="M${x + 56} 440l4 -36h20l4 36z" fill="#39415c"/>
        <rect class="flame" x="${x + 63}" y="410" width="14" height="26" rx="6"/></g>`;
    }).join('')}</g>
    <rect y="638" width="1280" height="82" fill="#0a0e1b"/>`;
}
const stops = () => document.querySelectorAll('.stop');
function lightFrom(stop) {
  stops().forEach((el, i) => el.classList.toggle('lit', i >= stop));
  $('world').style.transform = `translateX(${640 - stop * GAP}px)`;
}

// ---- voice ----
// Narration is recorded (audio/<id>.mp3). A missing clip falls back to the computer's voice, then to captions alone.
let voice, clip = null;
const pickVoice = () => { voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('en') && v.localService); };
pickVoice();
speechSynthesis.addEventListener('voiceschanged', pickVoice);

const played = (id, calm) => new Promise((done, fail) => {
  clip = new Audio(`audio/${id}.mp3`);
  clip.playbackRate = 1 - 0.15 * calm; // the pitch stays the same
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
function openSignal(config, onReading, onHint, onError) {
  if (config.simulated) {
    const t0 = now();
    const id = setInterval(() => {
      const t = now() - t0;
      if (t > 5) onReading({ t: now(), value: Math.max(66, 78 - t / 8) + Math.sin(t / 4), confidence: 95, stable: true });
    }, 1000);
    return { start: async () => {}, close: async () => clearInterval(id) };
  }
  const sdk = new SmartSpectraSDK({ apiKey: config.apiKey, requestedMetrics: [MetricType.PULSE_RATE], enableTelemetry: false });
  let lastStamp;
  sdk.on('streamAvailable', (stream) => { $('preview').srcObject = stream; });
  sdk.on('validationStatus', (code) => onHint(HINTS[nameOf(ValidationCode, code)] ?? ''));
  sdk.on('metrics', (buf) => {
    const p = decodeMetrics(buf).cardio?.pulseRate?.at(-1);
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
  let latest = null, hint = '', signal = null;
  const place = loadPlace();
  let i = place?.line ?? 0;

  document.body.dataset.scene = 'story';
  $('controls').hidden = false;
  $('panel').hidden = $('toggle-panel').hidden = !useCamera;
  $('simulated').hidden = !config.simulated;
  $('preview').hidden = config.simulated;
  $('line').textContent = '';
  lightFrom(LINES[i].stop);

  if (useCamera) {
    signal = openSignal(config, (r) => { latest = r; settle.add(r); }, (h) => { hint = h; },
      (code, message, retryable) => { console.error('SmartSpectra', code, message, retryable); if (!retryable) me.lost = `The camera reading stopped (${code}). The story will close on a timer instead.`; });
    signal.start().catch((e) => { console.error(e); me.lost = 'The camera could not start. The story will close on a timer instead.'; });
  }

  const startedAt = now();
  let calm = 0, settled = false;
  const ticker = setInterval(() => {
    const s = settle.state(now());
    // Losing the signal must never close the story, and must not keep a camera-length night waiting.
    settled = useCamera && !me.lost && s.settled;
    calm = s.calm;
    document.body.style.setProperty('--calm', calm.toFixed(3));
    if (!useCamera) return;
    $('pulse').firstElementChild.textContent = s.readable && !me.lost ? Math.round(latest.value) : '--';
    $('meter').setAttribute('aria-valuenow', Math.round(calm * 100));
    $('why').textContent = me.lost
      ?? (hint || (!s.readable ? 'Looking for your pulse. This takes about half a minute.'
        : s.baseline === null ? 'Finding tonight\'s starting point.'
        : !s.judged ? 'Waiting for half a minute of clear readings.'
        : settled ? 'Settled. The story will stop at this lamp.'
        : `Started near ${Math.round(s.baseline)}. Last half minute: ${Math.round(s.median)}, varying by ${Math.round(s.spread)}.`));
  }, 500);

  const outOfTime = () => now() - startedAt > (useCamera && !me.lost ? LIMIT_S.camera : LIMIT_S.none);
  let why = null;
  if (place && place.why !== 'ending') await speak(`again-${LINES[i].stop}`, again(LINES[i].place), 0);
  while (!me.stopped) {
    const line = LINES[i];
    if (line.first) lightFrom(line.stop);
    await speak(`line-${i}`, line.text, calm);
    if (me.stopped) break; // interrupted: keep this line as the place, so it is heard again
    if (line.last) stops()[line.stop].classList.remove('lit');
    i = (i + 1) % LINES.length;
    why = i === 0 ? 'ending' : settled ? 'settled' : outOfTime() ? 'timer' : null;
    if (why) break;
    await wait(1100 + 2200 * calm);
  }
  why = me.stopped ? 'you' : why;
  savePlace(i, why);
  clearInterval(ticker);
  $('panel').hidden = $('controls').hidden = true;
  if (signal) await signal.close().catch((e) => console.error(e));
  if (why !== 'you') {
    document.body.dataset.scene = 'closed';
    stops().forEach((el) => el.classList.remove('lit'));
    for (const [n, text] of CLOSING[why].entries()) { if (me.stopped) break; await speak(`${why}-${n}`, text, why === 'ending' ? calm : 1); await wait(1200); }
    $('line').textContent = '';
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
$('forget').onclick = () => { localStorage.removeItem('place'); showDoor(); };
$('toggle-panel').onclick = (e) => {
  const hide = !$('panel').hidden;
  $('panel').hidden = hide;
  e.target.setAttribute('aria-pressed', String(!hide));
  e.target.textContent = hide ? 'Show signal' : 'Hide signal';
};
addEventListener('keydown', (e) => { if (e.key === 'Escape' || night?.wake) stop(); });
addEventListener('click', () => { if (night?.wake) stop(); });

drawStreet();
showDoor();
