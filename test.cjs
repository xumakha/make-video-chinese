const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path"),
  fs = require("node:fs"),
  os = require("node:os");
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hanzi-"));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://127.0.0.1:3765/");
    await p.waitForFunction(() => document.querySelector("#pairs input"));
    assert.match(
      await p.locator("#pairs input").first().inputValue(),
      /qīng chén/,
    );
    await p.route("**/generate", async (route) => {
      assert.equal(route.request().postDataJSON().topic, "Chào hỏi");
      await route.fulfill({ body: "你好，朋友！" });
    });
    await p.click("#ai");
    await p.fill("#key", "mock-token");
    await p.fill("#topic", "Chào hỏi");
    await p.click("#ask");
    await p.click("#use");
    assert.equal(await p.inputValue("#source"), "你好，朋友！");
    assert(
      !(await p.evaluate(() => localStorage.hanzi.includes("mock-token"))),
    );
    await p.locator("#speed").press("Home");
    async function render(width, withAudio) {
      await p.evaluate(() => {
        document.getElementById("seek").value = "0";
        document.getElementById("seek").dispatchEvent(new Event("input"));
      });
      assert(await p.evaluate(() => firstY(0) >= 640 && firstY(0) <= 850 && firstY(.5) < firstY(0)));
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
          file,
        ]),
      );
      assert.equal(info.streams[0].width, width);
      assert.equal(info.streams[0].height, (width * 16) / 9);
      assert.equal(info.streams.length, withAudio ? 2 : 1);
      if (withAudio) assert.equal(info.streams[1].codec_name, "aac");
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
      await p.click("#play");
      await p.waitForFunction(() => playing);
      await p.waitForTimeout(1600);
      assert(await p.evaluate(() => playing && !narration.paused));
      await render(720, true);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})();
