// ================= D3.JS LOADING CHECK =================
if (typeof d3 === 'undefined') {
  console.error('❌ D3.js is not loaded! Make sure the D3 script tag comes before this file.');
  
  // Show error message to user
  document.addEventListener('DOMContentLoaded', () => {
    const errorDiv = document.createElement('div');
    errorDiv.innerHTML = `
      <div style="
        position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
        background: #f44336; color: white; padding: 20px; border-radius: 8px;
        font-family: Arial, sans-serif; text-align: center; z-index: 10000;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
      ">
        <h3>⚠️ D3.js Loading Error</h3>
        <p>D3.js library failed to load. Please check your internet connection.</p>
        <button onclick="location.reload()" style="
          background: white; color: #f44336; border: none; padding: 10px 20px;
          border-radius: 4px; cursor: pointer; margin-top: 10px;
        ">Reload Page</button>
      </div>
    `;
    document.body.appendChild(errorDiv);
  });
  
  // Stop execution
  throw new Error('D3.js is required but not loaded');
}

console.log('✅ D3.js loaded successfully, version:', d3.version);

// ================= GLOBAL STATE =================
let nodes = [];
let links = [];
let showConnections = true;
let selectedNode = null;
let menuOpen = false;
let simulation = null;
let variableTracking = false;
let functionTracking = false;
let searchResults = [];
let canvasBounds = { width: 0, height: 0 };

// ================= CANVAS BOUNDARY MANAGEMENT =================
function updateCanvasBounds() {
  const container = document.getElementById('canvas-container');
  canvasBounds.width = container.offsetWidth - 120; // padding for nodes
  canvasBounds.height = container.offsetHeight - 60;
}

function keepNodeInBounds(node) {
  const nodeWidth = 120;
  const nodeHeight = 60;
  
  if (node.x < nodeWidth/2) node.x = nodeWidth/2;
  if (node.x > canvasBounds.width - nodeWidth/2) node.x = canvasBounds.width - nodeWidth/2;
  if (node.y < nodeHeight/2) node.y = nodeHeight/2;
  if (node.y > canvasBounds.height - nodeHeight/2) node.y = canvasBounds.height - nodeHeight/2;
}

function fitToCanvas() {
  if (nodes.length === 0) return;
  
  updateCanvasBounds();
  
  // Find current bounds of all nodes
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  
  nodes.forEach(node => {
    minX = Math.min(minX, node.x);
    maxX = Math.max(maxX, node.x);
    minY = Math.min(minY, node.y);
    maxY = Math.max(maxY, node.y);
  });
  
  const currentWidth = maxX - minX;
  const currentHeight = maxY - minY;
  
  // Calculate scale to fit with padding
  const scaleX = (canvasBounds.width - 100) / currentWidth;
  const scaleY = (canvasBounds.height - 100) / currentHeight;
  const scale = Math.min(scaleX, scaleY, 1); // Don't scale up
  
  // Calculate center offset
  const centerX = canvasBounds.width / 2;
  const centerY = canvasBounds.height / 2;
  const currentCenterX = (minX + maxX) / 2;
  const currentCenterY = (minY + maxY) / 2;
  
  // Apply transformation
  nodes.forEach(node => {
    node.x = centerX + (node.x - currentCenterX) * scale;
    node.y = centerY + (node.y - currentCenterY) * scale;
    keepNodeInBounds(node);
  });
  
  updateNodePositions();
  showMessage('Nodes fitted to canvas!');
}

// ================= UTILITY FUNCTIONS =================
function showMessage(text, isError = false) {
  const messageEl = document.getElementById('upload-message');
  messageEl.textContent = text;
  messageEl.className = 'upload-message show' + (isError ? ' error' : '');
  setTimeout(() => {
    messageEl.className = 'upload-message';
  }, 3000);
}

// ================= DEMO DATA =================
function loadDemoNodes() {
  nodes = [];
  links = [];

  const demoNodes = [
    // JavaScript functions
    { id: 'func_main_1', type: 'function', name: 'main', line: 1, code: 'function main() { initialize(); }', file: 'app.js', language: 'javascript' },
    { id: 'func_init_5', type: 'function', name: 'initialize', line: 5, code: 'function initialize() { render(); }', file: 'app.js', language: 'javascript' },
    { id: 'func_render_12', type: 'function', name: 'render', line: 12, code: 'function render() { handleEvents(); }', file: 'app.js', language: 'javascript' },
    { id: 'func_handleClick_18', type: 'function', name: 'handleClick', line: 18, code: 'const handleClick = (e) => { saveData(); }', file: 'app.js', language: 'javascript' },
    
    // Python functions
    { id: 'func_process_data_1', type: 'function', name: 'process_data', line: 1, code: 'def process_data(data): return clean_data(data)', file: 'utils.py', language: 'python' },
    { id: 'func_clean_data_8', type: 'function', name: 'clean_data', line: 8, code: 'def clean_data(raw_data): return filtered_data', file: 'utils.py', language: 'python' },
    
    // Variables
    { id: 'var_config_3', type: 'variable', name: 'config', line: 3, code: 'const config = { theme: "dark" }', file: 'app.js', language: 'javascript' },
    { id: 'var_data_7', type: 'variable', name: 'userData', line: 7, code: 'let userData = null', file: 'app.js', language: 'javascript' },
    { id: 'var_database_url_2', type: 'variable', name: 'DATABASE_URL', line: 2, code: 'DATABASE_URL = "sqlite:///app.db"', file: 'config.py', language: 'python' },
    
    // Classes
    { id: 'class_Database_15', type: 'class', name: 'Database', line: 15, code: 'class Database:\n    def __init__(self):\n        pass', file: 'models.py', language: 'python' },
    
    // Methods
    { id: 'method_save_40', type: 'method', name: 'save', line: 40, code: 'save() { this.data.persist(); }', file: 'data.js', language: 'javascript' },
    { id: 'method_connect_20', type: 'method', name: 'connect', line: 20, code: 'def connect(self): self.connection = sqlite3.connect()', file: 'models.py', language: 'python' },
    
    // IPC Handlers
    { id: 'ipc_save-file_45', type: 'ipcHandler', name: 'save-file', line: 45, code: 'ipcMain.handle("save-file", async (event, data) => {})', file: 'main.js', language: 'javascript' },
    { id: 'ipc_load-data_50', type: 'ipcHandler', name: 'load-data', line: 50, code: 'ipcMain.handle("load-data", async () => {})', file: 'main.js', language: 'javascript' },
    
    // Imports
    { id: 'import_express_1', type: 'import', name: 'express', line: 1, code: 'import express from "express"', file: 'server.js', language: 'javascript' },
    { id: 'import_pandas_1', type: 'import', name: 'pandas', line: 1, code: 'import pandas as pd', file: 'analysis.py', language: 'python' },
    { id: 'import_numpy_2', type: 'import', name: 'numpy', line: 2, code: 'import numpy as np', file: 'analysis.py', language: 'python' },
    
    // Conditions
    { id: 'cond_auth_15', type: 'condition', name: 'Conditional', line: 15, code: 'if (user.isAuthenticated) { return true; }', file: 'auth.js', language: 'javascript' },
    { id: 'cond_validation_22', type: 'condition', name: 'Conditional', line: 22, code: 'if data is not None: process(data)', file: 'validator.py', language: 'python' },
    
    // Loops
    { id: 'loop_foreach_30', type: 'loop', name: 'For Loop', line: 30, code: 'for (let item of items) { process(item); }', file: 'processor.js', language: 'javascript' },
    { id: 'loop_while_12', type: 'loop', name: 'While Loop', line: 12, code: 'while connection.is_alive(): check_status()', file: 'monitor.py', language: 'python' }
  ];

  const demoLinks = [
    // Function calls
    { source: 'func_main_1', target: 'func_init_5', type: 'function_call' },
    { source: 'func_init_5', target: 'func_render_12', type: 'function_call' },
    { source: 'func_render_12', target: 'func_handleClick_18', type: 'function_call' },
    { source: 'func_process_data_1', target: 'func_clean_data_8', type: 'function_call' },
    
    // Variable usage
    { source: 'func_main_1', target: 'var_config_3', type: 'uses_variable' },
    { source: 'func_init_5', target: 'var_data_7', type: 'uses_variable' },
    { source: 'class_Database_15', target: 'var_database_url_2', type: 'uses_variable' },
    
    // Class instantiation
    { source: 'func_render_12', target: 'class_Component_25', type: 'instantiates' },
    { source: 'func_init_5', target: 'class_DataManager_35', type: 'instantiates' },
    
    // Method calls
    { source: 'class_DataManager_35', target: 'method_save_40', type: 'has_method' },
    { source: 'class_Database_15', target: 'method_connect_20', type: 'has_method' },
    
    // IPC calls
    { source: 'func_handleClick_18', target: 'ipc_save-file_45', type: 'calls_ipc' },
    { source: 'class_DataManager_35', target: 'ipc_load-data_50', type: 'calls_ipc' }
  ];

  nodes = demoNodes;
  links = demoLinks;
  renderEnhancedNodes();
  closeMenu();
  showMessage(`Demo loaded: ${demoNodes.length} nodes with JavaScript & Python support!`);
}

// ================= PARSING FUNCTIONS =================
function parseCodeAdvanced(code, filename = 'unknown') {
  console.log(`Parsing file: ${filename}`);
  const language = detectLanguage(filename);
  
  if (language === 'python') {
    return parsePythonCode(code, filename);
  } else {
    return parseJavaScriptCode(code, filename);
  }
}

function detectLanguage(filename) {
  if (filename.endsWith('.py')) return 'python';
  if (filename.endsWith('.js') || filename.endsWith('.ts')) return 'javascript';
  return 'javascript'; // default
}

function parseJavaScriptCode(code, filename) {
  const lines = code.split('\n');
  const nodesList = [];
  const linksList = [];
  const functionNames = new Set();
  const variableNames = new Set();

  lines.forEach((line, index) => {
    const trimmedLine = line.trim();
    const lineNum = index + 1;

    if (trimmedLine.length === 0 || trimmedLine.startsWith('//') || trimmedLine.startsWith('/*')) {
      return;
    }

    // Function detection (improved)
    const funcMatch = trimmedLine.match(/(?:function\s+(\w+)|(\w+)\s*[:=]\s*(?:function|\(.*\)\s*=>)|async\s+function\s+(\w+)|(\w+)\s*\([^)]*\)\s*{)/);
    if (funcMatch) {
      const funcName = funcMatch[1] || funcMatch[2] || funcMatch[3] || funcMatch[4];
      if (funcName && !['if', 'for', 'while', 'switch', 'catch'].includes(funcName)) {
        nodesList.push({ 
          id: `func_${funcName}_${lineNum}`, 
          type: 'function', 
          name: funcName, 
          line: lineNum, 
          code: truncateCode(trimmedLine), 
          file: filename,
          language: 'javascript'
        });
        functionNames.add(funcName);
      }
    }

    // Method detection
    const methodMatch = trimmedLine.match(/(\w+)\s*\([^)]*\)\s*{/);
    if (methodMatch && !funcMatch && !trimmedLine.includes('function') && !trimmedLine.includes('if') && !trimmedLine.includes('for')) {
      const methodName = methodMatch[1];
      nodesList.push({ 
        id: `method_${methodName}_${lineNum}`, 
        type: 'method', 
        name: methodName, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'javascript'
      });
    }

    // Variable detection
    const varMatch = trimmedLine.match(/(?:const|let|var)\s+(\w+)/);
    if (varMatch) {
      const varName = varMatch[1];
      nodesList.push({ 
        id: `var_${varName}_${lineNum}`, 
        type: 'variable', 
        name: varName, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'javascript'
      });
      variableNames.add(varName);
    }

    // Class detection
    const classMatch = trimmedLine.match(/class\s+(\w+)/);
    if (classMatch) {
      const className = classMatch[1];
      nodesList.push({ 
        id: `class_${className}_${lineNum}`, 
        type: 'class', 
        name: className, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'javascript'
      });
    }

    // Loop detection
    if (trimmedLine.match(/^(for|while|do)\s*[\(\{]/) || trimmedLine.includes('.forEach(')) {
      let loopType = 'For Loop';
      if (trimmedLine.includes('while')) loopType = 'While Loop';
      if (trimmedLine.includes('forEach')) loopType = 'ForEach Loop';
      
      nodesList.push({ 
        id: `loop_${lineNum}`, 
        type: 'loop', 
        name: loopType, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'javascript'
      });
    }

    // IPC handler detection
    const ipcMatch = trimmedLine.match(/ipcMain\.handle\(['"]([^'"]+)['"]/);
    if (ipcMatch) {
      const ipcName = ipcMatch[1];
      nodesList.push({ 
        id: `ipc_${ipcName.replace(/[^a-zA-Z0-9]/g, '_')}_${lineNum}`, 
        type: 'ipcHandler', 
        name: ipcName, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'javascript'
      });
    }

    // Import/Export detection
    const importMatch = trimmedLine.match(/(?:import|require|from)\s+['"]([^'"]+)['"]/);
    if (importMatch) {
      const moduleName = importMatch[1].split('/').pop().replace(/\.(js|ts)$/, '');
      nodesList.push({ 
        id: `import_${moduleName}_${lineNum}`, 
        type: 'import', 
        name: moduleName, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'javascript'
      });
    }

    // Condition detection
    if (trimmedLine.match(/^(if|else|switch)\s*[\(\{]|else\s+if/)) {
      nodesList.push({ 
        id: `cond_${lineNum}`, 
        type: 'condition', 
        name: 'Conditional', 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'javascript'
      });
    }
  });

  // Create function call links
  createFunctionCallLinks(lines, nodesList, linksList, functionNames);

  console.log(`JavaScript: Found ${nodesList.length} nodes in ${filename}`);
  return { nodes: nodesList, links: linksList };
}

function parsePythonCode(code, filename) {
  const lines = code.split('\n');
  const nodesList = [];
  const linksList = [];
  const functionNames = new Set();
  const variableNames = new Set();

  lines.forEach((line, index) => {
    const trimmedLine = line.trim();
    const lineNum = index + 1;

    if (trimmedLine.length === 0 || trimmedLine.startsWith('#') || trimmedLine.startswith('"""')) {
      return;
    }

    // Function detection
    const funcMatch = trimmedLine.match(/def\s+(\w+)\s*\(/);
    if (funcMatch) {
      const funcName = funcMatch[1];
      if (!['if', 'for', 'while', 'try', 'except'].includes(funcName)) {
        nodesList.push({ 
          id: `func_${funcName}_${lineNum}`, 
          type: 'function', 
          name: funcName, 
          line: lineNum, 
          code: truncateCode(trimmedLine), 
          file: filename,
          language: 'python'
        });
        functionNames.add(funcName);
      }
    }

    // Method detection (inside class)
    const methodMatch = trimmedLine.match(/^\s+def\s+(\w+)\s*\(/);
    if (methodMatch) {
      const methodName = methodMatch[1];
      if (methodName !== '__init__') {
        nodesList.push({ 
          id: `method_${methodName}_${lineNum}`, 
          type: 'method', 
          name: methodName, 
          line: lineNum, 
          code: truncateCode(trimmedLine), 
          file: filename,
          language: 'python'
        });
      }
    }

    // Variable detection
    const varMatch = trimmedLine.match(/^(\w+)\s*=/);
    if (varMatch && !trimmedLine.includes('def ') && !trimmedLine.includes('class ')) {
      const varName = varMatch[1];
      nodesList.push({ 
        id: `var_${varName}_${lineNum}`, 
        type: 'variable', 
        name: varName, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'python'
      });
      variableNames.add(varName);
    }

    // Class detection
    const classMatch = trimmedLine.match(/class\s+(\w+)/);
    if (classMatch) {
      const className = classMatch[1];
      nodesList.push({ 
        id: `class_${className}_${lineNum}`, 
        type: 'class', 
        name: className, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'python'
      });
    }

    // Loop detection
    if (trimmedLine.match(/^(for|while)\s+/)) {
      let loopType = 'For Loop';
      if (trimmedLine.includes('while')) loopType = 'While Loop';
      
      nodesList.push({ 
        id: `loop_${lineNum}`, 
        type: 'loop', 
        name: loopType, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'python'
      });
    }

    // Import detection
    const importMatch = trimmedLine.match(/(?:import|from)\s+(\w+)/);
    if (importMatch) {
      const moduleName = importMatch[1];
      nodesList.push({ 
        id: `import_${moduleName}_${lineNum}`, 
        type: 'import', 
        name: moduleName, 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'python'
      });
    }

    // Condition detection
    if (trimmedLine.match(/^(if|elif|else)\s/)) {
      nodesList.push({ 
        id: `cond_${lineNum}`, 
        type: 'condition', 
        name: 'Conditional', 
        line: lineNum, 
        code: truncateCode(trimmedLine), 
        file: filename,
        language: 'python'
      });
    }
  });

  // Create function call links for Python
  createPythonFunctionCallLinks(lines, nodesList, linksList, functionNames);

  console.log(`Python: Found ${nodesList.length} nodes in ${filename}`);
  return { nodes: nodesList, links: linksList };
}

function createFunctionCallLinks(lines, nodesList, linksList, functionNames) {
  lines.forEach((line, index) => {
    const trimmedLine = line.trim();
    functionNames.forEach(funcName => {
      if (trimmedLine.includes(`${funcName}(`) && !trimmedLine.includes(`function ${funcName}`) && !trimmedLine.includes(`def ${funcName}`)) {
        const caller = nodesList.find(n => n.line <= index + 1 && (n.type === 'function' || n.type === 'method'));
        const called = nodesList.find(n => n.name === funcName && (n.type === 'function' || n.type === 'method'));
        if (caller && called && caller.id !== called.id) {
          linksList.push({ source: caller.id, target: called.id, type: 'function_call' });
        }
      }
    });
  });
}

function createPythonFunctionCallLinks(lines, nodesList, linksList, functionNames) {
  lines.forEach((line, index) => {
    const trimmedLine = line.trim();
    functionNames.forEach(funcName => {
      if (trimmedLine.includes(`${funcName}(`) && !trimmedLine.includes(`def ${funcName}`)) {
        const caller = nodesList.find(n => n.line <= index + 1 && (n.type === 'function' || n.type === 'method'));
        const called = nodesList.find(n => n.name === funcName && (n.type === 'function' || n.type === 'method'));
        if (caller && called && caller.id !== called.id) {
          linksList.push({ source: caller.id, target: called.id, type: 'function_call' });
        }
      }
    });
  });
}

function truncateCode(code) {
  return code.length > 100 ? code.substring(0, 100) + '...' : code;
}

function getNodeColor(type) {
  const colors = {
    function: '#4CAF50',
    variable: '#2196F3',
    ipcHandler: '#FFC107',
    condition: '#F44336',
    class: '#9C27B0',
    import: '#FF5722',
    export: '#FF5722',
    method: '#00BCD4',
    loop: '#795548'
  };
  return colors[type] || '#607D8B';
}

// ================= SEARCH AND TRACKING FUNCTIONS =================
function searchAndHighlight() {
  const searchTerm = document.getElementById('search-input').value.toLowerCase().trim();
  if (!searchTerm) {
    showMessage('Please enter a search term', true);
    return;
  }

  clearSearch();
  searchResults = [];

  nodes.forEach(node => {
    if (node.name.toLowerCase().includes(searchTerm) || 
        node.code.toLowerCase().includes(searchTerm) ||
        node.file.toLowerCase().includes(searchTerm)) {
      searchResults.push(node.id);
    }
  });

  if (searchResults.length === 0) {
    showMessage(`No results found for "${searchTerm}"`, true);
    return;
  }

  // Apply search styling
  document.querySelectorAll('.node').forEach(nodeEl => {
    const nodeData = nodeEl.__data__;
    if (nodeData && searchResults.includes(nodeData.id)) {
      nodeEl.classList.add('search-result');
    }
  });

  showMessage(`Found ${searchResults.length} results for "${searchTerm}"`);
}

function clearSearch() {
  searchResults = [];
  document.querySelectorAll('.node').forEach(nodeEl => {
    nodeEl.classList.remove('search-result');
  });
}

function toggleVariableTracking() {
  variableTracking = document.getElementById('follow-vars').checked;
  updateTracking();
}

function toggleFunctionTracking() {
  functionTracking = document.getElementById('follow-funcs').checked;
  updateTracking();
}

function updateTracking() {
  // Clear existing tracking styles
  document.querySelectorAll('.node').forEach(nodeEl => {
    nodeEl.classList.remove('variable-tracked', 'function-tracked');
  });

  document.querySelectorAll('.connection-line').forEach(lineEl => {
    lineEl.classList.remove('variable-connection', 'function-connection');
  });

  if (variableTracking) {
    // Highlight variables and their connections
    nodes.filter(n => n.type === 'variable').forEach(varNode => {
      const nodeEl = document.querySelector(`.node[data-id="${varNode.id}"]`);
      if (nodeEl) nodeEl.classList.add('variable-tracked');
    });

    // Highlight variable usage connections
    links.filter(l => l.type === 'uses_variable').forEach(link => {
      const linkEl = document.querySelector(`[data-source="${link.source}"][data-target="${link.target}"]`);
      if (linkEl) linkEl.classList.add('variable-connection');
    });
  }

  if (functionTracking) {
    // Highlight functions and their connections
    nodes.filter(n => n.type === 'function' || n.type === 'method').forEach(funcNode => {
      const nodeEl = document.querySelector(`.node[data-id="${funcNode.id}"]`);
      if (nodeEl) nodeEl.classList.add('function-tracked');
    });

    // Highlight function call connections
    links.filter(l => l.type === 'function_call').forEach(link => {
      const linkEl = document.querySelector(`[data-source="${link.source}"][data-target="${link.target}"]`);
      if (linkEl) linkEl.classList.add('function-connection');
    });
  }

  const message = [];
  if (variableTracking) message.push('Variable tracking ON');
  if (functionTracking) message.push('Function tracking ON');
  if (message.length === 0) message.push('All tracking OFF');
  
  showMessage(message.join(', '));
}

// ================= RENDERING FUNCTIONS =================
function renderEnhancedNodes() {
  // Check if DOM elements exist
  const containerElement = document.getElementById('canvas-container');
  const svgElement = document.getElementById('svg-canvas');
  
  if (!containerElement) {
    console.error('❌ #canvas-container element not found in DOM');
    showMessage('Error: Canvas container not found', true);
    return;
  }
  
  if (!svgElement) {
    console.error('❌ #svg-canvas element not found in DOM');
    showMessage('Error: SVG canvas not found', true);
    return;
  }
  
  updateCanvasBounds();
  
  const container = d3.select('#canvas-container');
  const svg = d3.select('#svg-canvas');
  
  // Verify D3 selections worked
  if (container.empty()) {
    console.error('❌ D3 could not select #canvas-container');
    return;
  }
  
  if (svg.empty()) {
    console.error('❌ D3 could not select #svg-canvas');
    return;
  }
  
  container.selectAll('.node').remove();
  svg.selectAll('*').remove();
  
  if (nodes.length === 0) {
    const dropZone = document.getElementById('main-drop-zone');
    if (dropZone) {
      dropZone.style.display = 'block';
    }
    return;
  }
  
  const dropZone = document.getElementById('main-drop-zone');
  if (dropZone) {
    dropZone.style.display = 'none';
  }
  
  // Create simulation with boundary constraints
  simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.id).distance(120))
    .force('charge', d3.forceManyBody().strength(-400))
    .force('center', d3.forceCenter(canvasBounds.width / 2, canvasBounds.height / 2))
    .force('collision', d3.forceCollide().radius(70))
    .force('boundary', () => {
      nodes.forEach(keepNodeInBounds);
    });
  
  // Create connection lines
  const link = svg.selectAll('.connection-line')
    .data(links)
    .enter()
    .append('line')
    .attr('class', 'connection-line')
    .attr('data-source', d => d.source.id || d.source)
    .attr('data-target', d => d.target.id || d.target)
    .style('display', showConnections ? 'block' : 'none');
  
  // Create nodes
  const nodeElements = container.selectAll('.node')
    .data(nodes)
    .enter()
    .append('div')
    .attr('class', 'node')
    .attr('data-id', d => d.id)
    .style('background-color', d => getNodeColor(d.type))
    .html(d => `
      <strong>${d.name}</strong><br>
      <small>${d.type} (${d.language}) - Line ${d.line}</small>
    `)
    .call(d3.drag()
      .on('start', dragStarted)
      .on('drag', dragged)
      .on('end', dragEnded))
    .on('click', function(event, d) { selectNode(d, this); })
    .on('mouseenter', function(event, d) { highlightConnections(d); })
    .on('mouseleave', function(event, d) { clearHighlights(); });
  
  // Animation loop
  simulation.on('tick', () => {
    // Keep nodes in bounds during simulation
    nodes.forEach(keepNodeInBounds);
    
    link
      .attr('x1', d => d.source.x)
      .attr('y1', d => d.source.y)
      .attr('x2', d => d.target.x)
      .attr('y2', d => d.target.y);
      
    nodeElements
      .style('left', d => `${d.x - 60}px`)
      .style('top', d => `${d.y - 30}px`);
  });
  
  // Update tracking if enabled
  updateTracking();
  
  function dragStarted(event, d) {
    if (!event.active) simulation.alphaTarget(0.3).restart();
    d.fx = d.x; 
    d.fy = d.y;
  }
  
  function dragged(event, d) { 
    d.fx = event.x; 
    d.fy = event.y;
    keepNodeInBounds(d);
  }
  
  function dragEnded(event, d) {
    if (!event.active) simulation.alphaTarget(0);
    d.fx = null; 
    d.fy = null;
  }
}

function selectNode(nodeData, element) {
  // Clear previous selections
  document.querySelectorAll('.node').forEach(n => n.classList.remove('selected'));
  element.classList.add('selected');
  selectedNode = nodeData;
  
  // Show detailed info
  const infoPanel = document.getElementById('sidebar-info-panel');
  const nodeDetails = document.getElementById('sidebar-node-details');
  const connectedNodes = document.getElementById('connected-nodes');
  
  // Find connected nodes
  const connections = links.filter(l => 
    (l.source.id || l.source) === nodeData.id || 
    (l.target.id || l.target) === nodeData.id
  );
  
  const connectedNodeIds = new Set();
  connections.forEach(conn => {
    const sourceId = conn.source.id || conn.source;
    const targetId = conn.target.id || conn.target;
    if (sourceId !== nodeData.id) connectedNodeIds.add(sourceId);
    if (targetId !== nodeData.id) connectedNodeIds.add(targetId);
  });
  
  nodeDetails.innerHTML = `
    <p><strong>Name:</strong> ${nodeData.name}</p>
    <p><strong>Type:</strong> ${nodeData.type}</p>
    <p><strong>Language:</strong> ${nodeData.language}</p>
    <p><strong>File:</strong> ${nodeData.file}</p>
    <p><strong>Line:</strong> ${nodeData.line}</p>
    <p><strong>Connections:</strong> ${connectedNodeIds.size}</p>
    <p><strong>Code:</strong></p>
    <pre><code>${nodeData.code}</code></pre>
  `;
  
  // Show connected nodes
  if (connectedNodeIds.size > 0) {
    const connectedNodesHtml = Array.from(connectedNodeIds)
      .map(id => {
        const connectedNode = nodes.find(n => n.id === id);
        return connectedNode ? `<span class="connected-node" onclick="jumpToNode('${id}')">${connectedNode.name}</span>` : '';
      })
      .filter(html => html)
      .join(' ');
    
    connectedNodes.innerHTML = `
      <h5>Connected Nodes:</h5>
      ${connectedNodesHtml}
    `;
  } else {
    connectedNodes.innerHTML = '<h5>No connections found</h5>';
  }
  
  infoPanel.style.display = 'block';
}

function jumpToNode(nodeId) {
  const node = nodes.find(n => n.id === nodeId);
  const nodeEl = document.querySelector(`.node[data-id="${nodeId}"]`);
  
  if (node && nodeEl) {
    selectNode(node, nodeEl);
    // Scroll node into view
    nodeEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
  }
}

function highlightConnections(nodeData) {
  const connectedIds = new Set();
  links.forEach(link => {
    const sourceId = link.source.id || link.source;
    const targetId = link.target.id || link.target;
    if (sourceId === nodeData.id) connectedIds.add(targetId);
    if (targetId === nodeData.id) connectedIds.add(sourceId);
  });
  
  document.querySelectorAll('.node').forEach(node => {
    const data = node.__data__;
    if (data && connectedIds.has(data.id)) { 
      node.classList.add('highlighted'); 
    }
  });
}

function clearHighlights() {
  document.querySelectorAll('.node').forEach(node => { 
    node.classList.remove('highlighted'); 
  });
}

// ================= LAYOUT FUNCTIONS =================
function layoutNodes(type) {
  if (nodes.length === 0) return;
  
  updateCanvasBounds();
  const width = canvasBounds.width;
  const height = canvasBounds.height;
  
  switch (type) {
    case 'force':
      if (simulation) { 
        simulation.alpha(1).restart(); 
      }
      return;
      
    case 'hierarchical':
      const typeGroups = {};
      nodes.forEach(node => {
        if (!typeGroups[node.type]) typeGroups[node.type] = [];
        typeGroups[node.type].push(node);
      });
      
      let yOffset = 100;
      Object.values(typeGroups).forEach(group => {
        group.forEach((node, i) => {
          node.x = (width / (group.length + 1)) * (i + 1);
          node.y = yOffset;
        });
        yOffset += 120;
      });
      break;
      
    case 'circular':
      const radius = Math.min(width, height) / 3;
      const angleStep = (2 * Math.PI) / nodes.length;
      nodes.forEach((node, i) => {
        node.x = width / 2 + radius * Math.cos(i * angleStep);
        node.y = height / 2 + radius * Math.sin(i * angleStep);
      });
      break;
      
    case 'grid':
      const cols = Math.ceil(Math.sqrt(nodes.length));
      const rows = Math.ceil(nodes.length / cols);
      const cellWidth = width / cols;
      const cellHeight = height / rows;
      
      nodes.forEach((node, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        node.x = (col + 0.5) * cellWidth;
        node.y = (row + 0.5) * cellHeight;
      });
      break;
  }
  
  // Apply boundary constraints
  nodes.forEach(keepNodeInBounds);
  
  if (simulation) { 
    simulation.stop(); 
  }
  updateNodePositions();
  showMessage(`Applied ${type} layout`);
}

function updateNodePositions() {
  const container = d3.select('#canvas-container');
  const svg = d3.select('#svg-canvas');
  
  container.selectAll('.node')
    .style('left', d => `${d.x - 60}px`)
    .style('top', d => `${d.y - 30}px`);
    
  svg.selectAll('.connection-line')
    .attr('x1', d => d.source.x)
    .attr('y1', d => d.source.y)
    .attr('x2', d => d.target.x)
    .attr('y2', d => d.target.y);
}

function toggleConnections() {
  showConnections = !showConnections;
  const svg = d3.select('#svg-canvas');
  svg.selectAll('.connection-line')
    .style('display', showConnections ? 'block' : 'none');
  
  showMessage(`Connections ${showConnections ? 'enabled' : 'disabled'}`);
}

function resetView() {
  document.getElementById('sidebar-info-panel').style.display = 'none';
  clearHighlights();
  clearSearch();
  document.querySelectorAll('.node').forEach(n => {
    n.classList.remove('selected', 'variable-tracked', 'function-tracked');
  });
  
  // Reset tracking checkboxes
  document.getElementById('follow-vars').checked = false;
  document.getElementById('follow-funcs').checked = false;
  variableTracking = false;
  functionTracking = false;
  
  if (simulation) { 
    simulation.alpha(1).restart(); 
  }
  
  showMessage('View reset');
}

function exportMap() {
  const mapData = { 
    nodes: nodes, 
    links: links, 
    timestamp: new Date().toISOString(),
    version: '2.0',
    languages: [...new Set(nodes.map(n => n.language))]
  };
  
  const blob = new Blob([JSON.stringify(mapData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `code-map-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  showMessage('Map exported successfully!');
}

function clearAllData() {
  nodes = [];
  links = [];
  searchResults = [];
  selectedNode = null;
  
  renderEnhancedNodes();
  document.getElementById('sidebar-info-panel').style.display = 'none';
  document.getElementById('search-input').value = '';
  
  // Reset tracking
  document.getElementById('follow-vars').checked = false;
  document.getElementById('follow-funcs').checked = false;
  variableTracking = false;
  functionTracking = false;
  
  showMessage('All data cleared!');
}

// ================= FILTERING FUNCTIONS =================
function filterByType(type) {
  const allNodes = document.querySelectorAll('.node');
  let isCurrentlyFiltered = false;
  
  // Check if nodes are currently filtered
  allNodes.forEach(node => {
    if (node.style.opacity === '0.2') { 
      isCurrentlyFiltered = true; 
    }
  });
  
  if (isCurrentlyFiltered) {
    // Reset all nodes to full opacity
    allNodes.forEach(node => { 
      node.style.opacity = '1'; 
      node.style.transform = 'scale(1)';
    });
    
    document.querySelectorAll('.connection-line').forEach(link => { 
      link.style.opacity = showConnections ? '0.7' : '0'; 
    });
    
    showMessage('Filter cleared');
  } else {
    // Filter nodes by type
    let visibleCount = 0;
    
    allNodes.forEach(node => {
      const nodeData = node.__data__;
      if (nodeData && nodeData.type.toLowerCase() === type.toLowerCase()) { 
        node.style.opacity = '1';
        node.style.transform = 'scale(1.05)';
        visibleCount++;
      } else { 
        node.style.opacity = '0.2';
        node.style.transform = 'scale(0.9)';
      }
    });
    
    // Filter connections
    document.querySelectorAll('.connection-line').forEach(link => {
      const linkData = link.__data__;
      if (linkData) {
        const sourceNode = nodes.find(n => n.id === (linkData.source.id || linkData.source));
        const targetNode = nodes.find(n => n.id === (linkData.target.id || linkData.target));
        
        if (sourceNode && targetNode && 
            (sourceNode.type.toLowerCase() === type.toLowerCase() || 
             targetNode.type.toLowerCase() === type.toLowerCase())) {
          link.style.opacity = '1';
        } else {
          link.style.opacity = '0';
        }
      }
    });
    
    showMessage(`Showing ${visibleCount} ${type} nodes`);
  }
}

// ================= SIDE MENU LOGIC =================
function toggleSideMenu() {
  const sideMenu = document.getElementById('sideMenu');
  const menuToggle = document.getElementById('menuToggle');
  
  if (!menuOpen) {
    sideMenu.style.right = '0';
    menuToggle.innerHTML = '✖️';
    menuOpen = true;
  } else {
    sideMenu.style.right = '-420px';
    menuToggle.innerHTML = '⚙️';
    menuOpen = false;
  }
}

function closeMenu() {
  const sideMenu = document.getElementById('sideMenu');
  const menuToggle = document.getElementById('menuToggle');
  
  if (sideMenu && menuToggle) {
    sideMenu.style.right = '-420px';
    menuToggle.innerHTML = '⚙️';
    menuOpen = false;
  }
}

// ================= FILE HANDLING =================
function handleFile(file) {
  console.log(`Processing file: ${file.name}, size: ${file.size} bytes, type: ${file.type}`);
  
  const validExtensions = ['.js', '.ts', '.py'];
  const isValidFile = validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
  
  if (!isValidFile) {
    showMessage(`Invalid file type: ${file.name}. Please upload .js, .ts, or .py files only.`, true);
    return;
  }

  if (file.size > 5 * 1024 * 1024) { // 5MB limit
    showMessage(`File too large: ${file.name}. Maximum size is 5MB.`, true);
    return;
  }

  const reader = new FileReader();
  
  reader.onloadstart = () => {
    showMessage(`Reading ${file.name}...`);
  };
  
  reader.onload = (event) => {
    try {
      console.log(`File content loaded, length: ${event.target.result.length}`);
      
      if (!event.target.result || event.target.result.trim().length === 0) {
        showMessage(`File ${file.name} appears to be empty`, true);
        return;
      }
      
      // Store file for reprocessing
      const fileData = {
        name: file.name,
        content: event.target.result,
        size: file.size
      };
      
      // Remove existing file with same name
      processedFiles = processedFiles.filter(f => f.name !== file.name);
      processedFiles.push(fileData);
      
      const result = parseCodeAdvanced(event.target.result, file.name);
      console.log(`Parsing result:`, result);
      
      if (!result || !result.nodes || result.nodes.length === 0) {
        showMessage(`No code elements found in ${file.name}. Try switching to 'Detailed' parsing mode.`, true);
        return;
      }

      // Add new nodes and links to existing ones
      const beforeCount = nodes.length;
      nodes = nodes.concat(result.nodes);
      links = links.concat(result.links);
      
      console.log(`Added ${result.nodes.length} nodes, total now: ${nodes.length}`);
      
      renderEnhancedNodes();
      updateStats();
      closeMenu();
      
      const language = detectLanguage(file.name);
      showMessage(`✅ ${file.name}: Added ${result.nodes.length} ${language} elements (${nodes.length} total)`);
      
    } catch (error) {
      console.error('Error parsing file:', error);
      showMessage(`❌ Error parsing ${file.name}: ${error.message}`, true);
    }
  };
  
  reader.onerror = (error) => {
    console.error('FileReader error:', error);
    showMessage(`❌ Error reading ${file.name}: ${error.message || 'Unknown error'}`, true);
  };
  
  reader.onabort = () => {
    showMessage(`Reading ${file.name} was cancelled`, true);
  };
  
  // Read the file as text
  reader.readAsText(file, 'utf-8');
}

// ================= DRAG AND DROP SETUP =================
function setupDragAndDrop() {
  console.log('Setting up drag and drop functionality...');
  
  const dragDropArea = document.getElementById('drag-drop-area');
  const mainDropZone = document.getElementById('main-drop-zone');
  
  if (!dragDropArea) {
    console.error('drag-drop-area element not found');
  }
  if (!mainDropZone) {
    console.error('main-drop-zone element not found');
  }
  
  [dragDropArea, mainDropZone].filter(el => el).forEach(element => {
    console.log(`Setting up drag/drop for:`, element.id);
    
    // Prevent default drag behaviors
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      element.addEventListener(eventName, e => {
        e.preventDefault();
        e.stopPropagation();
      });
    });

    // Visual feedback for drag over
    element.addEventListener('dragenter', (e) => {
      console.log('Drag enter detected');
      element.classList.add('drag-over');
    });
    
    element.addEventListener('dragover', (e) => {
      console.log('Drag over detected');
      element.classList.add('drag-over');
    });
    
    element.addEventListener('dragleave', (e) => {
      // Only remove if we're actually leaving the element
      if (!element.contains(e.relatedTarget)) {
        console.log('Drag leave detected');
        element.classList.remove('drag-over');
      }
    });
    
    // Handle file drop
    element.addEventListener('drop', (e) => {
      console.log('File drop detected');
      element.classList.remove('drag-over');
      
      const files = e.dataTransfer?.files;
      console.log('Dropped files:', files);
      
      if (!files || files.length === 0) {
        showMessage('No files detected in drop. Try dragging files directly from your file explorer.', true);
        return;
      }
      
      console.log(`Processing ${files.length} dropped file(s)`);
      showMessage(`Processing ${files.length} file(s)...`);
      
      // Process each file with a small delay to prevent UI blocking
      Array.from(files).forEach((file, index) => {
        setTimeout(() => {
          console.log(`Processing file ${index + 1}/${files.length}:`, file.name);
          handleFile(file);
        }, index * 100);
      });
    });
  });

  // Handle file input change (for the "Choose Files" button)
  const fileInput = document.getElementById('file-input');
  if (fileInput) {
    console.log('Setting up file input handler');
    fileInput.addEventListener('change', (e) => {
      const files = e.target.files;
      console.log('File input changed, files:', files);
      
      if (!files || files.length === 0) {
        console.log('No files selected via file input');
        return;
      }
      
      console.log(`Processing ${files.length} selected file(s)`);
      showMessage(`Processing ${files.length} file(s)...`);
      
      Array.from(files).forEach((file, index) => {
        setTimeout(() => {
          console.log(`Processing selected file ${index + 1}/${files.length}:`, file.name);
          handleFile(file);
        }, index * 100);
      });
      
      // Reset file input
      e.target.value = '';
    });
  } else {
    console.error('file-input element not found');
  }

  // Test drag and drop capability
  console.log('Drag and drop setup complete');
  console.log('File API supported:', !!(window.File && window.FileReader && window.FileList && window.Blob));
}

// ================= WINDOW RESIZE HANDLING =================
function handleResize() {
  updateCanvasBounds();
  
  if (nodes.length > 0) {
    // Keep all nodes within new bounds
    nodes.forEach(keepNodeInBounds);
    updateNodePositions();
    
    // Restart simulation with new center
    if (simulation) {
      simulation.force('center', d3.forceCenter(canvasBounds.width / 2, canvasBounds.height / 2));
      simulation.alpha(0.3).restart();
    }
  }
}

// ================= KEYBOARD SHORTCUTS =================
function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Only handle shortcuts when not typing in input fields
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
      return;
    }
    
    switch (e.key.toLowerCase()) {
      case 'escape':
        closeMenu();
        clearSearch();
        break;
      case 'f':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          document.getElementById('search-input').focus();
        }
        break;
      case 'r':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          resetView();
        }
        break;
      case 'c':
        toggleConnections();
        break;
      case ' ':
        e.preventDefault();
        toggleSideMenu();
        break;
    }
  });
}

// ================= INITIALIZATION =================
document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 Initializing Enhanced Visual Code Mapper...');
  
  // Setup menu toggle
  const menuToggle = document.getElementById('menuToggle');
  if (menuToggle) { 
    menuToggle.addEventListener('click', toggleSideMenu); 
  }
  
  // Setup file handling
  setupDragAndDrop();
  
  // Setup keyboard shortcuts
  setupKeyboardShortcuts();
  
  // Setup window resize handling
  window.addEventListener('resize', debounce(handleResize, 250));
  
  // Setup search on enter key
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        searchAndHighlight();
      }
    });
  }
  
  // Initial canvas bounds setup
  updateCanvasBounds();
  
  // Initial render
  renderEnhancedNodes();
  
  console.log('✅ Visual Code Mapper initialized successfully');
  console.log('📝 Supported languages: JavaScript (.js/.ts) and Python (.py)');
  console.log('⌨️  Keyboard shortcuts: F=Search, R=Reset, C=Toggle Connections, Space=Menu, Esc=Close');
});

// ================= UTILITY FUNCTIONS =================
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// ================= EXPOSE GLOBAL FUNCTIONS =================
// Make sure these functions are available globally for onclick handlers
window.loadDemoNodes = loadDemoNodes;
window.clearAllData = clearAllData;
window.layoutNodes = layoutNodes;
window.toggleConnections = toggleConnections;
window.resetView = resetView;
window.fitToCanvas = fitToCanvas;
window.exportMap = exportMap;
window.filterByType = filterByType;
window.searchAndHighlight = searchAndHighlight;
window.clearSearch = clearSearch;
window.toggleVariableTracking = toggleVariableTracking;
window.toggleFunctionTracking = toggleFunctionTracking;
window.jumpToNode = jumpToNode;
window.toggleSideMenu = toggleSideMenu;
window.closeMenu = closeMenu;
window.handleFile = handleFile;
window.selectNode = selectNode;
window.highlightConnections = highlightConnections;
window.clearHighlights = clearHighlights;
window.updateNodePositions = updateNodePositions;
window.keepNodeInBounds = keepNodeInBounds;
window.updateCanvasBounds = updateCanvasBounds;
window.handleResize = handleResize;

// ================= DEVELOPMENT & DEBUG FUNCTIONS =================
// Useful functions for debugging and development
window.getNodeById = (id) => nodes.find(n => n.id === id);
window.getAllNodes = () => nodes;
window.getAllLinks = () => links;
window.getNodesByType = (type) => nodes.filter(n => n.type === type);
window.getNodesByLanguage = (language) => nodes.filter(n => n.language === language);
window.getConnectionsForNode = (nodeId) => {
  return links.filter(l => 
    (l.source.id || l.source) === nodeId || 
    (l.target.id || l.target) === nodeId
  );
};

// Console helpers
window.logStats = () => {
  console.log('=== CODE MAPPER STATS ===');
  console.log(`Total Nodes: ${nodes.length}`);
  console.log(`Total Links: ${links.length}`);
  
  const typeStats = {};
  const langStats = {};
  
  nodes.forEach(n => {
    typeStats[n.type] = (typeStats[n.type] || 0) + 1;
    langStats[n.language] = (langStats[n.language] || 0) + 1;
  });
  
  console.log('By Type:', typeStats);
  console.log('By Language:', langStats);
  console.log('Files:', [...new Set(nodes.map(n => n.file))]);
  console.log('========================');
};

// Performance monitoring
window.performance = window.performance || {};
window.performance.markRenderStart = () => performance.mark('render-start');
window.performance.markRenderEnd = () => {
  performance.mark('render-end');
  performance.measure('render-time', 'render-start', 'render-end');
  console.log('Render time:', performance.getEntriesByName('render-time')[0].duration + 'ms');
};

// ================= ADDITIONAL UTILITY FUNCTIONS =================
// File management utilities
window.importMapData = (jsonData) => {
  try {
    const data = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
    if (data.nodes && data.links) {
      nodes = data.nodes;
      links = data.links;
      renderEnhancedNodes();
      showMessage(`Imported ${nodes.length} nodes and ${links.length} connections`);
    } else {
      showMessage('Invalid map data format', true);
    }
  } catch (error) {
    showMessage('Error importing map data: ' + error.message, true);
  }
};

// Node manipulation utilities
window.addCustomNode = (name, type = 'custom', code = '', file = 'manual') => {
  const newNode = {
    id: `custom_${name}_${Date.now()}`,
    type: type,
    name: name,
    line: 0,
    code: code,
    file: file,
    language: 'custom'
  };
  
  nodes.push(newNode);
  renderEnhancedNodes();
  showMessage(`Added custom node: ${name}`);
  return newNode.id;
};

window.removeNode = (nodeId) => {
  const initialLength = nodes.length;
  nodes = nodes.filter(n => n.id !== nodeId);
  links = links.filter(l => 
    (l.source.id || l.source) !== nodeId && 
    (l.target.id || l.target) !== nodeId
  );
  
  if (nodes.length < initialLength) {
    renderEnhancedNodes();
    showMessage('Node removed successfully');
  } else {
    showMessage('Node not found', true);
  }
};

window.connectNodes = (sourceId, targetId, connectionType = 'custom') => {
  const source = nodes.find(n => n.id === sourceId);
  const target = nodes.find(n => n.id === targetId);
  
  if (!source || !target) {
    showMessage('Source or target node not found', true);
    return;
  }
  
  const newLink = {
    source: sourceId,
    target: targetId,
    type: connectionType
  };
  
  links.push(newLink);
  renderEnhancedNodes();
  showMessage(`Connected ${source.name} to ${target.name}`);
};

// Theme management
window.setTheme = (theme = 'dark') => {
  const body = document.body;
  body.className = body.className.replace(/theme-\w+/g, '');
  body.classList.add(`theme-${theme}`);
  showMessage(`Theme changed to ${theme}`);
};

// Export utilities
window.exportToCSV = () => {
  const csv = [
    'ID,Name,Type,Language,File,Line,Code',
    ...nodes.map(n => `"${n.id}","${n.name}","${n.type}","${n.language}","${n.file}",${n.line},"${n.code.replace(/"/g, '""')}"`)
  ].join('\n');
  
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `code-map-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  showMessage('CSV exported successfully!');
};

console.log('🎉 Enhanced Visual Code Mapper fully loaded!');
console.log('💡 Try these console commands:');
console.log('  - logStats() - View detailed statistics');
console.log('  - getNodesByType("function") - Filter by type');
console.log('  - addCustomNode("myNode", "custom") - Add manual node');
console.log('  - exportToCSV() - Export data as CSV');
console.log('  - importMapData(jsonData) - Import saved map');