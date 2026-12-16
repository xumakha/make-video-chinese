const fs = require("node:fs");
const path = require("node:path");

const defaults = {
  topic: "",
  prompt:
    "Viết một bài đọc tự nhiên, mạch lạc về một tình huống đời thường. Dùng câu ngắn, dễ đọc thành tiếng và chọn chủ đề mới nếu chưa có chủ đề.",
  model: "gemini-3.1-flash-lite",
  level: "HSK 3",
  length: 150,
  genre: "Đoạn văn",
  script: "Giản thể",
  temperature: 1,
};
function createAI(dir, safeStorage, send = fetch) {
  const file = path.join(dir, "gemini.bin");
  async function read() {
    if (!fs.existsSync(file)) return { ...defaults };
    try {
      return {
        ...defaults,
        ...JSON.parse(
          (await safeStorage.decryptStringAsync(fs.readFileSync(file))).result,
        ),
      };
    } catch {
      throw Error(
        "Không đọc được khóa đã mã hóa. Hãy xóa khóa cũ và nhập lại.",
      );
    }
  }
  async function write(data) {
    if (!(await safeStorage.isAsyncEncryptionAvailable()))
      throw Error("Không có kho mã hóa hệ thống. Khóa chưa được lưu.");
    const tmp = file + ".tmp";
    fs.writeFileSync(
      tmp,
      await safeStorage.encryptStringAsync(JSON.stringify(data)),
      { mode: 0o600 },
    );
    fs.renameSync(tmp, file);
  }
  async function settings() {
    let stored;
    try {
      stored = await read();
    } catch {
      return { ...defaults, hasKey: false, locked: true };
    }
    const { key, ...data } = stored;
    return { ...data, hasKey: !!key };
  }
  async function save(input) {
    const data = await read();
    for (const field of Object.keys(defaults)) {
      if (typeof input[field] === "string") data[field] = input[field].trim();
    }
    if (input.key?.trim()) data.key = input.key.trim();
    if (!data.key || /\s/.test(data.key))
      throw Error("Hãy nhập API key Gemini hợp lệ.");
    if (!/^gemini-[a-zA-Z0-9.-]+$/.test(data.model))
      throw Error("Tên model cần bắt đầu bằng gemini-.");
    data.length = Number(input.length);
    data.temperature = Number(input.temperature);
    if (
      !Number.isInteger(data.length) ||
      data.length < 30 ||
      data.length > 2000
    )
      throw Error("Độ dài cần từ 30 đến 2.000 chữ.");
    if (!(data.temperature >= 0 && data.temperature <= 2))
      throw Error("Mức sáng tạo cần từ 0 đến 2.");
    if (!data.prompt && !data.topic)
      throw Error("Nhập chủ đề hoặc prompt để tạo bài.");
    await write(data);
    return settings();
  }
  async function removeKey() {
    let data;
    try {
      data = await read();
    } catch {
      fs.rmSync(file, { force: true });
      return settings();
    }
    delete data.key;
    await write(data);
    return settings();
  }
  async function generate() {
    const b = await read();
    if (!b.key) throw Error("Hãy lưu khóa trong Cài đặt AI.");
    const instructions = [
      "Write a Mandarin reading passage for " +
        b.level +
        " learners, approximately " +
        b.length +
        " Chinese characters.",
      "Genre: " +
        b.genre +
        ". Script: " +
        (b.script === "Phồn thể" ? "traditional" : "simplified") +
        " Chinese.",
      b.topic && "Topic: " + b.topic,
      b.prompt,
      "Write the passage in the text field, one short Chinese sentence per line with punctuation. Do not include a heading, pinyin, translation, commentary or markdown in text.",
      "In the title field, give this specific passage a short Vietnamese title of 3 to 8 words describing its main event or subject. Do not include the HSK level, Luyện đọc, quotation marks or a generic label.",
    ]
      .filter(Boolean)
      .join("\n");
    let response;
    try {
      response = await send(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          b.model +
          ":generateContent",
        {
          method: "POST",
          signal: AbortSignal.timeout(90000),
          redirect: "error",
          headers: {
            "x-goog-api-key": b.key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: instructions }] }],
            generationConfig: {
              temperature: b.temperature,
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  title: { type: "STRING" },
                  text: { type: "STRING" },
                },
                required: ["title", "text"],
              },
            },
          }),
        },
      );
    } catch {
      throw Error("Không kết nối được Gemini. Hãy kiểm tra mạng và thử lại.");
    }
    if (!response.ok)
      throw Error(
        {
          400: "Kiểm tra API key và thông số model.",
          401: "Khóa Gemini không hợp lệ.",
          403: "Khóa không có quyền truy cập.",
          404: "Model không khả dụng. Hãy đổi model.",
          429: "Đã hết hạn mức Gemini. Hãy thử lại sau.",
        }[response.status] || "Gemini đang bận. Hãy thử lại sau.",
      );
    const result = (await response.json()).candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text)
      .join("")
      .trim();
    let passage;
    try {
      passage = JSON.parse(result);
    } catch {
      throw Error("Gemini chưa trả về đủ tiêu đề và bài đọc. Hãy thử lại.");
    }
    const topic =
      typeof passage?.title === "string"
        ? passage.title.trim().replace(/\s+/g, " ")
        : "";
    const text = typeof passage?.text === "string" ? passage.text.trim() : "";
    if (!topic || !/\p{Script=Han}/u.test(text))
      throw Error(
        "Gemini chưa trả về đủ tiêu đề và bài tiếng Trung. Hãy thử lại.",
      );
    if (text.length > 4000)
      throw Error("Bài dài quá 4.000 ký tự. Hãy giảm độ dài trong Cài đặt AI.");
    const level = b.level.replace(/\s+/g, "");
    const title = "Luyện đọc " + level + " – " + topic;
    if (title.length > 100) throw Error("Tiêu đề AI quá dài. Hãy thử lại.");
    return { title, text };
  }
  return { settings, save, removeKey, generate };
}
module.exports = { createAI };
