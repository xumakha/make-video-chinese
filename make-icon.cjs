const { chromium } = require("playwright-core");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage();
    await p.addScriptTag({ path: "public/art.js" });
    const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
    const images = (
      await p.evaluate((sizes) => {
        const source = landscape(1, true);
        return sizes.map((s) => {
          const c = document.createElement("canvas");
          c.width = c.height = s;
          const g = c.getContext("2d");
          g.imageSmoothingQuality = "high";
          g.drawImage(source, 0, 0, s, s);
          return c.toDataURL().split(",")[1];
        });
      }, sizes)
    ).map((b) => Buffer.from(b, "base64"));
    fs.writeFileSync("public/Hanzi.png", images.pop());
    const header = Buffer.alloc(6 + images.length * 16);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(images.length, 4);
    let pos = header.length;
    images.forEach((data, i) => {
      const at = 6 + i * 16;
      header[at] = header[at + 1] = sizes[i] % 256;
      header.writeUInt16LE(1, at + 4);
      header.writeUInt16LE(32, at + 6);
      header.writeUInt32LE(data.length, at + 8);
      header.writeUInt32LE(pos, at + 12);
      pos += data.length;
    });
    fs.writeFileSync("public/Hanzi.ico", Buffer.concat([header, ...images]));
  } finally {
    await browser.close();
  }
})();
