// Fixed imports and initialization
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const os = require('os');

// Check if required modules are loaded
if (!app || !BrowserWindow || !ipcMain) {
  console.error('❌ Failed to load required Electron modules');
  console.log('Available modules:', { app: !!app, BrowserWindow: !!BrowserWindow, ipcMain: !!ipcMain });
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
    get(key) { return this.data[key]; },
    set(key, value) { this.data[key] = value; },
    delete(key) { 
      delete this.data[key]; 
      return true; // Match electron-store behavior
    },
    has(key) { return key in this.data; },
    clear() { 
      this.data = {}; 
      return true; // Match electron-store behavior
    },
    get size() { return Object.keys(this.data).length; },
    get store() { return this.data; },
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

// Improved store clearing handler
ipcMain.handle('clear-all-data', async () => {
  try {
    console.log('🔄 Attempting to clear store...');
    console.log('📊 Store path:', store.path);
    console.log('📦 Store size before:', store.size);
    
    if (store.store) {
      console.log('📋 Store contents before:', JSON.stringify(store.store, null, 2));
    }
    
    // Get all keys before clearing to verify what we're removing
    const keysBeforeClear = store.store ? Object.keys(store.store) : [];
    console.log('🔑 Keys to clear:', keysBeforeClear);
    
    // Method 1: Clear all data at once
    store.clear();
    
    // Verify the clear worked
    let clearedSuccessfully = store.size === 0;
    
    // If clear() didn't work, try manual deletion of each key
    if (!clearedSuccessfully && store.store) {
      console.log('⚠️ store.clear() didn\'t work completely, trying manual deletion...');
      
      // Get remaining keys and delete them individually
      const remainingKeys = Object.keys(store.store);
      for (const key of remainingKeys) {
        store.delete(key);
        console.log(`🗑️ Manually deleted key: ${key}`);
      }
      
      clearedSuccessfully = store.size === 0;
    }
    
    // Force file system sync with longer delay
    await new Promise(resolve => setTimeout(resolve, 250));
    
    // Final verification
    console.log('📦 Store size after:', store.size);
    if (store.store) {
      console.log('📋 Store contents after:', JSON.stringify(store.store, null, 2));
      console.log('🔑 Remaining keys:', Object.keys(store.store));
    }
    
    if (clearedSuccessfully) {
      console.log('✅ Store cleared successfully');
      return {
        success: true,
        message: 'All data cleared successfully',
        clearedKeys: keysBeforeClear,
        finalSize: store.size
      };
    } else {
      console.log('❌ Store clearing failed');
      return {
        success: false,
        message: 'Failed to clear all data',
        remainingKeys: store.store ? Object.keys(store.store) : [],
        finalSize: store.size
      };
    }
    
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

// System info handler with better error handling
ipcMain.handle('get-system-info', async () => {
  try {
    const cpuUsage = await getCpuUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const uptime = os.uptime();
    
    let netStats = { rx_sec: 0, tx_sec: 0 };
    let fsSize = { size: 0, used: 0 };
    
    // Only use systeminformation if available
    if (si) {
      try {
        const network = await si.networkStats();
        if (network.length > 0) {
          netStats = network.reduce((acc, iface) => {
            acc.rx_sec += iface.rx_sec || 0;
            acc.tx_sec += iface.tx_sec || 0;
            return acc;
          }, { rx_sec: 0, tx_sec: 0 });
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
          }, { size: 0, used: 0 });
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

// CPU usage helper function
let lastCpuInfo;
async function getCpuUsage() {
  return new Promise(resolve => {
    try {
      const cpus = os.cpus();
      let totalIdle = 0, totalTick = 0;
      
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
      
      lastCpuInfo = { totalIdle, totalTick };
    } catch (error) {
      console.error('Error calculating CPU usage:', error);
      resolve(0);
    }
  });
}

// Rest of your handlers...
// (I'll continue with the remaining handlers in the next part if you need them)

console.log('🚀 All IPC handlers registered successfully');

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

  // Load your HTML file
  mainWindow.loadFile('src/renderer/pages/main-window/visual-map.html');

  mainWindow.webContents.setWindowOpenHandler(({ url: newUrl }) => {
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
    
    return { action: 'deny' };
  });
}

// App lifecycle
app.whenReady().then(() => {
  createWindow();
  console.log('🎯 Electron app initialized successfully');
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});