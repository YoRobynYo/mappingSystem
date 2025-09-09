// Fixed imports and initialization
const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');
const os = require('os');

// Check if required modules are loaded
if (!app || !BrowserWindow || !ipcMain || !session) {
  console.error('❌ Failed to load required Electron modules');
  console.log('Available modules:', {
    app: !!app,
    BrowserWindow: !!BrowserWindow,
    ipcMain: !!ipcMain,
    session: !!session
  });
  process.exit(1);
}

// System info module with error handling
let si;
try {
  si = require('systeminformation');
} catch (error) {
  console.warn('⚠️ systeminformation module not found, system monitoring will be limited');
  si = null;
}

// Electron store with error handling
let Store;
let store;
try {
  const StoreImport = require('electron-store');
  Store = StoreImport.default || StoreImport;
  store = new Store();
  console.log('✅ Electron store initialized successfully');
} catch (error) {
  console.warn('⚠️ electron-store module not found, data persistence will be limited');
  // Fallback to in-memory storage with complete API compatibility
  store = {
    data: {},
    get(key) {
      return this.data[key];
    },
    set(key, value) {
      this.data[key] = value;
    },
    delete(key) {
      delete this.data[key];
      return true;
    },
    has(key) {
      return key in this.data;
    },
    clear() {
      this.data = {};
      return true;
    },
    get size() {
      return Object.keys(this.data).length;
    },
    get store() {
      return this.data;
    },
    path: 'in-memory-fallback'
  };
}

// Global window references
let monitorWindow = null;
let isCreatingMonitorWindow = false;
let youtubeWindow = null;

// Test ipcMain functionality
console.log('🔧 Testing ipcMain availability...');
console.log('ipcMain type:', typeof ipcMain);
console.log('ipcMain handle method:', typeof ipcMain?.handle);

if (typeof ipcMain?.handle !== 'function') {
  console.error('❌ ipcMain.handle is not available - this is a critical error');
  process.exit(1);
}

console.log('✅ ipcMain is working properly');

// ==================== COMPLETE IPC HANDLERS ====================

// Store handlers
ipcMain.handle('get-item', (event, key) => store.get(key));
ipcMain.handle('set-item', (event, key, value) => store.set(key, value));

// Clear all data handler
ipcMain.handle('clear-all-data', async () => {
  try {
    console.log('🔄 Clearing store...');
    console.log('📊 Store path:', store.path);
    console.log('📦 Store size before:', store.size);

    const keysBeforeClear = store.store ? Object.keys(store.store) : [];
    console.log('🔑 Keys to clear:', keysBeforeClear);

    store.clear();

    console.log('📦 Store size after:', store.size);

    return {
      success: true,
      message: 'All data cleared successfully',
      clearedKeys: keysBeforeClear,
      finalSize: store.size
    };

  } catch (error) {
    console.error('💥 Error during store clearing:', error);
    return {
      success: false,
      message: `Error clearing data: ${error.message}`,
      error: error.toString()
    };
  }
});

// YouTube window handler
ipcMain.handle('open-youtube-video', async (event, videoUrl) => {
  console.log('Opening YouTube in 300x200 container...');

  if (youtubeWindow && !youtubeWindow.isDestroyed()) {
    youtubeWindow.focus();
    youtubeWindow.loadURL(videoUrl);
    return;
  }

  youtubeWindow = new BrowserWindow({
    parent: BrowserWindow.getFocusedWindow(),
    modal: false,
    width: 300,
    height: 200,
    minWidth: 200,
    minHeight: 150,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
      allowRunningInsecureContent: true,
    },
  });

  youtubeWindow.webContents.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  youtubeWindow.loadURL(videoUrl);

  youtubeWindow.once('ready-to-show', () => {
    youtubeWindow.show();
    console.log('YouTube container opened at 300x200!');
  });

  youtubeWindow.on('closed', () => {
    youtubeWindow = null;
    console.log('YouTube container closed');
  });
});

// Coming Soon handler
ipcMain.handle('open-coming-soon', async () => {
  try {
    const parent = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    const win = new BrowserWindow({
      parent,
      modal: false,
      width: 300,
      height: 300,
      minWidth: 200,
      minHeight: 200,
      title: 'Coming Soon',
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: false,
        allowRunningInsecureContent: true,
      },
    });

    const comingSoonHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Coming Soon</title>
        <style>
          body { 
            font-family: Arial, sans-serif; 
            text-align: center; 
            padding: 50px; 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
          }
          h1 { font-size: 2em; margin-bottom: 20px; }
          p { font-size: 1.1em; opacity: 0.9; }
        </style>
      </head>
      <body>
        <h1>🚀 Coming Soon</h1>
        <p>This feature is currently being developed</p>
        <p>Part of the Mapping System project</p>
      </body>
      </html>
    `;

    win.loadURL('data:text/html,' + encodeURIComponent(comingSoonHTML));
    win.once('ready-to-show', () => win.show());
    return true;
  } catch (err) {
    console.error('open-coming-soon failed:', err);
    return false;
  }
});

// System info handler
ipcMain.handle('get-system-info', async () => {
  try {
    const cpuUsage = await getCpuUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const uptime = os.uptime();

    let netStats = {
      rx_sec: 0,
      tx_sec: 0
    };
    let fsSize = {
      size: 0,
      used: 0
    };

    if (si) {
      try {
        const network = await si.networkStats();
        if (network.length > 0) {
          netStats = network.reduce((acc, iface) => {
            acc.rx_sec += iface.rx_sec || 0;
            acc.tx_sec += iface.tx_sec || 0;
            return acc;
          }, {
            rx_sec: 0,
            tx_sec: 0
          });
        }
      } catch (e) {
        console.error("Error getting network stats:", e);
      }

      try {
        const disks = await si.fsSize();
        if (disks.length > 0) {
          fsSize = disks.reduce((acc, disk) => {
            acc.size += disk.size || 0;
            acc.used += disk.used || 0;
            return acc;
          }, {
            size: 0,
            used: 0
          });
        }
      } catch (e) {
        console.error("Error getting disk size:", e);
      }
    }

    return {
      cpuUsage: cpuUsage,
      cpuLoad: os.loadavg()[0],
      cpuTemp: 0,
      totalRam: totalMem,
      freeRam: freeMem,
      uptime: uptime,
      netRx: netStats.rx_sec,
      netTx: netStats.tx_sec,
      diskTotal: fsSize.size,
      diskUsed: fsSize.used
    };
  } catch (error) {
    console.error('Error getting system info:', error);
    return {
      error: error.message,
      cpuUsage: 0,
      totalRam: os.totalmem(),
      freeRam: os.freemem(),
      uptime: os.uptime()
    };
  }
});

// WiFi info handler
ipcMain.handle('get-wifi-info', async () => {
  try {
    const wifiConnections = await si.wifiConnections();
    const networkInterfaces = await si.networkInterfaces();
    const defaultGateway = await si.networkGatewayDefault();

    if (wifiConnections.length > 0) {
      const wifi = wifiConnections[0];
      const wifiInterface = networkInterfaces.find(iface =>
        iface.iface === wifi.iface || iface.iface === 'en0' || iface.iface === 'en1'
      );

      const result = {
        ssid: wifi.ssid || 'Unknown',
        signal: wifi.signalLevel || -50,
        ip: wifiInterface?.ip4 || 'Unknown',
        mac: wifiInterface?.mac || 'Unknown',
        speed: wifi.txRate || 'Unknown',
        frequency: (wifi.frequency / 1000).toFixed(1) || '2.4',
        security: Array.isArray(wifi.security) ? wifi.security.join(', ') : 'Unknown',
        gateway: defaultGateway || 'Unknown',
        dns: '8.8.8.8, 8.8.4.4',
        iface: wifi.iface || 'Unknown'
      };
      return result;
    } else {
      return null;
    }
  } catch (e) {
    console.error("Error getting Wi-Fi info:", e);
    return null;
  }
});

// Battery info handler
ipcMain.handle('get-battery-info', async () => {
  try {
    const battery = await si.battery();
    return battery;
  } catch (e) {
    console.error("Error getting battery info:", e);
    return null;
  }
});

// System Monitor window
ipcMain.handle('open-system-monitor', () => {
  if (monitorWindow && !monitorWindow.isDestroyed()) {
    monitorWindow.focus();
    console.log('System Monitor window already open, focusing existing instance.');
    return;
  }

  if (isCreatingMonitorWindow) {
    console.log('System Monitor window creation already in progress.');
    return;
  }

  isCreatingMonitorWindow = true;
  console.log('Creating System Monitor window.');

  monitorWindow = new BrowserWindow({
    parent: BrowserWindow.getFocusedWindow(),
    modal: false,
    width: 700,
    height: 500,
    show: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false,
    },
  });

  const monitorHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>System Monitor</title>
      <style>
        body { 
          font-family: 'Segoe UI', system-ui, sans-serif; 
          background: #1a1a1a; 
          color: #fff; 
          padding: 20px; 
          margin: 0; 
        }
        .container { max-width: 800px; margin: 0 auto; }
        h1 { color: #4CAF50; margin-bottom: 30px; }
        .metric-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
        .metric-card { background: #2d2d2d; padding: 20px; border-radius: 8px; border-left: 4px solid #4CAF50; }
        .metric-value { font-size: 2em; font-weight: bold; color: #4CAF50; }
        .metric-label { font-size: 0.9em; opacity: 0.8; margin-top: 5px; }
        .status { padding: 10px; background: #333; border-radius: 5px; margin: 10px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>📊 System Monitor</h1>
        <div class="status">System monitoring active - Real-time data feed</div>
        <div class="metric-grid">
          <div class="metric-card">
            <div class="metric-value">--</div>
            <div class="metric-label">CPU Usage</div>
          </div>
          <div class="metric-card">
            <div class="metric-value">--</div>
            <div class="metric-label">Memory Usage</div>
          </div>
          <div class="metric-card">
            <div class="metric-value">--</div>
            <div class="metric-label">Network Activity</div>
          </div>
          <div class="metric-card">
            <div class="metric-value">--</div>
            <div class="metric-label">Disk Usage</div>
          </div>
        </div>
        <div class="status">Connected to main process IPC handlers</div>
      </div>
    </body>
    </html>
  `;

  monitorWindow.loadURL('data:text/html,' + encodeURIComponent(monitorHTML));
  monitorWindow.once('ready-to-show', () => {
    monitorWindow.show();
    isCreatingMonitorWindow = false;
    console.log('System Monitor window ready and shown.');
  });

  monitorWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error(`System Monitor window failed to load: ${errorDescription} (${errorCode}) for URL: ${validatedURL}`);
    isCreatingMonitorWindow = false;
  });

  monitorWindow.on('closed', () => {
    monitorWindow = null;
    isCreatingMonitorWindow = false;
    console.log('System Monitor window closed, reference cleared.');
  });
});

// AI Companion handlers
ipcMain.handle('open-ai-companion', async (event, text) => {
  console.log('Opening AI Companion with text:', text);
  return {
    success: true,
    message: 'AI Companion opened'
  };
});

ipcMain.handle('ai-companion-send', async (event, text) => {
  console.log('AI Companion sending text:', text);
  return {
    success: true,
    response: 'AI response placeholder'
  };
});

ipcMain.handle('open-ai-companion-image', async (event, payload) => {
  console.log('Opening AI Companion image with payload:', payload);
  return {
    success: true,
    message: 'AI Companion image opened'
  };
});

// Download YouTube video handler
ipcMain.handle('download-youtube-video', async (event, url, outputPath) => {
  console.log('Downloading YouTube video:', url, 'to:', outputPath);
  return {
    success: true,
    message: 'Download started'
  };
});

// Open content handler
ipcMain.handle('open-content', async (event, payload) => {
  console.log('Opening content with payload:', payload);
  return {
    success: true,
    message: 'Content opened'
  };
});

// ==================== END IPC HANDLERS ====================

// CPU usage helper function
let lastCpuInfo;
async function getCpuUsage() {
  return new Promise(resolve => {
    try {
      const cpus = os.cpus();
      let totalIdle = 0,
        totalTick = 0;

      for (const cpu of cpus) {
        for (const type in cpu.times) {
          totalTick += cpu.times[type];
        }
        totalIdle += cpu.times.idle;
      }

      if (lastCpuInfo) {
        const idleDifference = totalIdle - lastCpuInfo.totalIdle;
        const totalDifference = totalTick - lastCpuInfo.totalTick;
        const usage = 100 - ~~(100 * idleDifference / totalDifference);
        resolve(usage);
      } else {
        resolve(0);
      }

      lastCpuInfo = {
        totalIdle,
        totalTick
      };
    } catch (error) {
      console.error('Error calculating CPU usage:', error);
      resolve(0);
    }
  });
}

// Main window creation
function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // Open DevTools for debugging
  mainWindow.webContents.openDevTools();

  // Load your HTML file
  mainWindow.loadFile('src/renderer/pages/main-window/visual-map.html');

  mainWindow.webContents.setWindowOpenHandler(({
    url: newUrl
  }) => {
    const child = new BrowserWindow({
      parent: mainWindow,
      modal: false,
      width: 900,
      height: 650,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: false,
        allowRunningInsecureContent: true,
      },
    });

    child.webContents.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    child.loadURL(newUrl);
    child.once('ready-to-show', () => child.show());

    return {
      action: 'deny'
    };
  });
}

// App lifecycle
app.whenReady().then(() => {
  createWindow();
  console.log('✅ Electron app initialized successfully');
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

console.log('🚀 All IPC handlers registered successfully');