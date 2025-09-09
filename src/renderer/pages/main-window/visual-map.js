// Interaction functions calling your exposed IPC methods
function openMonitor() {
  window.electronAPI.openSystemMonitor();
}

function openYoutube() {
  window.electronAPI.openYoutubeVideo('https://youtube.com');
}

function openComingSoon() {
  window.electronAPI.openComingSoon();
}

function openYoutubePlayer() {
  window.electronAPI.openYoutubeVideo('https://youtube.com');
}

function openSystemMonitor() {
  window.electronAPI.openSystemMonitor();
}

function openAICompanion() {
  window.electronAPI.openAICompanion('Hello from UI');
}

function openFileManager() {
  alert('File manager coming soon!');
}

function openSettings() {
  alert('Settings panel coming soon!');
}

function openHelp() {
  alert('Help documentation coming soon!');
}

function clearAllData() {
  window.electronAPI.clearAllData().then(() => {
    window.electronAPI.clearBrowserStorage().then(() => {
      alert('✅ All data cleared successfully!');
      location.reload();
    });
  });
}

// Node rendering with sample test node on load
function renderNodes(nodeData) {
  const canvasContainer = document.getElementById('canvas-container');
  document.querySelectorAll('.node').forEach(node => node.remove());
  let yPosition = 50;
  nodeData.forEach(data => {
    const node = document.createElement('div');
    node.className = 'node';
    node.draggable = true;
    node.style.position = 'absolute';
    node.style.top = `${yPosition}px`;
    node.style.left = '50px';
    node.style.backgroundColor = getNodeColor(data.type);
    node.style.padding = '10px';
    node.style.borderRadius = '6px';
    node.style.color = '#fff';
    node.style.cursor = 'pointer';
    node.innerHTML = `<strong>${data.name}</strong><br><small>${data.type} (Line ${data.line})</small>`;
    canvasContainer.appendChild(node);
    yPosition += 100;
  });
}

function getNodeColor(type) {
  switch (type) {
    case 'function': return '#4CAF50';
    case 'variable': return '#2196F3';
    case 'ipcHandler': return '#FFC107';
    case 'condition': return '#F44336';
    case 'errorHandling': return '#9C27B0';
    default: return '#607D8B';
  }
}

function setupCodeUpload() {
  const canvasContainer = document.getElementById('canvas-container');
  canvasContainer.addEventListener('dragover', e => {
    e.preventDefault();
    e.stopPropagation();
    canvasContainer.style.border = '2px dashed #4CAF50';
    canvasContainer.style.opacity = '0.8';
  });
  canvasContainer.addEventListener('dragleave', e => {
    e.preventDefault();
    e.stopPropagation();
    canvasContainer.style.border = '';
    canvasContainer.style.opacity = '1';
  });
  canvasContainer.addEventListener('drop', e => {
    e.preventDefault();
    e.stopPropagation();
    canvasContainer.style.border = '';
    canvasContainer.style.opacity = '1';

    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.js')) {
      const reader = new FileReader();
      reader.onload = event => {
        const codeContent = event.target.result;
        const parsedNodes = parseCode(codeContent);
        renderNodes(parsedNodes);
      };
      reader.readAsText(file);
    } else {
      alert('Please drop a JavaScript (.js) file.');
    }
  });
}

function initVisualMap() {
  setupCodeUpload();
  // Add a test node on load to confirm rendering works
  renderNodes([{type:'function', name:'testFunction', line:1}]);
}

window.onload = initVisualMap;


//


// Add these functions to visual-map.js
// function openMonitor() {
//     console.log("Open Monitor clicked");
//     // Add your actual functionality here
// }

// function openYoutube() {
//     console.log("Open YouTube clicked");
//     // Add your actual functionality here
// }

// function openComingSoon() {
//     console.log("Open Coming Soon clicked");
//     // Add your actual functionality here
// }

// // Add the other missing functions too
// function openYoutubePlayer() {
//     console.log("YouTube Player clicked");
// }

// function openSystemMonitor() {
//     console.log("System Monitor clicked");
// }

// function openAICompanion() {
//     console.log("AI Companion clicked");
// }

// function openFileManager() {
//     console.log("File Manager clicked");
// }

// function openSettings() {
//     console.log("Settings clicked");
// }

// function openHelp() {
//     console.log("Help clicked");
// }

// function clearAllData() {
//     console.log("Clear All Data clicked");
// }



// // Function to parse the dropped file's content
// function parseCode(code) {
//     const lines = code.split('\n');
//     const nodes = [];

//     lines.forEach((line, index) => {
//         const trimmedLine = line.trim();

//         // Skip empty lines and comments
//         if (trimmedLine.length === 0 || trimmedLine.startsWith('//') || trimmedLine.startsWith('/*')) {
//             return;
//         }

//         // Look for functions
//         if (trimmedLine.includes('function ')) {
//             const funcName = trimmedLine.match(/function\s+(\w+)\s*\(/);
//             if (funcName) {
//                 nodes.push({ type: 'function', name: funcName[1], line: index + 1 });
//             }
//         }
//         // Look for variables
//         else if (trimmedLine.includes('const ') || trimmedLine.includes('let ') || trimmedLine.includes('var ')) {
//             const varName = trimmedLine.match(/(?:const|let|var)\s+(\w+)/);
//             if (varName) {
//                 nodes.push({ type: 'variable', name: varName[1], line: index + 1 });
//             }
//         }
//         // Look for IPC handlers
//         else if (trimmedLine.includes('ipcMain.handle')) {
//             const ipcName = trimmedLine.match(/ipcMain\.handle\(['"](\w+)['"]/);
//             if (ipcName) {
//                 nodes.push({ type: 'ipcHandler', name: ipcName[1], line: index + 1 });
//             }
//         }
//         // Look for if/else statements
//         else if (trimmedLine.includes('if (') || trimmedLine.includes('else ')) {
//             nodes.push({ type: 'condition', name: 'Conditional', line: index + 1 });
//         }
//         // Look for try/catch blocks
//         else if (trimmedLine.includes('try {') || trimmedLine.includes('catch (')) {
//             nodes.push({ type: 'errorHandling', name: 'Error Handling', line: index + 1 });
//         }
//     });

//     return nodes;
// }

// // Function to render the nodes on the canvas
// function renderNodes(nodeData) {
//     const canvasContainer = document.getElementById('canvas-container');
//     // Clear all existing nodes
//     document.querySelectorAll('.node').forEach(node => node.remove());

//     let yPosition = 50;
//     nodeData.forEach(data => {
//         const node = document.createElement('div');
//         node.className = 'node';
//         node.draggable = true;
//         node.style.top = `${yPosition}px`;
//         node.style.left = '50px';
//         node.style.backgroundColor = getNodeColor(data.type);
//         node.innerHTML = `<strong>${data.name}</strong><br><small>${data.type} (Line ${data.line})</small>`;
//         canvasContainer.appendChild(node);
//         yPosition += 100;
//     });
// }

// // Helper function to assign colors
// function getNodeColor(type) {
//     switch(type) {
//         case 'function': return '#4CAF50';
//         case 'variable': return '#2196F3';
//         case 'ipcHandler': return '#FFC107';
//         case 'condition': return '#F44336';
//         case 'errorHandling': return '#9C27B0';
//         default: return '#607D8B';
//     }
// }

// // ================= DRAG AND DROP SETUP =================
// function setupCodeUpload() {
//     const canvasContainer = document.getElementById('canvas-container');

//     canvasContainer.addEventListener('dragover', (e) => {
//         e.preventDefault();
//         e.stopPropagation();
//         canvasContainer.style.border = '2px dashed #4CAF50';
//         canvasContainer.style.opacity = '0.8';
//     });

//     canvasContainer.addEventListener('dragleave', (e) => {
//         e.preventDefault();
//         e.stopPropagation();
//         canvasContainer.style.border = '';
//         canvasContainer.style.opacity = '1';
//     });

//     canvasContainer.addEventListener('drop', (e) => {
//         e.preventDefault();
//         e.stopPropagation();
//         canvasContainer.style.border = '';
//         canvasContainer.style.opacity = '1';

//         const file = e.dataTransfer.files[0];
//         if (file && file.name.endsWith('.js')) {
//             const reader = new FileReader();
//             reader.onload = (event) => {
//                 const codeContent = event.target.result;
//                 const parsedNodes = parseCode(codeContent);
//                 renderNodes(parsedNodes);
//             };
//             reader.readAsText(file);
//         } else {
//             alert('Please drop a JavaScript (.js) file.');
//         }
//     });
// }