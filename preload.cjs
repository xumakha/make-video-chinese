const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("hanziAI", {
  settings: () => ipcRenderer.invoke("ai:settings"),
  save: (data) => ipcRenderer.invoke("ai:save", data),
  removeKey: () => ipcRenderer.invoke("ai:removeKey"),
  generate: () => ipcRenderer.invoke("ai:generate"),
});
