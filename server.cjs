const express = require("express"),
  multer = require("multer"),
  { WebSocketServer } = require("ws");
const fs = require("node:fs"),
  path = require("node:path"),
  { randomUUID } = require("node:crypto");
const { spawn, execFile } = require("node:child_process"),
  run = require("node:util").promisify(execFile);
process.chdir(process.env.HANZI_DATA || __dirname);
const app = express(),
  port = 3765,
  host = "127.0.0.1:" + port,
  origin = "http://" + host;
for (const dir of ["media", "output", "temp"])
  fs.mkdirSync(dir, { recursive: true });
for (const f of fs.readdirSync("temp")) {
  if (
    /^[a-f0-9-]{36}\.wav$/.test(f) &&
    Date.now() - fs.statSync("temp/" + f).mtimeMs > 86400000
  )
    fs.unlinkSync("temp/" + f);
}
app.use((req, res, next) => {
  if (
    req.headers.host !== host ||
    (req.method !== "GET" && req.headers.origin !== origin)
  )
    return res.sendStatus(403);
  res.set(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; connect-src 'self' ws://" +
      host +
      "; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'",
  );
  next();
});
app.get("/hanzi-ready", (_, res) => res.send("Hanzi Studio"));
app.use(express.static(path.join(__dirname, "public")));
app.use(
  "/icons",
  express.static(path.join(__dirname, "node_modules/lucide-static/icons")),
);
app.get("/pinyin.js", (_, res) =>
  res.sendFile(
    path.resolve(__dirname, "node_modules/pinyin-pro/dist/index.js"),
  ),
);
for (const dir of ["media", "output", "temp"])
  app.use("/" + dir, express.static(dir));
const valid = (f) =>
  typeof f === "string" &&
  /^[a-f0-9-]{36}\.(jpg|png|jpeg|webp|mp4|mov|webm|m4v|mp3|wav|aac|m4a|ogg|flac)$/.test(
    f,
  );
const upload = multer({ dest: "temp", limits: { fileSize: 1024 ** 3 } });
app.post("/media", upload.single("file"), (req, res) => {
  const file = req.file,
    id = randomUUID() + path.extname(file.originalname).toLowerCase();
  if (!valid(id)) {
    fs.unlinkSync(file.path);
    return res.sendStatus(400);
  }
  fs.renameSync(file.path, "media/" + id);
  res.json({ id });
});
app.use(express.json());
app.post("/generate", async ({ body: b }, res) => {
  if (!/^gemini-[a-z0-9.-]+$/.test(b.model))
    return res.status(400).send("Tên model không hợp lệ");
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      b.model +
      ":generateContent",
    {
      method: "POST",
      signal: AbortSignal.timeout(60000),
      headers: { "x-goog-api-key": b.key, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Write a coherent Mandarin passage for ${b.level} learners in approximately ${b.size} Chinese characters about this topic: ${b.topic}. Output ONLY simplified Chinese with punctuation, short sentences, one per line. No title, pinyin, markup or translation.`,
              },
            ],
          },
        ],
      }),
    },
  );
  const data = await response.json();
  const result = data.candidates?.[0]?.content?.parts
    ?.filter((p) => !p.thought)
    .map((p) => p.text)
    .join("")
    .trim();
  if (!result)
    return res.status(400).send(
      {
        429: "Đã hết hạn mức Gemini. Hãy thử lại sau.",
        404: "Model không khả dụng. Hãy đổi model.",
        403: "Khóa không có quyền truy cập.",
      }[response.status] ||
        "Không tạo được bài. Kiểm tra API key, model hoặc chủ đề.",
    );
  res.send(result);
});
const clamp = (x, min, max) => Math.min(max, Math.max(min, Number(x) || 0));
const win = process.platform === "win32";
const powershell = (...args) =>
  run("powershell.exe", [
    "-NoProfile",
    "-NonInteractive",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    path.resolve(__dirname, "speech.ps1"),
    ...args,
  ]);
let voices = [
  "Tingting",
  "Meijia",
  "Eddy (Chinese (China mainland))",
  "Flo (Chinese (China mainland))",
];
const portableVoice = "Mandarin · eSpeak NG";
if (win) voices = [];
voices.push(portableVoice);
app.get("/voices", async (_, res) => {
  if (win) {
    try {
      const { stdout } = await powershell("list");
      voices = [...JSON.parse(stdout.replace(/^\uFEFF/, "")), portableVoice];
    } catch {
      voices = [portableVoice];
    }
  }
  res.json(voices);
});
app.post("/speech", async ({ body: b }, res) => {
  if (
    !voices.includes(b.voice) ||
    !Array.isArray(b.lines) ||
    b.lines.length > 300
  )
    return res.sendStatus(400);
  const dir = fs.mkdtempSync("temp/tts-"),
    id = randomUUID() + ".wav",
    times = [0];
  try {
    const list = [];
    const portable = b.voice === portableVoice;
    if (portable) {
      const { default: speak } = await import("espeak-ng");
      const speed = String(
        Math.round(155 * (1 + clamp(b.rate, -50, 100) / 100)),
      );
      for (const [n, line] of b.lines.entries()) {
        if (res.destroyed) return;
        const engine = await speak({
          arguments: [
            "-w",
            "line.wav",
            "-v",
            "cmn",
            "-s",
            speed,
            "--",
            String(line),
          ],
        });
        fs.writeFileSync(
          dir + "/" + n + ".wav",
          engine.FS.readFile("line.wav"),
        );
      }
    } else if (win) {
      fs.writeFileSync(dir + "/lines.json", JSON.stringify(b.lines));
      await powershell(
        path.resolve(dir),
        b.voice,
        String(Math.round(Math.log2(1 + clamp(b.rate, -50, 100) / 100) * 5)),
      );
    }
    if (!win && !portable) {
      let i = 0;
      async function worker() {
        while (i < b.lines.length && !res.destroyed) {
          const n = i++;
          const input = dir + "/" + n + ".txt";
          fs.writeFileSync(input, String(b.lines[n]));
          await run("say", [
            "-v",
            b.voice,
            "-r",
            String(Math.round(175 * (1 + clamp(b.rate, -50, 100) / 100))),
            "-o",
            dir + "/" + n + ".wav",
            "--file-format=WAVE",
            "--data-format=LEI16@24000",
            "-f",
            input,
          ]);
        }
      }
      await Promise.all([worker(), worker(), worker()]);
    }
    if (res.destroyed) return;
    for (let n = 0; n < b.lines.length; n++) {
      const name = n + ".wav";
      const wav = fs.readFileSync(dir + "/" + name);
      const seconds =
        wav.readUInt32LE(wav.indexOf("data") + 4) / wav.readUInt32LE(28);
      times.push(times.at(-1) + seconds);
      list.push("file " + name);
    }
    fs.writeFileSync(dir + "/list", list.join("\n"));
    const factor = 1 + clamp(b.pitch, -50, 50) / 100;
    await run("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "concat",
      "-i",
      dir + "/list",
      "-af",
      `asetrate=${Math.round((portable ? 22050 : 24000) * factor)},aresample=24000,atempo=${1 / factor}`,
      "temp/" + id,
    ]);
    res.json({ id, times });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
app.post("/folder", async (_, res) => {
  await run(process.platform === "win32" ? "explorer.exe" : "open", [
    path.resolve("output"),
  ]).catch(() => {});
  res.sendStatus(200);
});
app.use((err, req, res, next) =>
  res
    .status(500)
    .send(
      req.path === "/generate"
        ? "Không kết nối được Gemini. Kiểm tra mạng và khóa API."
        : "Không xử lý được tệp hoặc giọng đọc.",
    ),
);
const server = app.listen(port, "127.0.0.1", () => console.log(origin));
const wss = new WebSocketServer({
  server,
  maxPayload: 12e6,
  verifyClient: ({ origin: o, req }) =>
    o === origin && req.headers.host === host,
});
wss.on("connection", (socket) => {
  let proc,
    done = false,
    frames = 0,
    expected;
  const send = (x) => {
    if (socket.readyState === 1) socket.send(x);
  };
  socket.on("close", () => {
    if (proc && !done) proc.kill("SIGKILL");
  });
  socket.on("message", (msg, binary) => {
    if (!proc) {
      let b;
      try {
        b = JSON.parse(msg);
      } catch {
        return socket.close();
      }
      if (
        typeof b?.music !== "string" ||
        !Number.isInteger(b?.frames) ||
        b.frames < 1 ||
        b.frames > 216000
      )
        return socket.close();
      const name =
        "Hanzi-" + Date.now() + "-" + randomUUID().slice(0, 5) + ".mp4";
      expected = clamp(b.frames, 1, 216000);
      const args = [
        "-loglevel",
        "error",
        "-f",
        "image2pipe",
        "-framerate",
        "30",
        "-vcodec",
        "mjpeg",
        "-i",
        "pipe:0",
      ];
      const audio = [];
      if (/^[a-f0-9-]{36}\.wav$/.test(b.speech)) {
        args.push("-i", "temp/" + b.speech);
        audio.push("[1:a]adelay=1200:all=1,apad[a1]");
      }
      if (valid(b.music)) {
        const i = audio.length + 1;
        args.push("-stream_loop", "-1", "-i", "media/" + b.music);
        audio.push(`[${i}:a]volume=${clamp(b.volume, 0, 100) / 100}[a${i}]`);
      }
      if (audio.length)
        args.push(
          "-filter_complex",
          audio.join(";") +
            (audio.length === 2
              ? ";[a1][a2]amix=inputs=2:normalize=0,alimiter=limit=0.96:level=0[out]"
              : ""),
          "-map",
          "0:v",
          "-map",
          audio.length === 2 ? "[out]" : "[a1]",
          "-c:a",
          "aac",
        );
      const file = "output/" + name;
      proc = spawn("ffmpeg", [
        ...args,
        "-t",
        String(expected / 30),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        file,
      ]);
      proc.stderr.pipe(process.stderr);
      proc.stdin.on("error", () => {});
      proc.on("error", () => socket.close());
      proc.on("close", (code) => {
        done = true;
        if (code === 0 && frames === expected) send("/" + file);
        else {
          fs.rmSync(file, { force: true });
          socket.close();
        }
      });
      send("ready");
    } else if (binary && frames < expected) {
      frames++;
      proc.stdin.write(msg, () => send("ready"));
    } else proc.stdin.end();
  });
});
