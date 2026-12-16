const { _electron } = require("playwright-core");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path"),
  fs = require("node:fs"),
  os = require("node:os");
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hanzi-"));
  const entry = path.join(tmp, "fixture.cjs");
  fs.writeFileSync(
    entry,
    `
    require("electron").BrowserWindow.prototype.show=function(){this.webContents.setBackgroundThrottling(false)};
    global.fetch=async(url,opts)=>{
      if(opts.headers['x-goog-api-key']!=='mock-token'||!opts.body.includes("Chào hỏi")||!opts.body.includes("Ví dụ")) throw Error("invalid request");
      if(!JSON.parse(opts.body).generationConfig.responseSchema.required.includes("title"))throw Error("missing title");
      return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({title:"Chào người bạn mới",text:"你好，朋友！"})}]}}]})}
    };
    require(${JSON.stringify(path.resolve(__dirname, "desktop.cjs"))});
  `,
  );
  const errors = [];
  let instance;
  async function launch() {
    instance = await _electron.launch({
      args: [entry],
      env: { ...process.env, HANZI_DATA: tmp },
    });
    const p = await instance.firstWindow();
    p.on("pageerror", (e) => errors.push(e.message));
    await p.waitForSelector("#pairs input");
    return p;
  }
  try {
    let p = await launch();
    await p.waitForFunction(() => document.querySelector("#pairs input"));
    assert.match(
      await p.locator("#pairs input").first().inputValue(),
      /qīng chén/,
    );
    await p.fill("#readingTitle", "Bài đọc của tôi");
    await p.click("#aiSettings");
    await p.fill("#key", "mock-token");
    await p.selectOption("#level", "HSK 4");
    await p.fill("#topic", "Chào hỏi");
    await p.fill("#prompt", "Ví dụ");
    await p.click("#saveAI");
    await p.waitForSelector("#gen", { state: "hidden" });
    assert(
      !fs.readFileSync(path.join(tmp, "gemini.bin")).includes("mock-token"),
    );
    await instance.close();
    p = await launch();
    await p.click("#aiSettings");
    await p.waitForSelector("#gen");
    assert.equal(await p.inputValue("#key"), "");
    assert.equal(await p.inputValue("#topic"), "Chào hỏi");
    await p.click("#close");
    assert.equal(await p.inputValue("#readingTitle"), "Bài đọc của tôi");
    await p.click("#ai");
    await p.waitForSelector("#undoAI");
    await p.click("#undoAI");
    assert.equal(await p.inputValue("#readingTitle"), "Bài đọc của tôi");
    assert.match(await p.inputValue("#source"), /清晨/);
    await p.click("#ai");
    await p.waitForSelector("#undoAI");
    assert.equal(await p.inputValue("#source"), "你好，朋友！");
    assert.equal(
      await p.inputValue("#readingTitle"),
      "Luyện đọc HSK4 – Chào người bạn mới",
    );
    assert.equal(await p.locator("#pairs input").count(), 1);
    await p.fill("#readingTitle", "");
    assert(await p.evaluate(() => heading === null));
    await p.fill("#readingTitle", "Luyện đọc HSK3 – Chào người bạn mới");
    assert(
      !(await p.evaluate(() => localStorage.hanzi.includes("mock-token"))),
    );
    await p.locator("#speed").press("Home");
    async function render(width, withAudio) {
      await p.evaluate(() => {
        document.getElementById("seek").value = "0";
        document.getElementById("seek").dispatchEvent(new Event("input"));
      });
      assert(
        await p.evaluate(
          () => firstY(0) >= 640 && firstY(0) <= 850 && firstY(0.5) < firstY(0),
        ),
      );
      await p.click("#render");
      await p.waitForSelector("#job", { state: "hidden", timeout: 120000 });
      const toast = await p.locator("#toast").textContent();
      console.log(toast);
      assert.match(toast, /output\/Hanzi-/);
      const file = toast.slice(toast.indexOf("output/"));
      const info = JSON.parse(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-of",
          "json",
          "-show_streams",
          path.join(tmp, file),
        ]),
      );
      assert.equal(info.streams[0].width, width);
      assert.equal(info.streams[0].height, (width * 16) / 9);
      assert.equal(info.streams.length, withAudio ? 2 : 1);
      if (withAudio) {
        assert.equal(info.streams[1].codec_name, "aac");
        assert(
          Math.abs(
            Number(info.streams[0].duration) -
              (await p.evaluate(() => duration())),
          ) < 0.04,
        );
      }
    }
    await render(1080, false);
    if (process.argv.includes("--full")) {
      await p.fill("#source", "今天是星期天。\n阳光很好。");
      await p.selectOption("#resolution", "720");
      for (const [id, name, src] of [
        ["background", "demo.mp4", "testsrc2=size=360x640:rate=30"],
        ["addMusic", "demo.wav", "sine=frequency=440"],
      ]) {
        const file = path.join(tmp, name);
        execFileSync("ffmpeg", [
          "-loglevel",
          "error",
          "-f",
          "lavfi",
          "-i",
          src,
          "-t",
          "1",
          file,
        ]);
        const chooser = p.waitForEvent("filechooser");
        await p.click("#" + id);
        await (await chooser).setFiles(file);
        await p.waitForFunction(
          (n) => library.length === n,
          id === "background" ? 1 : 2,
        );
      }
      await p.waitForFunction(() => bg.videoWidth > 0 && track.duration > 0);
      if (process.argv.includes("--portable")) {
        await p.selectOption("#voice", "Mandarin · eSpeak NG");
      }
      await p.check("#speech");
      const lengths = [];
      for (const rate of [-50, 0, 5, 100]) {
        await p.locator("#rate").fill(String(rate));
        await p.click("#listen");
        await p.waitForFunction(
          () =>
            narration &&
            Number.isFinite(narration.duration) &&
            !$("listen").disabled,
        );
        lengths.push(
          await p.evaluate(() => {
            stop();
            return narration.duration;
          }),
        );
      }
      console.log("Sample durations", lengths);
      for (const [i, multiplier] of [0.5, 1, 1.05, 2].entries()) {
        assert(Math.abs(lengths[i] * multiplier - lengths[1]) < 0.03);
      }
      await p.locator("#rate").fill("25");
      await p.click("#play");
      await p.waitForFunction(() => playing);
      await p.waitForTimeout(1600);
      assert(await p.evaluate(() => playing && !narration.paused));
      const normal = await p.evaluate(() => sound.times.at(-1) * 1.25);
      await p.locator("#rate").fill("50");
      assert(await p.evaluate(() => !sound));
      await render(720, true);
      assert(
        Math.abs((await p.evaluate(() => sound.times.at(-1))) * 1.5 - normal) <
          0.03,
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await instance?.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})();
