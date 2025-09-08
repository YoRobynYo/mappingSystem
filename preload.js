const { contextBridge, ipcRenderer } = require('electron');

// Conditionally expose APIs based on contextIsolation
// For windows with contextIsolation: true (like the main window)
if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('electronAPI', {
    getItem: (key) => ipcRenderer.invoke('get-item', key),
    setItem: (key, value) => ipcRenderer.invoke('set-item', key, value),
    clearAllData: () => ipcRenderer.invoke('clear-all-data'),
    openYoutubeVideo: (videoUrl) => ipcRenderer.invoke('open-youtube-video', videoUrl),
    openContent: (payload) => ipcRenderer.invoke('open-content', payload),
    getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
    openSystemMonitor: () => ipcRenderer.invoke('open-system-monitor'),
    openComingSoon: () => ipcRenderer.invoke('open-coming-soon'),
    openAICompanion: (text) => ipcRenderer.invoke('open-ai-companion', text),
    aiSend: (text) => ipcRenderer.invoke('ai-companion-send', text),
    openAICompanionImage: (payload) => ipcRenderer.invoke('open-ai-companion-image', payload),
    downloadYouTubeVideo: (url, outputPath) => ipcRenderer.invoke('download-youtube-video', url, outputPath),
    
    // ADD BROWSER STORAGE CLEARING
    clearBrowserStorage: () => {
      // Clear all browser storage types
      try {
        localStorage.clear();
        sessionStorage.clear();
        console.log('🗑️ Cleared localStorage and sessionStorage');
        
        // Clear IndexedDB databases
        if (indexedDB && indexedDB.databases) {
          indexedDB.databases().then(databases => {
            databases.forEach(db => {
              if (db.name) {
                indexedDB.deleteDatabase(db.name);
                console.log('🗑️ Deleted IndexedDB:', db.name);
              }
            });
          }).catch(console.error);
        }
        
        // Clear cookies
        document.cookie.split(";").forEach(cookie => {
          const eqPos = cookie.indexOf("=");
          const name = eqPos > -1 ? cookie.substr(0, eqPos) : cookie;
          document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
        });
        
        return 'Browser storage cleared successfully';
      } catch (error) {
        console.error('Error clearing browser storage:', error);
        return 'Error clearing browser storage: ' + error.message;
      }
    }
  });
} else {
  // For windows with contextIsolation: false (like the System Monitor window)
  window.electronAPI = {
    getItem: (key) => ipcRenderer.invoke('get-item', key),
    setItem: (key, value) => ipcRenderer.invoke('set-item', key, value),
    clearAllData: () => ipcRenderer.invoke('clear-all-data'),
    openYoutubeVideo: (videoUrl) => ipcRenderer.invoke('open-youtube-video', videoUrl),
    openContent: (payload) => ipcRenderer.invoke('open-content', payload),
    getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
    openSystemMonitor: () => ipcRenderer.invoke('open-system-monitor'),
    openComingSoon: () => ipcRenderer.invoke('open-coming-soon'),
    openAICompanion: (text) => ipcRenderer.invoke('open-ai-companion', text),
    aiSend: (text) => ipcRenderer.invoke('ai-companion-send', text),
    openAICompanionImage: (payload) => ipcRenderer.invoke('open-ai-companion-image', payload),
    downloadYouTubeVideo: (url, outputPath) => ipcRenderer.invoke('download-youtube-video', url, outputPath),
    
    // ADD BROWSER STORAGE CLEARING
    clearBrowserStorage: () => {
      try {
        localStorage.clear();
        sessionStorage.clear();
        console.log('🗑️ Cleared localStorage and sessionStorage');
        
        if (indexedDB && indexedDB.databases) {
          indexedDB.databases().then(databases => {
            databases.forEach(db => {
              if (db.name) indexedDB.deleteDatabase(db.name);
            });
          });
        }
        
        return 'Browser storage cleared successfully';
      } catch (error) {
        return 'Error clearing browser storage: ' + error.message;
      }
    }
  };
}