// 猴哥护眼 - macOS 菜单栏护眼提醒
// 每 30 分钟全屏休息 30 秒，休息前 30 秒提醒，开始和结束都响铃。
// 不联网，无统计，无自动更新。
'use strict';

const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage } = require('electron');
const path = require('node:path');
const { execFile } = require('node:child_process');
const {
  BREAK_INTERVAL_MS,
  NOTIFY_BEFORE_MS,
  BREAK_DURATION_MS,
  PAUSE_MS,
  formatRemaining,
  computeNextBreak,
  shouldNotify,
  shouldStartBreak,
} = require('./schedule');

const BREAK_DURATION_SEC = BREAK_DURATION_MS / 1000;
const BELL_SOUND = '/System/Library/Sounds/Glass.aiff';

// 只允许一个实例
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let tray = null;
let breakWindow = null;
let nextBreakAt = Date.now() + BREAK_INTERVAL_MS;
let pausedUntil = 0;
let notified = false;
let inBreak = false;
let trayMenu = null;

function playBell() {
  // 用系统自带提示音，不打包任何音频文件
  execFile('afplay', [BELL_SOUND], () => {});
}

// ---- 菜单栏小图标：画一只简单的“眼睛”轮廓（模板图，适配浅色/深色菜单栏）----
function makeTrayIcon() {
  const W = 22;
  const H = 22;
  const cx = 11;
  const cy = 11;
  const rx = 9;
  const ry = 5.5;
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    const rowStart = y * (1 + W * 4);
    raw[rowStart] = 0; // 每行开头一个 filter 字节
    for (let x = 0; x < W; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const ellipse = dx * dx + dy * dy;
      const distCenter = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      // 眼睛外框（椭圆环）+ 瞳孔
      const onRing = Math.abs(ellipse - 1) < 0.28;
      const onPupil = distCenter < 2.6;
      const alpha = onRing || onPupil ? 255 : 0;
      const i = rowStart + 1 + x * 4;
      raw[i] = 0;
      raw[i + 1] = 0;
      raw[i + 2] = 0;
      raw[i + 3] = alpha;
    }
  }
  const png = encodePng(W, H, raw);
  const image = nativeImage.createFromBuffer(png);
  image.setTemplateImage(true);
  return image;
}

// 最小 PNG 编码器（RGBA，8 位），只依赖 Node 内置 zlib
function encodePng(width, height, rgbaRows) {
  const zlib = require('node:zlib');
  const crcTable = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 位深
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(rgbaRows);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildTrayMenu() {
  const paused = pausedUntil > Date.now();
  trayMenu = Menu.buildFromTemplate([
    {
      label: '立即休息',
      click: () => {
        if (inBreak) return;
        pausedUntil = 0;
        startBreak();
      },
    },
    {
      label: '跳过这次',
      enabled: !paused && !inBreak,
      click: () => {
        nextBreakAt = computeNextBreak(Date.now(), BREAK_INTERVAL_MS);
        notified = false;
        updateTrayTitle();
      },
    },
    {
      label: paused ? '恢复计时' : '暂停 1 小时',
      click: () => {
        if (paused) {
          pausedUntil = 0;
          nextBreakAt = computeNextBreak(Date.now(), BREAK_INTERVAL_MS);
          notified = false;
        } else {
          pausedUntil = Date.now() + PAUSE_MS;
        }
        buildTrayMenu();
        updateTrayTitle();
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => app.quit(),
    },
  ]);
  tray.setContextMenu(trayMenu);
}

function updateTrayTitle() {
  if (!tray) return;
  if (inBreak) {
    tray.setTitle('休息中');
    return;
  }
  if (pausedUntil > Date.now()) {
    tray.setTitle('已暂停 ' + formatRemaining(pausedUntil - Date.now()));
    return;
  }
  tray.setTitle(formatRemaining(nextBreakAt - Date.now()));
}

function ensureBreakWindow() {
  if (breakWindow) return breakWindow;
  breakWindow = new BrowserWindow({
    fullscreen: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    show: false,
    backgroundColor: '#000000',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });
  breakWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  breakWindow.loadFile(path.join(__dirname, 'break.html'));
  breakWindow.on('closed', () => {
    breakWindow = null;
  });
  return breakWindow;
}

function startBreak() {
  if (inBreak) return;
  inBreak = true;
  notified = false;
  playBell();
  const win = ensureBreakWindow();
  const showAndStart = () => {
    win.setFullScreen(true);
    win.show();
    win.focus();
    win.webContents.send('break-start', BREAK_DURATION_SEC);
    updateTrayTitle();
  };
  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', showAndStart);
  } else {
    showAndStart();
  }
}

function endBreak() {
  if (!inBreak) return;
  inBreak = false;
  if (breakWindow) breakWindow.hide();
  playBell();
  nextBreakAt = computeNextBreak(Date.now(), BREAK_INTERVAL_MS);
  notified = false;
  updateTrayTitle();
}

function tick() {
  if (inBreak) return;
  const now = Date.now();
  if (pausedUntil) {
    if (now >= pausedUntil) {
      pausedUntil = 0;
      nextBreakAt = computeNextBreak(now, BREAK_INTERVAL_MS);
      notified = false;
      buildTrayMenu();
    }
    updateTrayTitle();
    return;
  }
  if (shouldNotify(now, nextBreakAt, NOTIFY_BEFORE_MS, notified)) {
    notified = true;
    new Notification({
      title: '猴哥护眼',
      body: '30 秒后开始休息，请准备闭眼休息一下',
    }).show();
  }
  if (shouldStartBreak(now, nextBreakAt)) {
    startBreak();
    return;
  }
  updateTrayTitle();
}

app.whenReady().then(() => {
  app.setName('猴哥护眼');
  // 菜单栏 App，不在程序坞里显示
  app.dock.hide();
  // 开机自启动
  app.setLoginItemSettings({ openAtLogin: true });

  tray = new Tray(makeTrayIcon());
  tray.setToolTip('猴哥护眼：每 30 分钟休息 30 秒');
  buildTrayMenu();
  updateTrayTitle();
  tray.on('click', () => {
    updateTrayTitle();
  });

  ensureBreakWindow();

  ipcMain.on('break-finished', () => endBreak());
  ipcMain.on('skip-break', () => endBreak());

  setInterval(tick, 1000);
});

// 菜单栏 App：所有窗口关了也不退出
app.on('window-all-closed', () => {});
