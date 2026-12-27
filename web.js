"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

  // web/no-sdk.js
  var require_no_sdk = __commonJS({
    "web/no-sdk.js"(exports, module) {
      module.exports = {};
    }
  });

  // src/settle.js
  var require_settle = __commonJS({
    "src/settle.js"(exports, module) {
      "use strict";
      var RULES = {
        minConfidence: 40,
        // SDK confidence is 0-100, and 40 is where the SDK itself starts calling pulse stable
        baselineReadings: 20,
        windowS: 30,
        // how much recent pulse is judged at once
        minInWindow: 15,
        maxGapS: 8,
        steadySpread: 10,
        // bpm between the 10th and 90th percentile; a real pulse at rest swung by 5 to 8, moving gave 14 to 18
        maxRise: 1.5,
        // bpm between the older and newer half of the window: steady or falling, not climbing
        baselineMargin: 3,
        // bpm above tonight's own starting point that still counts
        minStoryS: 60,
        // never close sooner than this after tonight's starting point was found
        maxDrift: 0.12,
        // head movement per second, in eye distances: listening quietly measured 0.01 to 0.12, turning 0.65
        minFaceS: 20
        // seconds of the window in which the face was seen
      };
      var quantile = (values, q) => {
        const s = [...values].sort((a, b) => a - b);
        return s[Math.round((s.length - 1) * q)];
      };
      var clamp01 = (x) => Math.min(1, Math.max(0, x));
      function createSettle(rules = RULES) {
        const first = [];
        let recent = [], faces = [];
        let baseline = null, baselineAt = null, calm = 0;
        function add(r) {
          const trusted = r.stable === true && r.confidence >= rules.minConfidence && r.value > 35 && r.value < 180;
          if (!trusted) return;
          recent.push(r);
          if (baseline === null) {
            first.push(r.value);
            if (first.length >= rules.baselineReadings) {
              baseline = quantile(first, 0.5);
              baselineAt = r.t;
            }
          }
        }
        const addFace = (f) => {
          faces.push(f);
        };
        function drift(now) {
          faces = faces.filter((f) => now - f.t <= rules.windowS);
          const seconds = Object.values(Object.groupBy(faces, (f) => Math.floor(f.t))).map((s) => ["x", "y"].map((k) => quantile(s.map((f) => f[k]), 0.5)));
          if (seconds.length < rules.minFaceS) return null;
          const eyes = quantile(faces.map((f) => f.eyes), 0.5);
          return quantile(seconds.slice(1).map(([x, y], i) => Math.hypot(x - seconds[i][0], y - seconds[i][1]) / eyes), 0.7);
        }
        function state(now) {
          recent = recent.filter((r) => now - r.t <= rules.windowS);
          const times = [...recent.map((r) => r.t), now];
          const gap = Math.max(...times.map((t, i) => i ? t - times[i - 1] : 0));
          const readable = recent.length > 0 && now - recent.at(-1).t <= rules.maxGapS;
          const judged = baseline !== null && recent.length >= rules.minInWindow && gap <= rules.maxGapS;
          const values = recent.map((r) => r.value);
          const spread = judged ? quantile(values, 0.9) - quantile(values, 0.1) : null;
          const median = judged ? quantile(values, 0.5) : null;
          const half = (newer) => quantile(recent.filter((r) => now - r.t < rules.windowS / 2 === newer).map((r) => r.value), 0.5);
          const rise = judged ? half(true) - half(false) : null;
          if (judged) {
            calm = 0.5 * clamp01((16 - spread) / (16 - rules.steadySpread)) + 0.5 * clamp01((baseline + 8 - median) / (8 - rules.baselineMargin));
            calm *= clamp01((now - baselineAt) / rules.minStoryS);
          }
          const moved = drift(now);
          const still = moved !== null && moved <= rules.maxDrift;
          const settled = judged && calm === 1 && rise <= rules.maxRise && still;
          return { readable, judged, baseline, median, spread, rise, calm, drift: moved, still, settled };
        }
        return { add, addFace, state };
      }
      module.exports = { createSettle, RULES };
    }
  });

  // src/face.js
  var require_face = __commonJS({
    "src/face.js"(exports, module) {
      "use strict";
      module.exports = function readFace(v) {
        if (v.length < 468) return null;
        const eyes = Math.hypot(v[33].x - v[263].x, v[33].y - v[263].y);
        return eyes ? { x: v[1].x, y: v[1].y, eyes } : null;
      };
    }
  });

  // src/stir.js
  var require_stir = __commonJS({
    "src/stir.js"(exports, module) {
      "use strict";
      var RULES = {
        move: 0.4,
        // eye distances within about a second: real listeners stayed under 0.35 nearly always, a turn passed 0.6
        freshS: 12,
        // a movement older than this is not worth mentioning
        quietS: 15,
        // how long since the last movement before the story may stop
        everyS: 40,
        // she doesn't nag
        maxCalm: 0.6
        // and she lets you be once you are getting close
      };
      function createStir(rules = RULES) {
        let recent = [], before = false, movedAt = -Infinity, seenAt = -Infinity, saidAt = -Infinity;
        function addFace(f) {
          recent = recent.filter((p) => f.t - p.t <= 1.2);
          const from = recent[0];
          const far = !!from && Math.hypot(f.x - from.x, f.y - from.y) / f.eyes >= rules.move;
          if (far && before) movedAt = seenAt = f.t;
          before = far;
          recent.push(f);
        }
        function take(now, calm) {
          if (now - movedAt > rules.freshS || now - saidAt < rules.everyS || calm > rules.maxCalm) return false;
          saidAt = now;
          movedAt = -Infinity;
          return true;
        }
        const moving = (now) => now - seenAt < 1.5;
        const quiet = (now) => now - seenAt >= rules.quietS;
        return { addFace, take, moving, quiet };
      }
      module.exports = { createStir };
    }
  });

  // src/story.js
  var require_story = __commonJS({
    "src/story.js"(exports, module) {
      "use strict";
      var STREET = [
        { place: "the far end of the street", who: null, lines: [
          "I used to fight in the war between heaven and hell. I will tell you who won. It is at the end.",
          "By day I was on the angels' side. By night I was on the demons' side. The hours were terrible.",
          "It went on for about as long as there have been people. So there is no need to hurry.",
          "These days I look after the lamps. Every night, I take my lantern, and I turn them down, one by one.",
          "This is the first. It has always hung a little crooked. Down it goes."
        ] },
        { place: "Nova's wall", who: "nova", lines: [
          "The first great battle was in a fog. Both armies lined up, very early, and nobody could see anybody.",
          "So we waited for it to lift. Ten thousand angels. Ten thousand demons. All of us being extremely quiet.",
          "After a while, someone on the other side sneezed, and someone on our side said, bless you.",
          "By the time the fog had gone, so had most of the armies.",
          "That is Nova, by the wall, with a saucer for the cats. She would have liked that battle. Nobody had to talk.",
          "I turn this lamp down, so the cats can have the dark."
        ] },
        { place: "Pomi's flowerpots", who: "pomi", lines: [
          "Once, we were supposed to fight in a field, but somebody had planted it.",
          "Beans, I think. Small ones, just coming up, in very straight rows.",
          "The general of the demons looked at the beans. The general of the angels looked at the beans.",
          "We all agreed to come back after the harvest. And it was a good year, so then there was another harvest.",
          "Pomi likes that one. She is saying good night to her flowerpots, by name, and none of the names are short.",
          "Down goes the lamp, and the leaves stop for the night."
        ] },
        { place: "the door that Seth is mending", who: "seth", lines: [
          "There was a siege, too. A siege is mostly waiting, with a wall in the middle.",
          "We were outside for the first year. Then it rained, and they let us in, and after that it was hard to say whose siege it was.",
          "The gate squeaked. Every night, somebody from one side or the other got up and oiled it.",
          "Seth is mending a door over there. Nobody asked him to. He says it is a terrible nuisance.",
          "Open. Closed. Open. Closed. There. Not a sound.",
          "And down goes the lamp."
        ] },
        { place: "Kro's window", who: "kro", lines: [
          "On the longest night of the war, I had to guard one end of a bridge, and a demon had to guard the other.",
          "It was cold. He had a blanket. It was quite a wide blanket.",
          "So we guarded the middle.",
          "In the morning, we each reported that the bridge had been held. And it had.",
          "That is Kro, up at the window, knitting a hat. Over, and under, and through. Over, and under, and through.",
          "I turn his lamp down low. He says he can knit in the dark."
        ] },
        { place: "Cherry's step", who: "cherry", lines: [
          "Near the end, somebody decided that we should write down what we were fighting about.",
          "It took a long time. Every so often, someone would read out a page, and the other side would say, oh, we think that too.",
          "They put all the pages in a box, and tied it up with string, and it was a very good knot.",
          "Cherry is out on her step. People tell her things all day, and she keeps them just as carefully.",
          "She is putting the lid on now. It will all still be there in the morning.",
          "So will this lamp. Down it goes."
        ] },
        { place: "the balcony where Feng keeps watch", who: "shen", lines: [
          "And then there was the last morning, which looked like all the other mornings.",
          "I had my armour on. One side was white, and one side was black, and both sides were heavy.",
          "So I took it off, and put it down on the grass. I remember how light my arms were.",
          "All along the hill, I could hear other people putting theirs down, too.",
          "Feng is keeping watch on the balcony. He says he is not tired. He has sat down, though.",
          "There are two lamps here. One for the angel. One for the demon. Down, and down."
        ] }
      ];
      var ENDING = [
        "This is our own front door, and this is the lamp I leave on. So. You wanted to know who won.",
        "Nobody won. Both sides were me, and I wanted to go home.",
        "That was the ending. You stayed up for it. Good night."
      ];
      var LINES = STREET.flatMap(({ place, lines }, stop) => lines.map((text, i) => ({ stop, place, text, first: i === 0, last: i === lines.length - 1 })));
      var CLOSING = {
        ending: ENDING,
        settled: ["That is far enough.", "You will not find out who won tonight. Good night."],
        timer: ["It is late, and I am going home.", "The war will keep. Good night."]
      };
      var STIR = [
        "Still awake?",
        "I saw that.",
        "Oh. You are still here. Good.",
        "The dragon thinks you moved.",
        "No. That was not the ending."
      ];
      var again = (place) => `Last time, we stopped at ${place}.`;
      var FAR = 4;
      var BACK_TO = 3;
      var LOST = "I have lost my place. Let us go back a little, to the door that Seth is mending.";
      function resume(line) {
        const lost = LINES[line].stop >= FAR;
        return { line: lost ? LINES.findIndex((l) => l.stop === BACK_TO) : line, lost };
      }
      module.exports = { STREET, LINES, CLOSING, STIR, LOST, again, resume };
    }
  });

  // src/renderer.js
  var require_renderer = __commonJS({
    "src/renderer.js"() {
      "use strict";
      var { SmartSpectraSDK, ValidationCode, SmartSpectraErrorCode, MetricType } = require_no_sdk();
      var { decodeMetrics } = require_no_sdk();
      var { createSettle } = require_settle();
      var readFace = require_face();
      var { createStir } = require_stir();
      var { STREET, LINES, CLOSING, STIR, LOST, again, resume } = require_story();
      var LIMIT_S = { camera: 12 * 60, none: 5 * 60 };
      var HINTS = {
        kNoFaceFound: "I can't see your face.",
        kMultipleFacesFound: "I can see more than one face.",
        kTooDark: "It's too dark to read you. A small lamp facing you helps.",
        kTooBright: "The light on your face is too bright.",
        kChestNotVisible: "I can see your face, but not your chest. Tilt the screen down a little, or sit further back.",
        kExcessiveMotion: "You're moving, so I'm not trusting this reading.",
        kFaceNotForward: "Turn a little towards the camera.",
        kFaceTooFar: "You're a little far away.",
        kFaceTooClose: "You're very close to the camera.",
        kFaceNotCentered: "You're off to one side.",
        kFaceTooHigh: "Your face is too high in the picture. Tilt the screen up a little.",
        kFaceTooLow: "Your face is too low in the picture. Tilt the screen down a little.",
        kFrameRateTooLow: "The camera is running slowly.",
        kCameraTuning: "The camera is adjusting."
      };
      var nameOf = (table, code) => Object.keys(table).find((k) => table[k] === code);
      var $ = (id) => document.getElementById(id);
      var wait = (ms) => new Promise((r) => setTimeout(r, ms));
      var now = () => performance.now() / 1e3;
      var loadPlace = () => {
        try {
          const p = JSON.parse(localStorage.getItem("place"));
          return p && Number.isInteger(p.line) && LINES[p.line] ? p : null;
        } catch {
          return null;
        }
      };
      var savePlace = (line, why) => localStorage.setItem("place", JSON.stringify({ line, why, at: (/* @__PURE__ */ new Date()).toISOString() }));
      var WHY = { settled: "where your pulse settled", timer: "because it was getting late", you: "because you stopped it" };
      var lamp = (line) => `lamp ${LINES[line].stop + 1} of ${STREET.length}`;
      function showDoor() {
        document.body.dataset.scene = "door";
        luci.forEach((v) => v.pause());
        document.body.style.setProperty("--calm", 0);
        $("panel").hidden = $("controls").hidden = true;
        const place = loadPlace();
        $("bookmark").hidden = $("forget").hidden = !place;
        if (place) {
          const when = new Date(place.at).toLocaleString("en", { weekday: "long", hour: "numeric", minute: "2-digit" });
          const tonight = resume(place.line).lost ? "Luci may have lost her place since." : "Tonight carries on from there.";
          $("bookmark").textContent = place.why === "ending" ? `You heard the ending on ${when}. The lamplighter is back at the corner.` : place.why === "settled" ? `You missed the ending on ${when}. You got as far as ${lamp(place.line)}, ${LINES[place.line].place}, ${WHY.settled}. ${tonight}` : `On ${when} the story stopped at ${LINES[place.line].place}, ${WHY[place.why] ?? ""}. ${tonight}`;
        }
        arrive(place ? LINES[resume(place.line).line].stop : 0);
      }
      var luci = document.querySelectorAll("#stage video[loop]");
      var flame = document.querySelector(".flame");
      var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      var lanterns = $("lanterns");
      lanterns.innerHTML = "<i></i>".repeat(STREET.length);
      function lampsOut(n) {
        document.body.style.setProperty("--out", n);
        [...lanterns.children].forEach((el, k) => {
          el.className = k < n ? "out" : k === n ? "here" : "";
        });
      }
      function arrive(stop2) {
        lampsOut(stop2);
        for (const img of document.querySelectorAll("#residents img")) img.classList.toggle("here", img.dataset.who === STREET[stop2].who);
      }
      flame.onended = () => $("luci").classList.remove("blazing");
      flame.onplaying = () => $("luci").classList.add("blazing");
      function blaze() {
        flame.currentTime = 0;
        flame.play().catch(() => {
        });
      }
      var passes = document.querySelectorAll(".view.pass");
      passes.forEach((v) => {
        v.playbackRate = v.defaultPlaybackRate = 0.75;
        v.ontimeupdate = () => $("stage").classList.toggle("passing", v.currentTime < v.duration - 0.7);
      });
      function flyPast() {
        const v = [...passes].find((p) => p.offsetParent);
        if (v) {
          v.currentTime = 0;
          v.play().catch(() => {
          });
        }
      }
      var voice;
      var clip = null;
      var pickVoice = () => {
        voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith("en") && v.localService);
      };
      pickVoice();
      speechSynthesis.addEventListener("voiceschanged", pickVoice);
      var played = (id, calm) => new Promise((done, fail) => {
        clip = new Audio(`audio/${id}.mp3`);
        clip.volume = 1 - 0.4 * calm;
        clip.onended = clip.onpause = done;
        clip.onerror = fail;
        clip.play().catch(fail);
      });
      var spoken = (text, calm) => new Promise((done, fail) => {
        if (!voice) return fail();
        const u = new SpeechSynthesisUtterance(text);
        Object.assign(u, { voice, rate: 0.92 - 0.2 * calm, volume: 1 - 0.4 * calm, onend: done, onerror: done });
        speechSynthesis.speak(u);
      });
      function speak(id, text, calm) {
        $("line").textContent = text;
        window.goodnight.log({ said: id, at: now(), calm });
        return played(id, calm).catch(() => spoken(text, calm)).catch(() => wait(Math.max(2500, text.length * 65)));
      }
      function openSignal(config, onReading, onFace, onHint, onError) {
        if (config.signal) return config.signal(onReading, onFace, now);
        if (config.replay) {
          const t0 = now(), first = config.replay.find((x) => x.t).t;
          const timers = config.replay.map((x) => setTimeout(() => {
            if (x.pulse) return onReading({ ...x.pulse, t: now() });
            onHint(x.hint);
            if (x.face && !x.hint) onFace({ ...x.face, t: now() });
          }, ((x.pulse ?? x).t - first) * 1e3 - (now() - t0) * 1e3));
          return { start: async () => {
          }, close: async () => timers.forEach(clearTimeout) };
        }
        if (config.simulated) {
          const t0 = now();
          const id = setInterval(() => {
            const t = now() - t0;
            onFace({ t: now(), x: 640, y: 370, eyes: 100 });
            if (t > 5) onReading({ t: now(), value: Math.max(66, 78 - t / 8) + Math.sin(t / 4), confidence: 95, stable: true });
          }, 1e3);
          return { start: async () => {
          }, close: async () => clearInterval(id) };
        }
        const sdk = new SmartSpectraSDK({ apiKey: config.apiKey, requestedMetrics: [MetricType.PULSE_RATE, MetricType.FACE_LANDMARKS], enableTelemetry: false });
        let lastStamp;
        sdk.on("streamAvailable", (stream) => {
          $("preview").srcObject = stream;
          $("preview").play().catch(() => {
          });
        });
        sdk.on("validationStatus", (code) => onHint(HINTS[nameOf(ValidationCode, code)] ?? ""));
        sdk.on("metrics", (buf) => {
          const m = decodeMetrics(buf);
          const f = m.face?.landmarks?.at(-1), face = f?.stable && readFace(f.value);
          if (face) onFace({ t: now(), ...face });
          const p = m.cardio?.pulseRate?.at(-1);
          if (!p || String(p.timestamp) === lastStamp) return;
          lastStamp = String(p.timestamp);
          onReading({ t: now(), value: p.value, confidence: p.confidence, stable: p.stable });
        });
        sdk.on("error", (code, message, retryable) => onError(nameOf(SmartSpectraErrorCode, code) ?? code, message, retryable));
        return {
          start: () => sdk.start(),
          close: async () => {
            $("preview").srcObject = null;
            try {
              await sdk.stop();
            } finally {
              sdk.destroy();
            }
          }
        };
      }
      var night = null;
      async function begin(useCamera) {
        if (night) return;
        $("problem").textContent = "";
        const config = await window.goodnight.config();
        if (useCamera && !config.simulated && !config.apiKey) {
          $("problem").textContent = "No Presage API key found. Put it in presage-key.txt, or begin without a camera.";
          return;
        }
        const me = night = { stopped: null, lost: null };
        const settle = createSettle(), stir = createStir();
        const speed = config.speed ?? 1;
        let latest = null, face = null, hint = config.simulated ? "" : "Starting the camera.", signal = null;
        const place = loadPlace();
        const from = resume(place?.line ?? 0);
        let i = from.line;
        document.body.dataset.scene = useCamera && !config.simulated ? "framing" : "story";
        if (!still) luci.forEach((v) => v.play());
        $("controls").hidden = false;
        $("panel").hidden = $("toggle-panel").hidden = !useCamera;
        $("simulated").textContent = [config.simulated && (config.replay ? "REPLAYED RECORDING" : `SIMULATED SIGNAL${speed > 1 ? ` \xB7 ${speed}\xD7 SPEED` : ""}`), config.logging && "SAVING A TEST LOG"].filter(Boolean).join(" \xB7 ");
        $("simulated").hidden = !$("simulated").textContent;
        $("preview").hidden = config.simulated;
        $("line").textContent = "";
        arrive(LINES[i].stop);
        if (useCamera) {
          signal = openSignal(
            config,
            (r) => {
              latest = r;
              settle.add({ ...r, t: r.t * speed });
              if (config.logging) window.goodnight.log({ pulse: r });
            },
            (f) => {
              settle.addFace({ ...f, t: f.t * speed });
              stir.addFace(f);
              face = f;
            },
            (h) => {
              hint = h;
            },
            (code, message, retryable) => {
              console.error("SmartSpectra", code, message, retryable);
              if (code === "kSustainedLowFrameRate") me.lost = "The camera is too slow to read you, which usually means the room is too dark. Try a small lamp facing you.";
              else if (!retryable) me.lost = `The camera reading stopped (${code}).`;
            }
          );
          signal.start().catch((e) => {
            console.error(e);
            me.lost = "The camera could not start.";
          });
        }
        for (let good = 0; document.body.dataset.scene === "framing" && !me.stopped && !me.lost && !me.anyway && good < 24; good++) {
          if (hint) good = -1;
          $("line").textContent = hint || "There you are. Get comfortable, and stay like that.";
          await wait(250);
        }
        if (me.stopped || me.lost && document.body.dataset.scene === "framing") {
          $("problem").textContent = me.stopped ? "" : me.lost;
          await signal.close().catch((e) => console.error(e));
          night = null;
          return showDoor();
        }
        $("line").textContent = "";
        document.body.dataset.scene = "story";
        const startedAt = now();
        let calm = 0, settled = false, stirs = 0, noticed = false;
        const ticker = setInterval(() => {
          const s = settle.state(now() * speed);
          settled = useCamera && !me.lost && stir.quiet(now()) && (settled || s.settled);
          calm = s.calm;
          document.body.style.setProperty("--calm", calm.toFixed(3));
          if (!useCamera) return;
          lanterns.classList.toggle("stirred", stir.moving(now()));
          if (config.logging) window.goodnight.log({ t: now(), line: i, hint, lost: me.lost, ...s, settled, face });
          $("pulse").firstElementChild.textContent = s.readable && !me.lost ? Math.round(latest.value) : "--";
          $("meter").setAttribute("aria-valuenow", Math.round(calm * 100));
          $("why").textContent = noticed ? "You moved, and Luci noticed." : me.lost ? `${me.lost} The story will close on a timer.` : hint || (!s.readable ? "Looking for your pulse. This takes about half a minute." : s.baseline === null ? "Finding tonight's starting point." : !s.judged ? "Waiting for half a minute of clear readings." : settled ? "Settled. The story will stop at this lamp." : `Started near ${Math.round(s.baseline)}. Last half minute: ${Math.round(s.median)}, varying by ${Math.round(s.spread)}. ${!stir.quiet(now()) ? "Your head just moved." : s.still ? "Head still." : s.drift === null ? "Still looking for your head." : "Your head is moving."}`);
        }, 500);
        const outOfTime = () => now() - startedAt > (useCamera && !me.lost ? LIMIT_S.camera : LIMIT_S.none);
        let why = null;
        me.leave = () => savePlace(i, "you");
        if (from.lost) await speak("lost", LOST, 0);
        else if (place && place.why !== "ending") await speak(`again-${LINES[i].stop}`, again(LINES[i].place), 0);
        while (!me.stopped) {
          const line = LINES[i];
          if (line.first) arrive(line.stop);
          if (!still && calm < 0.6) {
            if (line.first && line.stop > 0) blaze();
            else if (LINES[i - 1]?.first) flyPast();
          }
          await speak(`line-${i}`, line.text, calm);
          if (me.stopped) break;
          if (line.last) lampsOut(line.stop + 1);
          i = (i + 1) % LINES.length;
          why = i === 0 ? "ending" : settled ? "settled" : outOfTime() ? "timer" : null;
          if (why) break;
          await wait(1100 + 2200 * calm);
          if (me.stopped || settled || !stir.take(now(), calm)) continue;
          noticed = true;
          if (!still) blaze();
          const n = stirs++ % STIR.length;
          await speak(`stir-${n}`, STIR[n], calm);
          await wait(1100);
          noticed = false;
        }
        me.leave = null;
        why = me.stopped ? "you" : why;
        savePlace(i, why);
        clearInterval(ticker);
        lanterns.classList.remove("stirred");
        $("panel").hidden = $("controls").hidden = true;
        if (signal) await signal.close().catch((e) => console.error(e));
        if (why !== "you") {
          document.body.dataset.scene = why === "ending" ? "ending" : "closed";
          for (const [n, text] of CLOSING[why].entries()) {
            if (me.stopped) break;
            await speak(`${why}-${n}`, text, why === "ending" ? calm : 1);
            await wait(1200);
          }
          $("line").textContent = why === "ending" ? "You stayed awake for all seven lamps." : `Tonight you reached ${lamp(i)}.`;
          document.body.dataset.scene = "closed";
          if (!me.stopped) await new Promise((r) => {
            me.wake = r;
          });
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
      $("begin").onclick = () => begin(true);
      $("no-camera").onclick = () => begin(false);
      $("stop").onclick = stop;
      $("anyway").onclick = () => {
        if (night) night.anyway = true;
      };
      $("forget").onclick = () => {
        localStorage.removeItem("place");
        showDoor();
      };
      $("toggle-panel").onclick = (e) => {
        const hide = !$("panel").hidden;
        $("panel").hidden = hide;
        e.target.setAttribute("aria-pressed", String(!hide));
        e.target.textContent = hide ? "Show signal" : "Hide signal";
      };
      addEventListener("keydown", (e) => {
        if (e.key === "Escape" || night?.wake) stop();
      });
      addEventListener("click", () => {
        if (night?.wake) stop();
      });
      addEventListener("pagehide", () => night?.leave?.());
      showDoor();
    }
  });

  // web/web.js
  var require_web = __commonJS({
    "web/web.js"() {
      var $ = (id) => document.getElementById(id);
      var TURN_S = 1.2;
      var turnedAt = -Infinity;
      var clock = () => performance.now() / 1e3;
      function signal(onReading, onFace, now) {
        let pulse = 78, n = 0;
        turnedAt = -Infinity;
        const id = setInterval(() => {
          const turned = clock() - turnedAt < TURN_S;
          pulse += turned ? 1.6 : (66 - pulse) * 0.02;
          pulse = Math.min(pulse, 88);
          onFace({ t: now(), x: turned ? 720 : 640, y: 370, eyes: 100 });
          if (++n > 4) onReading({ t: now(), value: pulse + Math.sin(n / 4), confidence: 95, stable: true });
        }, 250);
        return { start: async () => {
        }, close: async () => clearInterval(id) };
      }
      window.goodnight = { config: async () => ({ simulated: true, speed: 4, signal }), log() {
      } };
      $("turn").onclick = () => {
        turnedAt = clock();
        $("head").classList.add("turned");
        setTimeout(() => {
          if (clock() - turnedAt >= TURN_S) $("head").classList.remove("turned");
        }, TURN_S * 1e3 + 20);
      };
      var rest = $("rest");
      function showRest() {
        let why;
        try {
          why = JSON.parse(localStorage.getItem("place")).why;
        } catch {
        }
        const show = document.body.dataset.scene === "closed" && why === "settled" && $("line").textContent.startsWith("Tonight you reached");
        if (show !== rest.hidden) return;
        rest.hidden = !show;
        document.body.classList.toggle("resting", show);
        if (show) $("carry").focus();
      }
      var watch = new MutationObserver(showRest);
      watch.observe(document.body, { attributeFilter: ["data-scene"] });
      watch.observe($("line"), { childList: true });
      rest.addEventListener("click", (e) => {
        if (!e.target.closest("button")) e.stopPropagation();
      });
      addEventListener("keydown", (e) => {
        if (!rest.hidden && e.key !== "Escape") e.stopImmediatePropagation();
      }, true);
      $("carry").onclick = () => setTimeout(() => $("begin").click());
      var players = [new Audio(), new Audio()];
      var turn = 0;
      $("begin").addEventListener("click", () => {
        players.forEach((p) => p.load());
        setTimeout(() => $("turn").focus());
      }, true);
      window.Audio = function(src) {
        const p = players[turn ^= 1];
        p.src = src;
        return p;
      };
      var talk = document.querySelector("#luci .talk");
      talk.addEventListener("loadeddata", () => {
        const c = Object.assign(document.createElement("canvas"), { width: 8, height: 8 }).getContext("2d");
        c.drawImage(talk, 0, 0, 8, 8);
        $("luci").classList.toggle("flat", c.getImageData(0, 0, 1, 1).data[3] > 200);
      });
      require_renderer();
    }
  });
  require_web();
})();
