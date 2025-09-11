// ================= ELECTRON MAIN PROCESS =================
// Enhanced main.js for Visual Code Mapper
// Improved version with better error handling, security, and performance

const { app, BrowserWindow, ipcMain, session, shell, dialog } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs').promises;

// ================= MODULE VALIDATION =================
const requiredModules = { app, BrowserWindow, ipcMain, session };
const missingModules = Object.entries(requiredModules)
  .filter(([name, module]) => !module)
  .map(([name]) => name);

if (missingModules.length > 0) {
  console.error(`Critical Error: Missing Electron modules: ${missingModules.join(', ')}`);
  process.exit(1);
}

// ================= OPTIONAL DEPENDENCIES =================
let si = null;
let Store = null;
let store = null;

// System information module (optional)
try {
  si = require('systeminformation');
  console.log('System information module loaded successfully');
} catch (error) {
  console.warn('systeminformation module not available - using fallback system monitoring');
}

// Electron store (optional)
try {
  const StoreImport = require('electron-store');
  Store = StoreImport.default || StoreImport;
  store = new Store({
    name: 'visual-code-mapper',
    defaults: {
      windowBounds: { width: 1200, height: 800 },
      theme: 'dark',
      settings: {}
    }
  });
  console.log('Electron store initialized with persistence');
} catch (error) {
  console.warn('electron-store not available - using in-memory fallback');
  store = createMemoryStore();
}

// ================= FALLBACK STORE IMPLEMENTATION =================
function createMemoryStore() {
  const data = {
    windowBounds: { width: 1200, height: 800 },
    theme: 'dark',
    settings: {}
  };
  
  return {
    data,
    get(key) {
      return key ? data[key] : data;
    },
    set(key, value) {
      if (typeof key === 'object') {
        Object.assign(data, key);
      } else {
        data[key] = value;
      }
    },
    delete(key) {
      delete data[key];
      return true;
    },
    has(key) {
      return key in data;
    },
    clear() {
      Object.keys(data).forEach(key => delete data[key]);
      Object.assign(data, {
        windowBounds: { width: 1200, height: 800 },
        theme: 'dark',
        settings: {}
      });
    },
    get size() {
      return Object.keys(data).length;
    },
    get store() {
      return data;
    },
    path: 'memory-fallback'
  };
}

// ================= GLOBAL STATE =================
let mainWindow = null;
let monitorWindow = null;
let youtubeWindow = null;
let aiCompanionWindow = null;
let isCreatingWindow = false;
let cpuUsageHistory = [];
let systemInfoCache = null;
let systemInfoCacheTime = 0;

// ================= SECURITY CONFIGURATION =================
app.whenReady().then(() => {
  // Set Content Security Policy
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': ['default-src \'self\' \'unsafe-inline\' \'unsafe-eval\' data: https:']
      }
    });
  });

  // Block certain external requests for security
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['*://*.doubleclick.net/*'] }, (details, callback) => {
    callback({ cancel: true });
  });
});

// ================= WINDOW MANAGEMENT =================
function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.focus();
    return;
  }

  const savedBounds = store.get('windowBounds') || { width: 1200, height: 800 };
  
  mainWindow = new BrowserWindow({
    width: savedBounds.width,
    height: savedBounds.height,
    minWidth: 800,
    minHeight: 600,
    icon: path.join(__dirname, 'assets', 'icon.png'), // Add app icon if available
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true, // Keep security enabled
      allowRunningInsecureContent: false
    },
    show: false // Don't show until ready
  });

  // Load the visual mapper HTML file
  const htmlPath = path.join(__dirname, 'visual-map.html');
  
  fs.access(htmlPath)
    .then(() => mainWindow.loadFile(htmlPath))
    .catch(() => {
      console.error(`HTML file not found at: ${htmlPath}`);
      // Try alternative path
      const altPath = path.join(__dirname, 'Mappingsetup', 'src', 'visual-map.html');
      return mainWindow.loadFile(altPath);
    })
    .catch((error) => {
      console.error('Failed to load HTML file:', error);
      // Load fallback content
      mainWindow.loadURL(`data:text/html,${encodeURIComponent(`
        <html>
          <body style="font-family: Arial; padding: 50px; text-align: center;">
            <h1>Visual Code Mapper</h1>
            <p>Error: Could not load main interface</p>
            <p>Please check that visual-map.html exists in the correct location</p>
          </body>
        </html>
      `)}`);
    });

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (process.env.NODE_ENV === 'development') {
      mainWindow.webContents.openDevTools();
    }
  });

  // Save window bounds on resize
  mainWindow.on('resize', () => {
    const bounds = mainWindow.getBounds();
    store.set('windowBounds', bounds);
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Prevent navigation to external sites
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://') && !url.startsWith('data:')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  console.log('Main window created successfully');
}

// ================= SYSTEM MONITORING UTILITIES =================
async function getCpuUsage() {
  return new Promise((resolve) => {
    const cpus = os.cpus();
    let totalIdle = 0;
    let totalTick = 0;

    for (const cpu of cpus) {
      for (const type in cpu.times) {
        totalTick += cpu.times[type];
      }
      totalIdle += cpu.times.idle;
    }

    const currentTime = Date.now();
    const lastMeasurement = cpuUsageHistory[cpuUsageHistory.length - 1];

    if (lastMeasurement && currentTime - lastMeasurement.time > 500) {
      const idleDiff = totalIdle - lastMeasurement.totalIdle;
      const totalDiff = totalTick - lastMeasurement.totalTick;
      const usage = Math.max(0, Math.min(100, 100 - (100 * idleDiff / totalDiff)));
      
      // Keep only last 60 measurements (for history)
      cpuUsageHistory.push({ time: currentTime, totalIdle, totalTick, usage });
      if (cpuUsageHistory.length > 60) {
        cpuUsageHistory.shift();
      }
      
      resolve(Math.round(usage * 10) / 10);
    } else if (!lastMeasurement) {
      cpuUsageHistory.push({ time: currentTime, totalIdle, totalTick, usage: 0 });
      resolve(0);
    } else {
      resolve(lastMeasurement.usage || 0);
    }
  });
}

async function getSystemInfo() {
  const currentTime = Date.now();
  
  // Use cache if less than 2 seconds old
  if (systemInfoCache && currentTime - systemInfoCacheTime < 2000) {
    return systemInfoCache;
  }

  try {
    const cpuUsage = await getCpuUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const uptime = os.uptime();

    let systemInfo = {
      cpuUsage,
      cpuLoad: os.loadavg()[0],
      totalRam: totalMem,
      freeRam: freeMem,
      usedRam: totalMem - freeMem,
      uptime,
      platform: os.platform(),
      arch: os.arch(),
      hostname: os.hostname(),
      netRx: 0,
      netTx: 0,
      diskTotal: 0,
      diskUsed: 0
    };

    // Enhanced system info if systeminformation is available
    if (si) {
      try {
        const [networkStats, fsSize, cpuInfo] = await Promise.all([
          si.networkStats().catch(() => []),
          si.fsSize().catch(() => []),
          si.cpu().catch(() => ({}))
        ]);

        // Network statistics
        if (networkStats.length > 0) {
          const netData = networkStats.reduce((acc, iface) => ({
            rx_sec: acc.rx_sec + (iface.rx_sec || 0),
            tx_sec: acc.tx_sec + (iface.tx_sec || 0)
          }), { rx_sec: 0, tx_sec: 0 });
          
          systemInfo.netRx = netData.rx_sec;
          systemInfo.netTx = netData.tx_sec;
        }

        // Disk statistics
        if (fsSize.length > 0) {
          const diskData = fsSize.reduce((acc, disk) => ({
            size: acc.size + (disk.size || 0),
            used: acc.used + (disk.used || 0)
          }), { size: 0, used: 0 });
          
          systemInfo.diskTotal = diskData.size;
          systemInfo.diskUsed = diskData.used;
        }

        // CPU info
        if (cpuInfo.brand) {
          systemInfo.cpuModel = cpuInfo.brand;
          systemInfo.cpuCores = cpuInfo.cores;
        }
      } catch (error) {
        console.error('Error getting enhanced system info:', error);
      }
    }

    // Cache the result
    systemInfoCache = systemInfo;
    systemInfoCacheTime = currentTime;
    
    return systemInfo;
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
}

// ================= IPC HANDLERS =================

// Data persistence handlers
ipcMain.handle('store:get', async (event, key) => {
  try {
    return store.get(key);
  } catch (error) {
    console.error('Error getting store item:', error);
    return null;
  }
});

ipcMain.handle('store:set', async (event, key, value) => {
  try {
    store.set(key, value);
    return true;
  } catch (error) {
    console.error('Error setting store item:', error);
    return false;
  }
});

ipcMain.handle('store:delete', async (event, key) => {
  try {
    return store.delete(key);
  } catch (error) {
    console.error('Error deleting store item:', error);
    return false;
  }
});

ipcMain.handle('store:clear', async () => {
  try {
    const keysBefore = Object.keys(store.store || store.data || {});
    store.clear();
    console.log(`Store cleared. Removed ${keysBefore.length} items`);
    return {
      success: true,
      clearedCount: keysBefore.length,
      message: 'Store cleared successfully'
    };
  } catch (error) {
    console.error('Error clearing store:', error);
    return {
      success: false,
      message: error.message
    };
  }
});

// System information handlers
ipcMain.handle('system:info', async () => {
  return await getSystemInfo();
});

ipcMain.handle('system:wifi', async () => {
  if (!si) return null;
  
  try {
    const [wifiConnections, networkInterfaces, defaultGateway] = await Promise.all([
      si.wifiConnections(),
      si.networkInterfaces(),
      si.networkGatewayDefault()
    ]);

    if (wifiConnections.length > 0) {
      const wifi = wifiConnections[0];
      const wifiInterface = networkInterfaces.find(iface =>
        iface.iface === wifi.iface || ['en0', 'en1', 'wlan0'].includes(iface.iface)
      );

      return {
        ssid: wifi.ssid || 'Unknown',
        signal: wifi.signalLevel || -50,
        ip: wifiInterface?.ip4 || 'Unknown',
        mac: wifiInterface?.mac || 'Unknown',
        speed: wifi.txRate || 'Unknown',
        frequency: wifi.frequency ? (wifi.frequency / 1000).toFixed(1) : '2.4',
        security: Array.isArray(wifi.security) ? wifi.security.join(', ') : 'Unknown',
        gateway: defaultGateway || 'Unknown',
        iface: wifi.iface || 'Unknown'
      };
    }
    return null;
  } catch (error) {
    console.error('Error getting WiFi info:', error);
    return null;
  }
});

ipcMain.handle('system:battery', async () => {
  if (!si) return null;
  
  try {
    return await si.battery();
  } catch (error) {
    console.error('Error getting battery info:', error);
    return null;
  }
});

// Window management handlers
ipcMain.handle('window:system-monitor', async () => {
  if (monitorWindow && !monitorWindow.isDestroyed()) {
    monitorWindow.focus();
    return { success: true, message: 'System monitor focused' };
  }

  if (isCreatingWindow) {
    return { success: false, message: 'Window creation in progress' };
  }

  try {
    isCreatingWindow = true;
    
    monitorWindow = new BrowserWindow({
      parent: mainWindow,
      width: 800,
      height: 600,
      minWidth: 600,
      minHeight: 400,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js')
      }
    });

    const monitorHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>System Monitor</title>
        <meta charset="UTF-8">
        <style>
          body { 
            font-family: 'Segoe UI', system-ui, sans-serif; 
            background: linear-gradient(135deg, #1a1a1a, #2d2d2d); 
            color: #fff; 
            padding: 20px; 
            margin: 0; 
          }
          .header { text-align: center; margin-bottom: 30px; }
          .header h1 { color: #4CAF50; margin: 0; }
          .header .status { color: #888; font-size: 14px; margin-top: 10px; }
          .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; }
          .metric-card { 
            background: rgba(45, 45, 45, 0.8); 
            padding: 20px; 
            border-radius: 12px; 
            border-left: 4px solid #4CAF50; 
            backdrop-filter: blur(10px);
            transition: transform 0.2s;
          }
          .metric-card:hover { transform: translateY(-2px); }
          .metric-value { font-size: 2.5em; font-weight: bold; color: #4CAF50; margin-bottom: 5px; }
          .metric-label { font-size: 14px; opacity: 0.8; text-transform: uppercase; letter-spacing: 1px; }
          .metric-detail { font-size: 12px; color: #aaa; margin-top: 10px; }
          .refresh-btn {
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #4CAF50;
            color: white;
            border: none;
            padding: 12px 20px;
            border-radius: 25px;
            cursor: pointer;
            font-size: 14px;
          }
          .refresh-btn:hover { background: #66bb6a; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>📊 System Monitor</h1>
          <div class="status">Real-time system performance metrics</div>
        </div>
        <div class="metrics" id="metrics">
          <!-- Metrics will be populated by JavaScript -->
        </div>
        <button class="refresh-btn" onclick="updateMetrics()">🔄 Refresh</button>
        
        <script>
          let updateInterval;
          
          async function updateMetrics() {
            try {
              const info = await window.electronAPI.getSystemInfo();
              const metrics = document.getElementById('metrics');
              
              metrics.innerHTML = \`
                <div class="metric-card">
                  <div class="metric-value">\${info.cpuUsage}%</div>
                  <div class="metric-label">CPU Usage</div>
                  <div class="metric-detail">Load: \${info.cpuLoad?.toFixed(2) || 'N/A'}</div>
                </div>
                <div class="metric-card">
                  <div class="metric-value">\${((info.usedRam / info.totalRam) * 100).toFixed(1)}%</div>
                  <div class="metric-label">Memory Usage</div>
                  <div class="metric-detail">\${(info.usedRam / 1024**3).toFixed(1)}GB / \${(info.totalRam / 1024**3).toFixed(1)}GB</div>
                </div>
                <div class="metric-card">
                  <div class="metric-value">\${(info.netRx / 1024).toFixed(1)}</div>
                  <div class="metric-label">Network RX (KB/s)</div>
                  <div class="metric-detail">TX: \${(info.netTx / 1024).toFixed(1)} KB/s</div>
                </div>
                <div class="metric-card">
                  <div class="metric-value">\${info.diskTotal ? ((info.diskUsed / info.diskTotal) * 100).toFixed(1) : 'N/A'}%</div>
                  <div class="metric-label">Disk Usage</div>
                  <div class="metric-detail">\${info.diskTotal ? (info.diskUsed / 1024**3).toFixed(1) + 'GB / ' + (info.diskTotal / 1024**3).toFixed(1) + 'GB' : 'No data'}</div>
                </div>
                <div class="metric-card">
                  <div class="metric-value">\${Math.floor(info.uptime / 3600)}h</div>
                  <div class="metric-label">Uptime</div>
                  <div class="metric-detail">\${Math.floor((info.uptime % 3600) / 60)}m \${Math.floor(info.uptime % 60)}s</div>
                </div>
                <div class="metric-card">
                  <div class="metric-value">\${info.platform}</div>
                  <div class="metric-label">Platform</div>
                  <div class="metric-detail">Architecture: \${info.arch}</div>
                </div>
              \`;
            } catch (error) {
              console.error('Error updating metrics:', error);
            }
          }
          
          // Initial load
          updateMetrics();
          
          // Update every 2 seconds
          updateInterval = setInterval(updateMetrics, 2000);
          
          // Cleanup on window close
          window.addEventListener('beforeunload', () => {
            if (updateInterval) clearInterval(updateInterval);
          });
        </script>
      </body>
      </html>
    `;

    await monitorWindow.loadURL('data:text/html,' + encodeURIComponent(monitorHTML));
    
    monitorWindow.once('ready-to-show', () => {
      monitorWindow.show();
      isCreatingWindow = false;
    });

    monitorWindow.on('closed', () => {
      monitorWindow = null;
      isCreatingWindow = false;
    });

    return { success: true, message: 'System monitor opened' };
  } catch (error) {
    isCreatingWindow = false;
    console.error('Error creating system monitor:', error);
    return { success: false, message: error.message };
  }
});

ipcMain.handle('window:youtube', async (event, url) => {
  if (youtubeWindow && !youtubeWindow.isDestroyed()) {
    youtubeWindow.focus();
    youtubeWindow.loadURL(url);
    return { success: true, message: 'YouTube window focused and updated' };
  }

  try {
    youtubeWindow = new BrowserWindow({
      parent: mainWindow,
      width: 400,
      height: 300,
      minWidth: 300,
      minHeight: 200,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true
      }
    });

    await youtubeWindow.loadURL(url);
    
    youtubeWindow.once('ready-to-show', () => {
      youtubeWindow.show();
    });

    youtubeWindow.on('closed', () => {
      youtubeWindow = null;
    });

    return { success: true, message: 'YouTube window opened' };
  } catch (error) {
    console.error('Error opening YouTube window:', error);
    return { success: false, message: error.message };
  }
});

ipcMain.handle('window:coming-soon', async () => {
  try {
    const comingSoonWindow = new BrowserWindow({
      parent: mainWindow,
      width: 400,
      height: 350,
      resizable: false,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Coming Soon</title>
        <style>
          body { 
            font-family: 'Segoe UI', system-ui, sans-serif; 
            text-align: center; 
            padding: 50px 20px; 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            margin: 0;
          }
          h1 { font-size: 2.5em; margin-bottom: 20px; }
          p { font-size: 1.1em; opacity: 0.9; line-height: 1.6; }
          .icon { font-size: 4em; margin-bottom: 20px; }
          .close-btn {
            margin-top: 30px;
            padding: 12px 24px;
            background: rgba(255,255,255,0.2);
            border: 2px solid white;
            color: white;
            border-radius: 25px;
            cursor: pointer;
            font-size: 14px;
          }
          .close-btn:hover { background: rgba(255,255,255,0.3); }
        </style>
      </head>
      <body>
        <div class="icon">🚀</div>
        <h1>Coming Soon</h1>
        <p>This feature is currently under development</p>
        <p>Part of the Visual Code Mapper project</p>
        <button class="close-btn" onclick="window.close()">Close</button>
      </body>
      </html>
    `;

    await comingSoonWindow.loadURL('data:text/html,' + encodeURIComponent(html));
    
    comingSoonWindow.once('ready-to-show', () => {
      comingSoonWindow.show();
    });

    return { success: true, message: 'Coming soon window opened' };
  } catch (error) {
    console.error('Error opening coming soon window:', error);
    return { success: false, message: error.message };
  }
});

// File operations
ipcMain.handle('file:save-dialog', async () => {
  try {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Code Map',
      defaultPath: 'code-map.json',
      filters: [
        { name: 'JSON Files', extensions: ['json'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });
    return result;
  } catch (error) {
    console.error('Error showing save dialog:', error);
    return { canceled: true };
  }
});

ipcMain.handle('file:open-dialog', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Code Files',
      filters: [
        { name: 'Code Files', extensions: ['js', 'ts', 'py'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      properties: ['openFile', 'multiSelections']
    });
    return result;
  } catch (error) {
    console.error('Error showing open dialog:', error);
    return { canceled: true };
  }
});

// App lifecycle
app.whenReady().then(createMainWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});

// Cleanup on app quit
app.on('before-quit', () => {
  // Clear intervals and cleanup
  cpuUsageHistory = [];
  systemInfoCache = null;
});

console.log('Enhanced Electron main process initialized successfully');
console.log(`Store path: ${store.path}`);
console.log(`System info available: ${!!si}`);