// Only operates on the temporary staging directory.
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const { pathToFileURL } = require("node:url");
const stage = process.argv[2];
const fromStage = createRequire(path.join(stage, "server.cjs"));
for (const name of ["express", "multer", "ws", "pinyin-pro"]) fromStage(name);
const icons = path.join(stage, "node_modules/lucide-static");
const html = fs.readFileSync(path.join(stage, "public/index.html"), "utf8");
const names = new Set(["pause", "chevron-down"]);
for (const [, name] of html.matchAll(/data-i="([a-z0-9-]+)"/g)) names.add(name);
for (const name of names)
  fs.accessSync(path.join(icons, "icons", name + ".svg"));
async function verify() {
  const { default: speak } = await import(
    pathToFileURL(fromStage.resolve("espeak-ng"))
  );
  const engine = await speak({
    arguments: ["-w", "test.wav", "-v", "cmn", "你好"],
  });
  if (engine.FS.readFile("test.wav").length < 1000)
    throw Error("Mandarin audio failed");
}
verify().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
