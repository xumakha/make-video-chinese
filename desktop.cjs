const {
  app,
  BrowserWindow,
  Menu,
  session,
  shell,
  dialog,
  safeStorage,
  ipcMain,
} = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { createAI } = require("./ai.cjs");
app.setName("Hanzi Studio");
const home =
  process.env.HANZI_DATA || path.join(app.getPath("appData"), "Hanzi Studio");
fs.mkdirSync(home, { recursive: true });
app.setPath("userData", path.join(home, "profile"));
if (process.platform === "win32") app.setAppUserModelId("Hanzi.Studio");
let win;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (win && (win.isVisible() || win.isMinimized())) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });
  app.on("window-all-closed", () => app.quit());
  app
    .whenReady()
    .then(async () => {
      process.env.HANZI_DATA = home;
      const { server, origin, token } = require("./server.cjs");
      await require("node:events").once(server, "listening");
      const auth = (details, callback) => {
        callback({
          requestHeaders: {
            ...details.requestHeaders,
            "X-Hanzi-Session": token,
          },
        });
      };
      session.defaultSession.webRequest.onBeforeSendHeaders(
        { urls: [origin + "/*", origin.replace("http:", "ws:") + "/*"] },
        auth,
      );
      const ai = createAI(home, safeStorage);
      for (const [name, fn] of Object.entries(ai)) {
        ipcMain.handle("ai:" + name, async (event, body) => {
          if (
            event.sender !== win.webContents ||
            event.senderFrame.url !== origin + "/"
          )
            throw Error("Invalid origin");
          try {
            return { value: await fn(body) };
          } catch (err) {
            return { error: err.message };
          }
        });
      }
      win = new BrowserWindow({
        title: "Hanzi Studio",
        show: false,
        width: 1440,
        height: 940,
        minWidth: 960,
        minHeight: 680,
        backgroundColor: "#f3f6f5",
        icon: path.join(
          __dirname,
          "public",
          process.platform === "win32" ? "Hanzi.ico" : "Hanzi.png",
        ),
        webPreferences: {
          preload: path.join(__dirname, "preload.cjs"),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          devTools: false,
        },
      });
      if (process.platform !== "darwin") Menu.setApplicationMenu(null);
      else
        Menu.setApplicationMenu(
          Menu.buildFromTemplate([
            { role: "appMenu" },
            { role: "editMenu" },
            { role: "windowMenu" },
          ]),
        );
      win.webContents.on("will-navigate", (e) => e.preventDefault());
      win.webContents.setWindowOpenHandler(({ url }) => {
        if (url === "https://aistudio.google.com/api-keys")
          shell.openExternal(url);
        return { action: "deny" };
      });
      await Promise.all([
        require("node:events").once(win, "ready-to-show"),
        win.loadURL(origin + "/"),
      ]);
      win.show();
    })
    .catch((err) => {
      dialog.showErrorBox(
        "Hanzi Studio",
        err.code === "EADDRINUSE"
          ? "Hãy đóng phiên Hanzi Studio cũ rồi mở lại."
          : err.message,
      );
      app.quit();
    });
}
