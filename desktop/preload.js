const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kovaDesktop", {
  getAppInfo: () => ipcRenderer.invoke("kova:get-app-info"),
  notify: (title, body) => ipcRenderer.invoke("kova:notify", title, body),
  encryptSecret: (plain) => ipcRenderer.invoke("kova:encrypt-secret", plain),
  checkOta: () => ipcRenderer.invoke("kova:check-ota"),
  installOta: () => ipcRenderer.invoke("kova:install-ota"),
});
