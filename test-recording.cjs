const { _electron } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  { execFileSync } = require("node:child_process");
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hanzi-mic-"));
  const entry = path.join(tmp, "fixture.cjs");
  fs.writeFileSync(
    entry,
    `
    const {BrowserWindow}=require("electron");
    BrowserWindow.prototype.show=function(){this.webContents.setBackgroundThrottling(false)};
    require(${JSON.stringify(path.join(__dirname, "desktop.cjs"))});
  `,
  );
  let app;
  const errors = [];
  async function start() {
    app = await _electron.launch({
      args: ["--use-fake-device-for-media-stream", entry],
      env: { ...process.env, HANZI_DATA: tmp },
    });
    const p = await app.firstWindow();
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    await p.waitForSelector("#pairs input");
    return p;
  }
  try {
    let p = await start();
    await p.fill("#source", "你好，朋友！");
    await p.fill("#readingTitle", "Luyện đọc HSK3");
    await p.selectOption("#resolution", "720");
    await p.locator("#speed").press("Home");
    await p.check("#speech");
    await p.check("#useRecording");
    assert(await p.isEnabled("#speed"));
    const original = await p.evaluate(() => scrollDuration());
    await p.evaluate(() => {
      const mic = navigator.mediaDevices;
      const get = mic.getUserMedia.bind(mic);
      mic.getUserMedia = async (...args) => {
        mic.getUserMedia = get;
        throw new DOMException("Denied", "NotAllowedError");
      };
    });
    await p.click("#record");
    await p.waitForFunction(
      () => !$("settings").inert && $("toast").textContent.includes("cho phép"),
    );
    await p.click("#record");
    await p.waitForFunction(() => recorder.recording);
    await p.waitForTimeout(500);
    await p.waitForTimeout(original * 1000 + 900);
    await p.click("#stopRecording");
    await p.waitForFunction(() => recorder.active && !recorder.recording);
    const take = await p.evaluate(() => recorder.active);
    console.log(take, original);
    assert(take.seconds > original);
    assert.equal(await p.evaluate(() => duration()), take.seconds);
    await p.evaluate(() => {
      cover = false;
    });
    assert.equal(await p.evaluate(() => firstY(duration() - 0.1)), 640);
    await p.evaluate(() => document.getElementById("review").play());
    await p.waitForTimeout(250);
    assert(await p.evaluate(() => $("review").currentTime > 0));
    await p.click("#play");
    await p.waitForFunction(() => playing);
    assert(await p.evaluate(() => !recorder.player.paused && !voiced()));
    await p.click("#play");
    await p.click("#record");
    await p.waitForFunction(() => recorder.recording);
    await p.click("#cancelRecording");
    await p.waitForFunction(() => !$("settings").inert);
    assert.equal(await p.evaluate(() => recorder.active.id), take.id);
    await p.uncheck("#useRecording");
    assert(await p.evaluate(() => useTTS() && !recorder.active));
    await p.uncheck("#speech");
    assert.equal(await p.evaluate(() => duration()), original);
    await p.check("#useRecording");
    await app.close();
    p = await start();
    assert.equal(await p.evaluate(() => recorder.active.id), take.id);
    const music = path.join(tmp, "music.wav");
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440",
      "-t",
      "1",
      music,
    ]);
    const chooser = p.waitForEvent("filechooser");
    await p.click("#addMusic");
    await (await chooser).setFiles(music);
    await p.waitForFunction(() => track?.duration > 0);
    await p.click("#render");
    await p.waitForSelector("#job", { state: "hidden", timeout: 90000 });
    const file = path.join(
      tmp,
      "output",
      fs.readdirSync(path.join(tmp, "output"))[0],
    );
    const info = JSON.parse(
      execFileSync("ffprobe", [
        "-v",
        "error",
        "-of",
        "json",
        "-show_streams",
        file,
      ]),
    );
    console.log(info.streams.map((s) => [s.codec_name, s.duration]));
    assert.equal(info.streams[1].codec_name, "aac");
    for (const stream of info.streams)
      assert(Math.abs(Number(stream.duration) - take.seconds) < 0.05);
    // With a slower scroll a shorter recording must not speed up the text.
    await p.locator("#speed").fill("4");
    assert(
      await p.evaluate(
        () =>
          duration() === scrollDuration() &&
          duration() > recorder.active.seconds,
      ),
    );
    await p.evaluate(() => (window.confirm = () => true));
    await p.click("#deleteTake");
    await p.waitForFunction(
      () =>
        !recorder.active && $("takePanel").hidden && !$("deleteTake").disabled,
    );
    assert.equal(fs.readdirSync(path.join(tmp, "recordings")).length, 0);
    assert.deepEqual(errors, []);
  } finally {
    await app?.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})();
