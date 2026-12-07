const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kovaDesktop", {
  getAppInfo: () => ipcRenderer.invoke("kova:get-app-info"),
  checkOta: () => ipcRenderer.invoke("kova:check-ota"),
  installOta: () => ipcRenderer.invoke("kova:install-ota"),
});
