// Two-minute signal test: can this PC and webcam read breathing and pulse?
import { readFileSync, writeFileSync } from 'node:fs';
import { SmartSpectraSDK, CameraSelection, ValidationCode, ProcessingStatus, breathingMetrics, cardioMetrics, decodeMetrics } from '@smartspectra/node-sdk';

const SECONDS = 120;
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
let breathing, pulse, hint = '';

const sdk = new SmartSpectraSDK({ apiKey, requestedMetrics: [...breathingMetrics, ...cardioMetrics], enableTelemetry: false });
sdk.on('processingStatus', (s) => { note('status', { s: name(ProcessingStatus, s) }); console.log(secs(), '狀態', name(ProcessingStatus, s)); });
sdk.on('validationStatus', (c, _ts, h) => { hint = name(ValidationCode, c); note('validation', { c: hint, h }); });
sdk.on('metrics', (buf) => {
  const m = decodeMetrics(buf);
  const b = m.breathing?.rate?.at(-1), p = m.cardio?.pulseRate?.at(-1);
  for (const key of ['upperTrace', 'lowerTrace'])
    for (const s of m.breathing?.[key] ?? []) note(key, { ts: Number(s.timestamp), value: s.value, stable: s.stable });
  if (b) { breathing = b; note('breathing', { value: b.value, confidence: b.confidence, stable: b.stable }); }
  if (p) { pulse = p; note('pulse', { value: p.value, confidence: p.confidence, stable: p.stable }); }
});
sdk.on('error', (code, message, retryable) => { note('error', { code, message, retryable }); console.log(secs(), '錯誤', code, message); });

sdk.useCamera(CameraSelection.byId(camera.id), { width: 1280, height: 720 });
sdk.start();
console.log(`鏡頭已開啟，請坐好、看著螢幕、正常呼吸、不要說話，約 ${SECONDS} 秒。`);
const tick = setInterval(() => console.log(`${secs()} 秒  呼吸 ${breathing?.value?.toFixed(1) ?? '--'}（可信度 ${breathing?.confidence?.toFixed(0) ?? '--'}）  脈搏 ${pulse?.value?.toFixed(0) ?? '--'}  畫面 ${hint}`), 5000);

let done = false;
async function finish() {
  if (done) return;
  done = true;
  clearInterval(tick);
  writeFileSync(new URL(`./probe-${Date.now()}.log`, import.meta.url), log.map((l) => JSON.stringify(l)).join('\n'));
  console.log(breathing && pulse ? '完成：呼吸和脈搏都有數值，準不準要看記錄檔。' : `完成：呼吸${breathing ? '有' : '沒有'}讀到，脈搏${pulse ? '有' : '沒有'}讀到。`);
  await sdk.stopAsync();
  await sdk.destroy();
  process.exit(0);
}
setTimeout(finish, SECONDS * 1000);
process.on('SIGINT', finish);
