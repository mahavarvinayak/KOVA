const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const { spawn, execSync } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");
const { autoUpdater } = require("electron-updater");

let mainWindow = null;
let backendProc = null;
let activePort = 8420;

function resolvePaths() {
  if (app.isPackaged) {
    const base = path.join(process.resourcesPath, "kova_app");
    return {
      backendDir: path.join(base, "backend"),
      frontendDist: path.join(base, "frontend", "dist"),
    };
  }
  return {
    backendDir: path.resolve(__dirname, "..", "backend"),
    frontendDist: path.resolve(__dirname, "..", "frontend", "dist"),
  };
}

function findFreePort(preferred = 8420) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => {
      const alt = net.createServer();
      alt.listen(0, "127.0.0.1", () => {
        const { port } = alt.address();
        alt.close(() => resolve(port));
      });
    });
    srv.listen(preferred, "127.0.0.1", () => {
      srv.close(() => resolve(preferred));
    });
  });
}

function waitForHealth(port, timeoutMs = 90000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
        if (res.statusCode === 200) {
          res.resume();
          resolve(true);
        } else {
          res.resume();
          retry();
        }
      });
      req.on("error", retry);
    };
    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        reject(new Error("Timed out waiting for KOVA Python core /api/health"));
        return;
      }
      setTimeout(check, 250);
    };
    check();
  });
}

const os = require("os");

function startSidecar(port) {
  const { backendDir } = resolvePaths();
  const kovaHome = process.env.KOVA_HOME || path.join(os.homedir(), ".kova");
  const userVenv = path.join(kovaHome, "runtimes", "py313", ".venv");
  const devVenvPy = path.join(backendDir, ".venv", "Scripts", "python.exe");
  const args = ["-m", "uvicorn", "kova_core.main:app", "--host", "127.0.0.1", "--port", String(port)];
  const env = { ...process.env, KOVA_HOME: kovaHome, UV_PROJECT_ENVIRONMENT: userVenv };

  if (fs.existsSync(devVenvPy)) {
    backendProc = spawn(devVenvPy, args, { cwd: backendDir, env, windowsHide: true, stdio: "pipe" });
  } else {
    backendProc = spawn(
      "uv",
      ["run", "--frozen", "--project", backendDir, "--python", "3.13", "uvicorn", "kova_core.main:app", "--host", "127.0.0.1", "--port", String(port)],
      { cwd: backendDir, env, windowsHide: true, stdio: "pipe" }
    );
  }
  backendProc.on("exit", (code) => {
    if (code && code !== 0 && !app.isQuitting) {
      console.error(`KOVA backend exited unexpectedly with code ${code}`);
    }
  });
}

function stopSidecar() {
  if (!backendProc || backendProc.killed) return;
  const pid = backendProc.pid;
  try {
    if (process.platform === "win32" && pid) {
      execSync(`taskkill /pid ${pid} /T /F`, { stdio: "ignore" });
    } else {
      backendProc.kill("SIGTERM");
    }
  } catch {
    // Process may already have exited cleanly.
  }
  backendProc = null;
}

function setupOtaHandlers() {
  autoUpdater.autoDownload = false;
  ipcMain.handle("kova:get-app-info", () => ({
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    port: activePort,
  }));
  ipcMain.handle("kova:check-ota", async () => {
    if (!app.isPackaged) {
      return { checked: false, reason: "OTA checks require packaged production .exe build." };
    }
    try {
      const res = await autoUpdater.checkForUpdates();
      return { checked: true, updateInfo: res ? res.updateInfo : null };
    } catch (err) {
      return { checked: false, error: err.message };
    }
  });
  ipcMain.handle("kova:install-ota", async () => {
    if (!app.isPackaged) return { started: false };
    await autoUpdater.downloadUpdate();
    autoUpdater.quitAndInstall();
    return { started: true };
  });
}

async function createWindow() {
  activePort = await findFreePort(8420);
  startSidecar(activePort);
  await waitForHealth(activePort);

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: "#090A0C",
    title: "KOVA — Local Signal Intelligence",
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: "#090A0C",
      symbolColor: "#A1A1AA",
      height: 44,
    },
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  await mainWindow.loadURL(`http://127.0.0.1:${activePort}/app`);
}

app.whenReady().then(() => {
  setupOtaHandlers();
  createWindow().catch((err) => {
    console.error("Failed to boot KOVA Desktop:", err);
    dialog.showErrorBox("KOVA Startup Error", String(err && err.message ? err.message : err));
    stopSidecar();
    app.quit();
  });
});

app.on("before-quit", () => {
  app.isQuitting = true;
  stopSidecar();
});

app.on("window-all-closed", () => {
  stopSidecar();
  app.quit();
});
