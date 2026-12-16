"use strict";
const $ = (id) => document.getElementById(id),
  val = (id) => $(id).value,
  num = (id) => Number(val(id)),
  on = (id) => $(id).checked;
const canvas = document.querySelector("canvas"),
  pen = canvas.getContext("2d");
for (const el of document.querySelectorAll("[data-range]")) {
  const [id, min, max, value, unit] = el.dataset.range.split(",");
  el.innerHTML =
    '<label for="' +
    id +
    '">' +
    el.textContent +
    '<output></output></label><input type="range">';
  const input = el.lastChild;
  Object.assign(input, { id, min, max, value });
  input.oninput = () =>
    (el.querySelector("output").textContent = input.value + " " + unit);
}
function icon(el, name) {
  el.style.setProperty("--icon", "url(/icons/" + name + ".svg)");
}
document.querySelectorAll("i").forEach((i) => icon(i, i.dataset.i));
let toastTimer;
function notify(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 4800);
}
async function request(url, body) {
  const opts =
    body instanceof FormData
      ? { body }
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        };
  const r = await fetch("/" + url, { method: "POST", ...opts });
  if (!r.ok) throw Error(await r.text());
  return r;
}
const config = JSON.parse(localStorage.hanzi || "{}");
const savedVoice = config.voice;
if (config.source === undefined)
  $("readingTitle").value = "Luyện đọc HSK3 – Một buổi sáng yên bình";
const fields = [
  ...document.querySelectorAll(
    "#settings input,#settings select,#source,#readingTitle",
  ),
];
let library = config.library || [],
  theme = config.theme || 0,
  edits = config.edits || {};
function addOption({ kind, name, id }) {
  if (kind === "bg") return addBackground(name, id);
  $(kind).add(new Option(name, id));
}
library.filter((item) => item.kind === "music").forEach(addOption);
for (const el of fields) {
  if (config[el.id] !== undefined)
    el[el.type === "checkbox" ? "checked" : "value"] = config[el.id];
  el.oninput?.();
}
function persist() {
  for (const el of fields)
    config[el.id] = el.type === "checkbox" ? el.checked : el.value;
  localStorage.hanzi = JSON.stringify({ ...config, library, theme, edits });
}
const backgrounds = [0, 1, 2].map(landscape);
const isVideo = (id) => /\.(mov|mp4|m4v|webm)$/.test(id);
const loadThumbnail = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    loadThumbnail.unobserve(target);
    target.src = target.dataset.src;
  }
});
function addBackground(name, id = "", preset = 0) {
  const btn = document.createElement("button");
  btn.title = name;
  btn.dataset.id = id;
  btn.dataset.theme = preset;
  const thumb = document.createElement("canvas");
  thumb.width = 144;
  thumb.height = 192;
  const label = document.createElement("span");
  label.textContent = name;
  btn.append(thumb, label);
  function paint(src, w, h) {
    const scale = Math.max(144 / w, 192 / h);
    thumb
      .getContext("2d")
      .drawImage(
        src,
        (144 - w * scale) / 2,
        (192 - h * scale) * 0.3,
        w * scale,
        h * scale,
      );
  }
  if (!id) paint(backgrounds[preset], 1080, 1920);
  else {
    const video = isVideo(id);
    const media = video ? document.createElement("video") : new Image();
    media.muted = true;
    media.dataset.src = "/media/" + id + (video ? "#t=0.1" : "");
    media.onerror = () => {
      media.remove();
      btn.disabled = true;
      label.textContent = name + " (không đọc được)";
    };
    media[video ? "onloadeddata" : "onload"] = () => {
      paint(
        media,
        media.videoWidth || media.naturalWidth,
        media.videoHeight || media.naturalHeight,
      );
      media.replaceWith(thumb);
      if (video) {
        media.onerror = null;
        media.onloadeddata = null;
        media.removeAttribute("src");
        media.load();
      }
    };
    thumb.replaceWith(media);
    loadThumbnail.observe(media);

    if (video) {
      const badge = document.createElement("small");
      badge.textContent = "Video";
      btn.append(badge);
    }
  }
  btn.onclick = () => {
    theme = preset;
    $("bg").value = id;
    changeMedia();
  };
  $("themes").append(btn);
}
["Nền đen", "Sơn thủy", "Đêm xanh"].forEach((name, i) =>
  addBackground(name, "", i),
);
library.filter((item) => item.kind === "bg").forEach(addOption);
let bg,
  track,
  narration,
  rows = [],
  step,
  position = 0,
  playing = false,
  started = 0,
  cover = true,
  sound,
  baseTimes,
  previewTimes,
  heading,
  frame,
  version = 0;
const audio = (id) => new Audio("/media/" + id);
function stop(except) {
  playing = false;
  cancelAnimationFrame(frame);
  for (const a of [bg, track, narration, $("review"), recorder.player])
    if (a !== except) a?.pause?.();
  icon($("play").firstElementChild, "play");
}
function changeMedia() {
  stop();
  const list = $("themes");
  for (const btn of list.children) {
    const active =
      btn.dataset.id === val("bg") &&
      (Boolean(val("bg")) || Number(btn.dataset.theme) === theme);
    btn.setAttribute("aria-pressed", String(active));
    if (
      active &&
      (btn.offsetTop < list.scrollTop ||
        btn.offsetTop + btn.offsetHeight > list.scrollTop + list.clientHeight)
    )
      list.scrollTop = btn.offsetTop;
  }
  bg = null;
  track = null;
  if (val("music")) {
    track = audio(val("music"));
    track.loop = true;
    track.onerror = () => notify("Không đọc được nhạc. Hãy chọn lại tệp.");
  }
  if (val("bg")) {
    const video = isVideo(val("bg"));
    bg = video ? document.createElement("video") : new Image();
    bg.muted = true;
    bg.loop = true;
    bg[video ? "onloadeddata" : "onload"] = () => draw();
    bg.onerror = () =>
      notify(
        "Trình duyệt không đọc được nền. Hãy chọn ảnh hoặc video MP4 H.264.",
      );
    bg.src = "/media/" + val("bg");
  }
  persist();
  draw();
}
function measure(text, size, font) {
  pen.font = size + "px " + font;
  return pen.measureText(text).width;
}
function split() {
  const result = [];
  for (const line of val("source")
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean)) {
    const letters = Array.from(line),
      syllables = pinyinPro.pinyin(line, { type: "array" });
    let zh = "",
      py = "";
    function push() {
      if (zh.trim()) result.push({ zh: zh.trim(), py: py.trim() });
      zh = "";
      py = "";
    }
    letters.forEach((c, i) => {
      const han = /\p{Script=Han}/u.test(c),
        punct = /[，。！？、：；,.!?」”）…]/.test(c);
      const p = han
        ? syllables[i] || c
        : {
            "，": ",",
            "。": ".",
            "！": "!",
            "？": "?",
            "、": ",",
            "：": ":",
            "；": ";",
          }[c] || c;
      const space =
        py &&
        !punct &&
        (han || /\p{Script=Han}|[，。！？]/u.test(letters[i - 1]))
          ? " "
          : "";
      if (
        !punct &&
        (measure(zh + c, num("size"), val("font")) > 624 ||
          (on("showPy") &&
            measure(py + space + p, num("pySize"), "Arial") > 616))
      )
        push();
      zh += c;
      py += (py ? space : "") + p;
      if (/[。！？]/.test(c) && !/[”」]/.test(letters[i + 1])) push();
    });
    push();
  }
  return result;
}
// Title positions are measured relative to the first text row, in 720p units.
function layoutTitle() {
  const title = val("readingTitle").trim().replace(/\s+/g, " ");
  if (!title) return null;
  const match = title.match(
    /^(Luyện đọc HSK\s*\d+(?:[–-]\d+)?)\s+[–—-]\s+(.+)$/iu,
  );
  const topic = match ? match[2] : title;
  const words = topic.match(/\p{Script=Han}|[^\s\p{Script=Han}]+| +/gu);
  let lines, size;
  pen.save();
  for (size = 50; size >= 30; size -= 2) {
    pen.font = "bold " + size + "px " + val("font");
    lines = [];
    let line = "";
    for (const word of words) {
      if (line.trim() && pen.measureText(line + word).width > 624) {
        lines.push(line.trim());
        line = "";
      }
      line += word;
    }
    if (line.trim()) lines.push(line.trim());
    if (lines.length <= 3 || size === 30) break;
  }
  pen.restore();
  const bottom =
    (on("showPy") ? num("pySize") * 0.8 : 0) +
    num("size") * 0.5 +
    60 +
    size * 0.5;
  const first = bottom + (lines.length - 1) * size * 1.25;
  return {
    lines,
    size,
    level: match?.[1],
    first,
    offset: first + (match ? size * 0.6 + 32 : 0),
  };
}
function drawTitle(ctx, top) {
  if (!heading) return;
  const { level, offset, first, lines, size } = heading;
  ctx.save();
  function line(text, y, font, color) {
    if (y <= 105) return;
    ctx.globalAlpha = Math.min(1, (y - 105) / 90);
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(text, 360, y, 624);
  }
  if (level) line(level, top - offset, "bold 32px Arial", val("pyColor"));
  lines.forEach((text, i) =>
    line(
      text,
      top - first + i * size * 1.25,
      "bold " + size + "px " + val("font"),
      val("color"),
    ),
  );
  ctx.restore();
}
function rebuild() {
  stop();
  version++;
  heading = layoutTitle();
  const next = split();
  if (
    JSON.stringify(next) !==
    JSON.stringify(rows.map(({ zh, py }) => ({ zh, py })))
  ) {
    sound = null;
    baseTimes = null;
    narration = null;
    rows = next;
    $("pairs").replaceChildren();
    rows.forEach((r, i) => {
      const pair = document.createElement("div"),
        index = document.createElement("small"),
        input = document.createElement("input");
      index.textContent = String(i + 1).padStart(2, "0");
      r.key = i + "|" + r.zh;
      input.value = edits[r.key] ?? r.py;
      input.placeholder = "Nhập pinyin";
      input.title = "Chỉnh pinyin";
      input.oninput = () => {
        edits[r.key] = input.value;
        persist();
        draw();
      };
      pair.append(index, r.zh, input);
      $("pairs").append(pair);
    });
  }
  $("count").textContent =
    Array.from(val("source").replace(/\s/g, "")).length + " ký tự";
  $("lines").textContent = rows.length + " dòng";
  step = num("size") * 1.36 + (on("showPy") ? num("pySize") * 1.35 : 0) + 67;
  const rate = 1 + num("rate") / 100;
  if (baseTimes) previewTimes = baseTimes.map((t) => t / rate);
  else {
    previewTimes = [0];
    for (const row of rows) {
      const estimate = Array.from(row.zh).length / 4 + 0.25;
      previewTimes.push(previewTimes.at(-1) + estimate / rate);
    }
  }
  $("rate").previousSibling.querySelector("output").textContent =
    rate.toFixed(2).replace(".", ",") + "×";
  $("rateHint").textContent = useTTS()
    ? "Chữ cuộn theo tốc độ giọng đọc."
    : "Bật “Đọc theo bài” để áp dụng tốc độ này cho video.";
  recorder.update();
  $("speed").disabled = useTTS();
  $("speed").previousSibling.querySelector("output").textContent = useTTS()
    ? "Theo giọng đọc"
    : val("speed") + " s/dòng";
  position = 0;
  cover = true;
  if (bg?.duration) bg.currentTime = 0;
  persist();
  draw();
}
function useTTS() {
  return !on("useRecording") && on("speech");
}
function voiced() {
  return useTTS() && sound;
}
// Begin with the first Chinese line and its pinyin fully visible.
const openingY = 1280 * 0.625;
function scrollDuration() {
  return (
    (Math.max(0, rows.length - 1) + (openingY + step / 2) / step) * num("speed")
  );
}
function duration() {
  return useTTS()
    ? (sound?.times ?? previewTimes).at(-1) + 2.4
    : Math.max(scrollDuration(), recorder.active?.seconds || 0);
}
function firstY(t) {
  if (cover) {
    const centered = 640 - step * Math.min(2, (rows.length - 1) / 2);
    return heading
      ? Math.max(230 + heading.offset, centered + heading.offset / 2)
      : centered;
  }
  const start = openingY;
  if (!useTTS()) {
    const y = start - (t * step) / num("speed");
    if (recorder.recording || recorder.active?.seconds > scrollDuration()) {
      return Math.max(y, 640 - (rows.length - 1) * step);
    }
    return y;
  }
  const times = sound?.times ?? previewTimes,
    x = t - 1.2;
  if (x <= 0) return start - ((start - 640) * t) / 1.2;
  if (x >= times.at(-1))
    return (
      640 - step * rows.length - ((x - times.at(-1)) * (640 - step / 2)) / 1.2
    );
  const i = times.findIndex((s) => s > x) - 1;
  return 640 - step * (i + (x - times[i]) / (times[i + 1] - times[i]));
}
function clock(t) {
  return [Math.floor(t / 60), Math.floor(t % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function draw(t = position, ctx = pen) {
  const w = ctx.canvas.width,
    h = ctx.canvas.height;
  ctx.save();
  ctx.scale(w / 720, h / 1280);
  const image = bg || backgrounds[theme],
    iw = image.videoWidth || image.width,
    ih = image.videoHeight || image.height;
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 720, 1280);
  if (iw && ih) {
    const scale = Math.max(720 / iw, 1280 / ih);
    ctx.drawImage(
      image,
      (720 - iw * scale) / 2,
      (1280 - ih * scale) / 2,
      iw * scale,
      ih * scale,
    );
    ctx.fillStyle = "rgba(0,0,0," + num("dim") / 100 + ")";
    ctx.fillRect(0, 0, 720, 1280);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowBlur = 5;
  ctx.shadowColor = "#0007";
  const top = firstY(t);
  drawTitle(ctx, top);
  rows.forEach((row, i) => {
    const y = top + i * step;
    if (y < -step || y > 1280 + step) return;
    ctx.globalAlpha = Math.max(
      0,
      Math.min(1, (y - 66) / 155, (1260 - y) / 155),
    );
    ctx.font = "500 " + val("size") + "px " + val("font");
    ctx.fillStyle = val("color");
    ctx.fillText(
      row.zh,
      360,
      y - (on("showPy") ? num("pySize") * 0.8 : 0),
      654,
    );
    if (on("showPy")) {
      ctx.font = val("pySize") + "px Arial";
      ctx.fillStyle = val("pyColor");
      ctx.fillText(edits[row.key] ?? row.py, 360, y + num("size") * 0.64, 654);
    }
  });
  if (on("mark") && val("brand")) {
    ctx.globalAlpha = 0.8;
    ctx.font = "500 24px Arial";
    ctx.fillStyle = "white";
    ctx.fillText(val("brand"), 360, 64, 620);
  }
  ctx.restore();
  if (ctx === pen) {
    const estimated = useTTS() && !sound && !baseTimes;
    $("time").textContent =
      clock(t) + " / " + (estimated ? "≈" : "") + clock(duration());
    $("seek").value = (t / duration()) * 1000;
  }
}
function ensure(forRecording = false) {
  if (
    !forRecording &&
    on("useRecording") &&
    (!recorder.active || recorder.player?.error)
  )
    throw Error("Hãy ghi âm, chọn bản thu khác hoặc tắt Tự thu âm.");
  if (!rows.length) throw Error("Hãy nhập bài đọc.");
  if (rows.length > 300)
    throw Error("Hãy chia bài thành các phần dưới 300 dòng.");
  if (bg && !(bg.videoWidth || bg.naturalWidth))
    throw Error("Nền chưa sẵn sàng. Hãy kiểm tra tệp.");
  if (!forRecording && track?.error) throw Error("Hãy chọn lại nhạc nền.");
}
async function prepare(sample = false) {
  $("render").disabled = true;
  $("play").disabled = true;
  $("record").disabled = true;
  $("listen").disabled = true;
  $("saved").textContent = "Đang tạo giọng đọc…";
  try {
    return await synthesize(sample);
  } finally {
    $("render").disabled = $("job").open;
    $("play").disabled = false;
    $("record").disabled = false;
    $("listen").disabled = false;
    $("saved").textContent = "Đã lưu trên máy";
  }
}
async function synthesize(sample) {
  if (!val("voice"))
    throw Error("Hãy cài giọng Mandarin trên Windows rồi mở lại ứng dụng.");
  const body = {
    lines: rows.slice(0, sample ? 1 : undefined).map((r) => r.zh),
    rate: num("rate"),
    pitch: num("pitch"),
    voice: val("voice"),
  };
  const token = version;
  const result = await (await request("speech", body)).json();
  if (token !== version) return false;
  if (sample) {
    sound = null;
    narration = new Audio("/temp/" + result.id);
    await narration.play();
    return true;
  }
  baseTimes = result.times.map((t) => t * (1 + body.rate / 100));
  previewTimes = result.times;
  sound = result;
  narration = new Audio("/temp/" + result.id);
  draw();
  return true;
}
function sync() {
  if (bg?.duration) bg.currentTime = position % bg.duration;
  if (track?.duration) {
    track.volume = num("volume") / 100;
    track.currentTime = position % track.duration;
  }
  if (recorder.active)
    recorder.player.currentTime = Math.min(position, recorder.active.seconds);
  if (voiced()) narration.currentTime = Math.max(0, position - 1.2);
}
function tick() {
  if (!playing) return;
  position = Math.min((performance.now() - started) / 1000, duration());
  if (voiced() && position >= 1.2 && narration.paused && !narration.ended)
    narration.play().catch(() => {
      stop();
      notify("Không phát được giọng đọc");
    });
  draw();
  if (position >= duration()) stop();
  else frame = requestAnimationFrame(tick);
}
async function play() {
  if (playing) return stop();
  stop();
  ensure();
  if (useTTS() && !sound && !(await prepare())) return;
  if (position >= duration()) position = 0;
  cover = false;
  sync();
  if (track) {
    track.volume = num("volume") / 100;
    await track.play();
  }
  if (bg?.play) await bg.play();
  if (recorder.active && position < recorder.active.seconds) {
    try {
      await recorder.player.play();
    } catch {
      stop();
      throw Error("Không phát được bản thu. Hãy chọn lại.");
    }
  }
  playing = true;
  icon($("play").firstElementChild, "pause");
  started = performance.now() - position * 1000;
  tick();
}
function action(id, fn) {
  $(id).onclick = async () => {
    $(id).disabled = true;
    try {
      await fn();
    } catch (e) {
      notify(e.message);
    } finally {
      $(id).disabled = false;
    }
  };
}
action("play", play);
action("listen", () => {
  stop();
  ensure();
  return prepare(true);
});
$("restart").onclick = () => {
  stop();
  position = 0;
  cover = true;
  sync();
  draw();
};
$("seek").oninput = () => {
  stop();
  cover = false;
  position = (num("seek") / 1000) * duration();
  sync();
  draw();
};
$("settings").oninput = (e) => {
  if (e.target.id === "review") return;
  if (e.target.id === "bg") theme = 0;
  if (["bg", "music"].includes(e.target.id)) return changeMedia();
  if (e.target.id === "voice") baseTimes = null;
  if (["rate", "pitch", "voice"].includes(e.target.id)) sound = null;
  rebuild();
};
$("readingTitle").oninput = () => {
  $("undoAI").hidden = true;
  stop();
  cover = true;
  position = 0;
  heading = layoutTitle();
  persist();
  draw();
};
$("source").oninput = () => {
  $("undoAI").hidden = true;
  edits = {};
  rebuild();
};
$("clear").onclick = () => {
  $("readingTitle").value = "";
  $("source").value = "";
  $("source").oninput();
  $("source").focus();
};
function pick(kind, accept) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (kind === "source") {
        $("source").value = await file.text();
        $("source").oninput();
        return;
      }
      const form = new FormData();
      form.append("file", file);
      const { id } = await (await request("media", form)).json();
      const entry = { id, kind, name: file.name };
      library.push(entry);
      addOption(entry);
      $(kind).value = id;
      changeMedia();
    } catch {
      notify(
        "Không nhập được tệp. Kiểm tra định dạng và kích thước (tối đa 1 GB).",
      );
    }
  };
  input.click();
}
$("background").onclick = () =>
  pick("bg", ".jpg,.jpeg,.png,.webp,.mp4,.mov,.m4v,.webm");
$("addMusic").onclick = () => pick("music", ".mp3,.m4a,.aac,.ogg,.wav,.flac");
$("load").onclick = () => pick("source", ".txt");
$("save").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([val("source")], { type: "text/plain;charset=utf-8" }),
  );
  a.download = "Bai-doc.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("folder").onclick = () => request("folder", {});
const aiFields = [
  "model",
  "prompt",
  "topic",
  "level",
  "length",
  "temperature",
  "genre",
  "script",
];
async function aiCall(method, data) {
  if (!window.hanziAI)
    throw Error("Mở Hanzi Studio bằng ứng dụng desktop để dùng Gemini.");
  const result = await window.hanziAI[method](data);
  if (result.error) throw Error(result.error);
  return result.value;
}
function fillAI(settings) {
  for (const id of aiFields) $(id).value = settings[id];
  $("key").value = "";
  $("deleteKey").hidden = !settings.hasKey && !settings.locked;
  if (settings.locked)
    $("err").textContent =
      "Không đọc được khóa trên tài khoản này. Xóa khóa cũ rồi nhập lại.";
  $("key").placeholder = settings.hasKey
    ? "••••••••••••  Nhập khóa mới để thay thế"
    : "Nhập API key Gemini";
  $("keyStatus").textContent = settings.hasKey
    ? "Đã lưu khóa mã hóa trên máy này."
    : "Khóa được mã hóa theo tài khoản hệ điều hành.";
}
async function openAI(settings) {
  stop();
  $("err").textContent = "";
  fillAI(settings || (await aiCall("settings")));
  $("gen").showModal();
  if (!val("key") && !$("deleteKey").hidden) $("topic").focus();
}
action("aiSettings", () => openAI());
$("close").onclick = () => $("gen").close();
$("gen").onclose = () => {
  $("key").value = "";
};
action("deleteKey", async () => {
  if (!confirm("Xóa khóa Gemini đã lưu trên máy?")) return;
  try {
    fillAI(await aiCall("removeKey"));
    $("err").textContent = "";
  } catch (e) {
    $("err").textContent = e.message;
  }
});
action("saveAI", async () => {
  try {
    const input = Object.fromEntries(aiFields.map((id) => [id, val(id)]));
    await aiCall("save", { ...input, key: val("key") });
    $("gen").close();
    notify("Đã lưu cài đặt Gemini trên máy.");
  } catch (e) {
    $("err").textContent = e.message;
  }
});
let previousAI;
$("undoAI").onclick = () => {
  if (!previousAI) return;
  $("readingTitle").value = previousAI.title;
  $("source").value = previousAI.text;
  edits = previousAI.edits;
  previousAI = null;
  $("undoAI").hidden = true;
  rebuild();
};
action("ai", async () => {
  const settings = await aiCall("settings");
  if (!settings.hasKey) return openAI(settings);
  stop();
  const source = $("source");
  const original = source.value;
  $("ai").lastChild.textContent = "Đang tạo…";
  for (const id of [
    "aiSettings",
    "clear",
    "load",
    "undoAI",
    "render",
    "record",
  ])
    $(id).disabled = true;
  source.readOnly = true;
  $("readingTitle").readOnly = true;
  try {
    const { title, text } = await aiCall("generate");
    previousAI = { text: original, title: val("readingTitle"), edits };
    $("readingTitle").value = title;
    source.value = text;
    edits = {};
    rebuild();
    source.scrollTop = 0;
    $("pairs").scrollTop = 0;
    $("undoAI").hidden = false;
    notify("Đã cập nhật tiêu đề, bài đọc và pinyin.");
  } finally {
    $("ai").lastChild.textContent = "Tạo bằng AI";
    source.readOnly = false;
    $("readingTitle").readOnly = false;
    for (const id of [
      "aiSettings",
      "clear",
      "load",
      "undoAI",
      "render",
      "record",
    ])
      $(id).disabled = false;
  }
});
function seekFrame(t) {
  if (!bg?.duration) return;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      bg.onseeked = null;
      reject(Error("Không đọc được khung hình nền"));
    }, 8000);
    bg.onseeked = () => {
      clearTimeout(timer);
      bg.onseeked = null;
      resolve();
    };
    bg.currentTime = t % bg.duration;
  });
}
function encode(signal) {
  const surface = document.createElement("canvas");
  surface.width = num("resolution");
  surface.height = (surface.width * 16) / 9;
  const ctx = surface.getContext("2d"),
    frames = Math.ceil(duration() * 30);
  let n = 0;
  return new Promise((resolve, reject) => {
    const ws = new WebSocket("ws://" + location.host);
    signal.addEventListener("abort", () => ws.close());
    ws.onopen = () =>
      ws.send(
        JSON.stringify({
          frames,
          music: val("music"),
          volume: num("volume"),
          speech: voiced()?.id,
          recording: recorder.active?.id,
        }),
      );
    ws.onclose = () =>
      reject(
        Error(
          signal.aborted
            ? "Đã hủy"
            : "Không thể xuất. Kiểm tra FFmpeg và tệp âm thanh.",
        ),
      );
    ws.onmessage = async ({ data }) => {
      try {
        if (data !== "ready") {
          resolve(data);
          ws.close();
          return;
        }
        if (n === frames) {
          ws.send("end");
          return;
        }
        await seekFrame(n / 30);
        draw(n / 30, ctx);
        const blob = await new Promise((resolve) =>
          surface.toBlob(resolve, "image/jpeg", 0.96),
        );
        if (!blob) throw Error("Không thể tạo khung hình");
        ws.send(blob);
        n++;
        const percent = Math.floor((100 * n) / frames);
        $("status").textContent = "Đang xuất MP4 · " + percent + "%";
        document.querySelector("progress").value = percent;
      } catch (e) {
        reject(e);
        ws.close();
      }
    };
  });
}
action("render", async () => {
  stop();
  ensure();
  if (duration() > 7200)
    throw Error("Video dài quá 120 phút. Hãy chia bài thành hai phần.");
  const controller = new AbortController();
  $("job").showModal();
  $("status").textContent = "Đang chuẩn bị…";
  document.querySelector("progress").value = 0;
  $("cancel").onclick = $("job").oncancel = () => {
    controller.abort();
    version++;
    $("job").close();
  };
  try {
    if (useTTS() && !sound && !(await prepare())) return;
    cover = false;
    const file = await encode(controller.signal);
    notify("Đã lưu trong " + file.slice(1));
    if (on("reveal")) await request("folder", {});
  } finally {
    $("job").close();
    cover = true;
    position = 0;
    sync();
    draw();
  }
});
const recorder = createRecorder();
bg = null;
rebuild();
changeMedia();
fetch("/voices")
  .then((r) => r.json())
  .then((list) => {
    $("voice").replaceChildren(
      ...list.map((v) => new Option(v.split(" (")[0], v)),
    );
    if (list.includes(savedVoice)) $("voice").value = savedVoice;
    persist();
    if (!list.length) {
      $("voice").add(new Option("Chưa có giọng Mandarin", ""));
      $("speech").checked = false;
      rebuild();
    }
  })
  .catch(() => notify("Không tải được giọng đọc hệ thống."));
