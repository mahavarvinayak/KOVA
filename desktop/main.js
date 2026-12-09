const { app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage, shell } = require("electron");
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
let activePort = 8742;
let lastStderr = "";

// Prevent multiple zombie instances when user double-clicks KOVA.exe
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function getKovaHome() {
  return process.env.KOVA_HOME || path.join(os.homedir(), ".kova");
}

function appendBootLog(line) {
  try {
    const logDir = path.join(getKovaHome(), "logs");
    fs.mkdirSync(logDir, { recursive: true });
    fs.appendFileSync(
      path.join(logDir, "desktop-boot.log"),
      `[${new Date().toISOString()}] ${line}\n`,
      "utf-8"
    );
  } catch {
    // Ignore logging errors
  }
}

function computeHardwareId() {
  const raw = `${os.platform()}|${os.arch()}|${os.hostname()}|${os.cpus().length}`;
  const digest = crypto.createHash("sha256").update(raw).digest("hex").toUpperCase();
  return `HW-${digest.slice(0, 4)}-${digest.slice(4, 8)}-${digest.slice(8, 12)}`;
}

function resolvePaths() {
  const home = os.homedir();
  const isWin = process.platform === "win32";
  const uvName = isWin ? "uv.exe" : "uv";
  const base = app.isPackaged
    ? path.join(process.resourcesPath, "kova_app")
    : path.resolve(__dirname, "..");

  const uvCandidates = [
    path.join(base, "bin", uvName),
    path.join(__dirname, "bin", uvName),
    path.join(home, ".local", "bin", uvName),
    path.join(home, ".cargo", "bin", uvName),
    isWin ? path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Links", uvName) : "/usr/local/bin/uv",
  ].filter(Boolean);

  const foundUv = uvCandidates.find((p) => fs.existsSync(p)) || uvName;

  return {
    backendDir: path.join(base, "backend"),
    frontendDist: path.join(base, "frontend", "dist"),
    nativeEngine: path.join(base, "bin", isWin ? "kova-engine.exe" : "kova-engine"),
    uvBin: foundUv,
  };
}

function findFreePort(preferred = 8742) {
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

function bootSplashDataUrl(message, isError = false) {
  const safeMsg = String(message).replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = `<!doctype html><html><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#FAFAFB;font-family:-apple-system,Segoe UI,sans-serif;color:#09090B;">
    <div style="max-width:480px;width:90%;background:#fff;border:1px solid #E4E4E7;border-radius:16px;padding:32px;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,0.06);">
      <div style="width:40px;height:40px;margin:0 auto 16px;border:1.5px solid #09090B;border-radius:8px;display:flex;align-items:center;justify-content:center;font-family:monospace;font-weight:700;">K</div>
      <div style="font-size:17px;font-weight:600;margin-bottom:8px;">${isError ? "KOVA Engine Failed to Start" : "Starting KOVA Workstation"}</div>
      <div style="font-size:12px;color:${isError ? "#DC2626" : "#71717A"};line-height:1.5;white-space:pre-wrap;word-break:break-word;">${safeMsg}</div>
      ${isError ? `<div style="margin-top:16px;font-size:11px;color:#71717A;">Log saved to: ~/.kova/logs/desktop-boot.log</div>` : `<div style="margin-top:18px;height:4px;background:#F4F4F5;border-radius:99px;overflow:hidden;"><div style="width:45%;height:100%;background:#09090B;border-radius:99px;"></div></div>`}
    </div></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function startSidecar(port) {
  return new Promise((resolveExit, rejectEarly) => {
    const { backendDir, nativeEngine, uvBin } = resolvePaths();
    const kovaHome = getKovaHome();
    const userVenv = path.join(kovaHome, "runtimes", "py313", ".venv");
    const devVenvPy =
      process.platform === "win32"
        ? path.join(backendDir, ".venv", "Scripts", "python.exe")
        : path.join(backendDir, ".venv", "bin", "python");
    const env = { ...process.env, KOVA_HOME: kovaHome, KOVA_PORT: String(port), UV_PROJECT_ENVIRONMENT: userVenv };

    lastStderr = "";
    let cmd = "";
    let args = [];

    if (fs.existsSync(nativeEngine)) {
      cmd = nativeEngine;
      args = [];
    } else if (fs.existsSync(devVenvPy)) {
      cmd = devVenvPy;
      args = ["-m", "uvicorn", "kova_core.main:app", "--host", "127.0.0.1", "--port", String(port)];
    } else {
      cmd = uvBin;
      args = ["run", "--frozen", "--project", backendDir, "--python", "3.13", "uvicorn", "kova_core.main:app", "--host", "127.0.0.1", "--port", String(port)];
    }

    appendBootLog(`Spawning backend: ${cmd} ${args.join(" ")} (cwd=${backendDir})`);
    backendProc = spawn(cmd, args, { cwd: backendDir, env, windowsHide: true, stdio: "pipe" });

    backendProc.stdout.on("data", (d) => appendBootLog(`[stdout] ${d.toString().trim()}`));
    backendProc.stderr.on("data", (d) => {
      const s = d.toString().trim();
      lastStderr = (lastStderr + "\n" + s).slice(-1200);
      appendBootLog(`[stderr] ${s}`);
    });

    backendProc.on("error", (err) => {
      appendBootLog(`[spawn error] ${err.message}`);
      rejectEarly(
        new Error(
          `Could not launch '${cmd}' (${err.code || err.message}).\n\nInstall uv (winget install astral-sh.uv) or place uv.exe inside resources/kova_app/bin/.`
        )
      );
    });

    backendProc.on("exit", (code) => {
      appendBootLog(`[exit] code=${code}`);
      if (code && code !== 0 && !app.isQuitting) {
        rejectEarly(new Error(`Backend exited with code ${code}.\n\n${lastStderr || "No stderr output."}`));
      }
    });

    // Poll health immediately while also failing fast if process dies
    const start = Date.now();
    const timeoutMs = 120000;
    const poll = () => {
      if (!backendProc || backendProc.exitCode !== null) return;
      const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
        if (res.statusCode === 200) {
          res.resume();
          resolveExit(true);
        } else {
          res.resume();
          retry();
        }
      });
      req.on("error", retry);
    };
    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        rejectEarly(new Error(`Timed out waiting for KOVA local engine on port ${port}.\n\n${lastStderr}`));
        return;
      }
      setTimeout(poll, 300);
    };
    poll();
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
      { label: "Open Boot Logs", click: () => shell.openPath(path.join(getKovaHome(), "logs")) },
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
    // Headless environment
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
  // Open visible window IMMEDIATELY (<300ms) so double-click ALWAYS responds visually
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: "#FAFAFB",
    title: "KOVA — Local Signal Intelligence",
    show: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  await mainWindow.loadURL(
    bootSplashDataUrl("Initializing local workstation engine...\n(First launch downloads isolated Python 3.13 runtime)")
  );

  mainWindow.on("close", (e) => {
    if (!app.isQuitting && tray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  activePort = await findFreePort(8742);
  try {
    await startSidecar(activePort);
    await mainWindow.loadURL(`http://127.0.0.1:${activePort}/app`);
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    appendBootLog(`[FATAL] ${msg}`);
    await mainWindow.loadURL(bootSplashDataUrl(msg, true));
  }
}

app.whenReady().then(() => {
  setupIpcHandlers();
  setupTray();
  createWindow().catch((err) => {
    appendBootLog(`[BOOT ERROR] ${err}`);
    dialog.showErrorBox("KOVA Startup Error", String(err && err.message ? err.message : err));
    stopSidecar();
    app.quit();
  });
});

app.on("before-quit", () => {
  app.isQuitting = true;
  stopSidecar();
});
