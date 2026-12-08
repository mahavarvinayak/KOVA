const { app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage } = require("electron");
const { spawn, execSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const net = require("net");
const os = require("os");
const path = require("path");
const { autoUpdater } = require("electron-updater");

let mainWindow = null;
let tray = null;
let backendProc = null;
let activePort = 8420;

function computeHardwareId() {
  const raw = `${os.platform()}|${os.arch()}|${os.hostname()}|${os.cpus().length}`;
  const digest = crypto.createHash("sha256").update(raw).digest("hex").toUpperCase();
  return `HW-${digest.slice(0, 4)}-${digest.slice(4, 8)}-${digest.slice(8, 12)}`;
}

function resolvePaths() {
  if (app.isPackaged) {
    const base = path.join(process.resourcesPath, "kova_app");
    return {
      backendDir: path.join(base, "backend"),
      frontendDist: path.join(base, "frontend", "dist"),
      nativeEngine: path.join(base, "bin", process.platform === "win32" ? "kova-engine.exe" : "kova-engine"),
      bundledUv: path.join(base, "bin", process.platform === "win32" ? "uv.exe" : "uv"),
    };
  }
  return {
    backendDir: path.resolve(__dirname, "..", "backend"),
    frontendDist: path.resolve(__dirname, "..", "frontend", "dist"),
    nativeEngine: path.resolve(__dirname, "..", "backend", "dist_native", process.platform === "win32" ? "kova-engine.exe" : "kova-engine"),
    bundledUv: path.resolve(__dirname, "bin", process.platform === "win32" ? "uv.exe" : "uv"),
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
        reject(new Error("Timed out waiting for KOVA local engine."));
        return;
      }
      setTimeout(check, 250);
    };
    check();
  });
}

function startSidecar(port) {
  const { backendDir, nativeEngine, bundledUv } = resolvePaths();
  const kovaHome = process.env.KOVA_HOME || path.join(os.homedir(), ".kova");
  const userVenv = path.join(kovaHome, "runtimes", "py313", ".venv");
  const devVenvPy =
    process.platform === "win32"
      ? path.join(backendDir, ".venv", "Scripts", "python.exe")
      : path.join(backendDir, ".venv", "bin", "python");
  const env = { ...process.env, KOVA_HOME: kovaHome, KOVA_PORT: String(port), UV_PROJECT_ENVIRONMENT: userVenv };

  if (fs.existsSync(nativeEngine)) {
    // Prefer Nuitka-compiled C native binary in commercial production builds
    backendProc = spawn(nativeEngine, [], { cwd: backendDir, env, windowsHide: true, stdio: "pipe" });
  } else if (fs.existsSync(devVenvPy)) {
    const args = ["-m", "uvicorn", "kova_core.main:app", "--host", "127.0.0.1", "--port", String(port)];
    backendProc = spawn(devVenvPy, args, { cwd: backendDir, env, windowsHide: true, stdio: "pipe" });
  } else {
    const uvBin = fs.existsSync(bundledUv) ? bundledUv : "uv";
    backendProc = spawn(
      uvBin,
      ["run", "--frozen", "--project", backendDir, "--python", "3.13", "uvicorn", "kova_core.main:app", "--host", "127.0.0.1", "--port", String(port)],
      { cwd: backendDir, env, windowsHide: true, stdio: "pipe" }
    );
  }

  backendProc.on("error", (err) => {
    if (!app.isQuitting) {
      dialog.showErrorBox("KOVA Runtime Missing", `Could not start KOVA local engine (${err.message}).`);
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
    // Already exited.
  }
  backendProc = null;
}

function setupTray() {
  try {
    const icon = nativeImage.createEmpty();
    tray = new Tray(icon);
    tray.setToolTip("KOVA — Local Signal Intelligence");
    const menu = Menu.buildFromTemplate([
      { label: "Open KOVA Workstation", click: () => mainWindow && mainWindow.show() },
      { type: "separator" },
      {
        label: "Quit KOVA",
        click: () => {
          app.isQuitting = true;
          stopSidecar();
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(menu);
  } catch {
    // Headless environments without tray support.
  }
}

function setupIpcHandlers() {
  autoUpdater.autoDownload = false;
  ipcMain.handle("kova:get-app-info", () => ({
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    port: activePort,
    hardwareId: computeHardwareId(),
  }));
  ipcMain.handle("kova:notify", (_evt, title, body) => {
    if (Notification.isSupported()) {
      new Notification({ title: String(title || "KOVA"), body: String(body || "") }).show();
    }
  });
  ipcMain.handle("kova:encrypt-secret", (_evt, plain) => {
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.encryptString(String(plain)).toString("base64");
    }
    return String(plain);
  });
  ipcMain.handle("kova:check-ota", async () => {
    if (!app.isPackaged) {
      return { checked: false, reason: "OTA checks run in packaged production builds." };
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
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: "#FAFAFB",
    title: "KOVA — Local Signal Intelligence",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.on("close", (e) => {
    if (!app.isQuitting && tray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
  await mainWindow.loadURL(`http://127.0.0.1:${activePort}/app`);
}

app.whenReady().then(() => {
  setupIpcHandlers();
  setupTray();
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
