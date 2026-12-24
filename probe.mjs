// One-minute signal test: can this PC and webcam read pulse, closed eyes and stillness?
// Writes numbers only to a git-ignored log. No video is saved.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import readFace from './src/face.js';
import { SmartSpectraSDK, MetricType, CameraSelection, ValidationCode, ProcessingStatus, decodeMetrics } from '@smartspectra/node-sdk';

const SECONDS = 70;
const apiKey = readFileSync(new URL('./presage-key.txt', import.meta.url), 'utf8').trim();
if (!apiKey) {
  console.log('presage-key.txt 還是空的。請把金鑰貼進去、存檔，再執行一次。');
  process.exit(1);
}
const name = (table, code) => Object.keys(table).find((k) => table[k] === code) ?? String(code);
const [camera] = SmartSpectraSDK.availableCameras();
if (!camera) { console.log('找不到鏡頭。'); process.exit(1); }

const t0 = Date.now();
const secs = () => ((Date.now() - t0) / 1000).toFixed(1);
const log = [];
const note = (type, data) => log.push({ t: +secs(), type, ...data });
let pulse, hint = '';

const sdk = new SmartSpectraSDK({ apiKey, requestedMetrics: [MetricType.PULSE_RATE, MetricType.BLINKING, MetricType.FACE_LANDMARKS], enableTelemetry: false });
sdk.on('processingStatus', (s) => { note('status', { s: name(ProcessingStatus, s) }); console.log(secs(), '狀態', name(ProcessingStatus, s)); });
sdk.on('validationStatus', (c, _ts, h) => { hint = name(ValidationCode, c); note('validation', { c: hint, h }); });
sdk.on('metrics', (buf) => {
  const m = decodeMetrics(buf);
  const p = m.cardio?.pulseRate?.at(-1);
  for (const b of m.face?.blinking ?? []) note('blink', { ts: Number(b.timestamp), detected: b.detected, stable: b.stable });
  for (const l of m.face?.landmarks ?? []) {
    const face = readFace(l.value);
    note('face', { ts: Number(l.timestamp), stable: l.stable, count: l.value.length, ...face });
  }
  if (p) { pulse = p; note('pulse', { value: p.value, confidence: p.confidence, stable: p.stable }); }
});
sdk.on('error', (code, message, retryable) => { note('error', { code, message, retryable }); console.log(secs(), '錯誤', code, message); });

sdk.useCamera(CameraSelection.byId(camera.id), { width: 1280, height: 720 });
sdk.start();
console.log(`鏡頭已開啟，請照著畫面上的 >>> 做，不要說話，約 ${SECONDS} 秒。換動作時會嗶一聲。`);
const STEPS = [[0, '眼睛張開，看著螢幕，頭不要動'], [30, '閉上眼睛，頭不要動，聽到下一次嗶聲再張開'], [55, '張開眼睛，頭不要動']];
for (const [at, text] of STEPS) setTimeout(() => {
  if (at) spawn('powershell', ['-NoProfile', '-Command', '[console]::beep(660,700)'], { windowsHide: true });
  note('step', { text });
  console.log(`\n>>> ${text}\n`);
}, at * 1000);
const tick = setInterval(() => console.log(`${secs()} 秒  脈搏 ${pulse?.value?.toFixed(0) ?? '--'}  畫面 ${hint}`), 5000);

let done = false;
async function finish() {
  if (done) return;
  done = true;
  clearInterval(tick);
  writeFileSync(new URL(`./probe-${Date.now()}.log`, import.meta.url), log.map((l) => JSON.stringify(l)).join('\n'));
  console.log(pulse ? '完成：有讀到脈搏。' : '完成：沒有讀到脈搏。');
  await sdk.stopAsync();
  await sdk.destroy();
  process.exit(0);
}
setTimeout(finish, SECONDS * 1000);
process.on('SIGINT', finish);
