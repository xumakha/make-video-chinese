// Render the mountain theme as a wide, high-DPI resource for the Windows launcher.
const { chromium } = require("playwright-core");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    const png = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 1680;
      c.height = 1050;
      const g = c.getContext("2d");
      g.scale(3, 3);
      let seed = 99;
      function random() {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      }
      function gradient(y, end, from, to) {
        const fill = g.createLinearGradient(0, y, 0, end);
        fill.addColorStop(0, from);
        fill.addColorStop(1, to);
        return fill;
      }
      g.fillStyle = gradient(0, 230, "#f0d6af", "#fff1d6");
      g.fillRect(0, 0, 560, 350);
      g.fillStyle = gradient(120, 195, "#ec6842", "#ffae68");
      g.beginPath();
      g.arc(280, 159, 36, 0, Math.PI * 2);
      g.fill();
      // Layers of rock with fine broken edges and a misty valley in the middle.
      const ridges = [
        [
          120,
          "#b5a78d",
          "#fff0d6",
          [
            115, 145, 121, 141, 154, 138, 163, 169, 173, 146, 157, 121, 115,
            132, 112,
          ],
        ],
        [
          146,
          "#7c9289",
          "#fbe7c9",
          [
            145, 131, 159, 168, 148, 167, 181, 186, 175, 181, 159, 149, 161,
            149, 135,
          ],
        ],
        [
          168,
          "#527878",
          "#e0d6b8",
          [
            153, 181, 171, 192, 201, 188, 206, 200, 188, 207, 190, 195, 178,
            162, 172,
          ],
        ],
        [
          198,
          "#285761",
          "#a5b8a8",
          [
            186, 200, 219, 213, 237, 226, 235, 216, 224, 219, 210, 191, 205,
            165, 146,
          ],
        ],
        [
          224,
          "#194750",
          "#6f9388",
          [
            182, 204, 209, 239, 245, 261, 259, 250, 241, 246, 266, 244, 226,
            209, 198,
          ],
        ],
        [
          251,
          "#12343c",
          "#234853",
          [
            206, 230, 252, 258, 277, 274, 263, 258, 253, 237, 220, 214, 201,
            219, 232,
          ],
        ],
        [
          277,
          "#0c2a33",
          "#081f28",
          [
            243, 259, 247, 264, 255, 278, 283, 275, 289, 273, 278, 259, 247,
            243, 221,
          ],
        ],
      ];
      ridges.forEach(([base, dark, light, ys], layer) => {
        g.fillStyle = gradient(base - 25, base + 64, dark, light);
        g.beginPath();
        g.moveTo(0, 350);
        for (let x = 0; x <= 560; x += 0.5) {
          const i = Math.min(13, Math.floor(x / 40)),
            t = x / 40 - i;
          let y = ys[i] + (ys[i + 1] - ys[i]) * t;
          for (let k = 1; k < 32; k *= 2)
            y += (5 / k) * Math.sin((x * k) / 7 + layer * 7 + k);
          g.lineTo(x, y - random() * 1.5);
        }
        g.lineTo(560, 350);
        g.fill();
      });
      for (const [x, y, s] of [
        [178, 133, 0.66],
        [201, 124, 1],
        [217, 133, 0.53],
        [188, 142, 0.4],
      ]) {
        g.save();
        g.translate(x, y);
        g.scale(s, s);
        g.fillStyle = "#264446";
        g.fill(
          new Path2D("M-9 -3 Q-3 -3 0 0 Q4 -5 10 -4 Q4 -3 0 2 Q-2 -1 -9 -3"),
        );
        g.restore();
      }
      // Subtle paper grain, fixed across builds.
      const pixels = g.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const n = (random() - 0.5) * 10;
        for (let k = 0; k < 3; k++) pixels.data[i + k] += n;
      }
      g.putImageData(pixels, 0, 0);
      g.textAlign = "center";
      g.fillStyle = "#123d40";
      g.font = "bold 46px Georgia";
      g.fillText("Hanzi Studio", 280, 87);
      g.fillStyle = "#cc5738";
      g.beginPath();
      g.roundRect(268, 19, 24, 24, 5);
      g.fill();
      g.fillStyle = "#fff1d6";
      g.font = "bold 18px serif";
      g.fillText("汉", 280, 37);
      g.fillStyle = "#fff0d8";
      g.font = "500 13px Arial";
      g.fillText("Đang khởi động…", 280, 308);
      return c.toDataURL().split(",")[1];
    });
    fs.writeFileSync("windows/splash.png", Buffer.from(png, "base64"));
  } finally {
    await browser.close();
  }
})();
