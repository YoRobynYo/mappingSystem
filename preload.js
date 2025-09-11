// ================= GLOBAL STATE =================
let nodes = [];
let links = [];
let showConnections = true;
let selectedNode = null;
let menuOpen = false;
let simulation = null;

// ================= PARSING AND RENDERING =================
function parseCodeAdvanced(code, filename = 'unknown') {
  const lines = code.split('\n');
  const nodesList = [];
  const linksList = [];
  const functionNames = new Set();
  const variableNames = new Set();
  const ipcChannels = new Set();

  lines.forEach((line, index) => {
    const trimmedLine = line.trim();
    const lineNum = index + 1;
    if (trimmedLine.length === 0 || trimmedLine.startsWith('//') || trimmedLine.startsWith('/*')) {
      return;
    }
    const funcMatch = trimmedLine.match(/(?:function\s+(\w+)|(\w+)\s*[:=]\s*(?:function|\(.*\)\s*=>)|async\s+function\s+(\w+))/);
    if (funcMatch) {
      const funcName = funcMatch[1] || funcMatch[2] || funcMatch[3];
      nodesList.push({ id: `func_${funcName}_${lineNum}`, type: 'function', name: funcName, line: lineNum, code: trimmedLine, file: filename });
      functionNames.add(funcName);
    }
    const varMatch = trimmedLine.match(/(?:const|let|var)\s+(\w+)/);
    if (varMatch) {
      const varName = varMatch[1];
      nodesList.push({ id: `var_${varName}_${lineNum}`, type: 'variable', name: varName, line: lineNum, code: trimmedLine, file: filename });
      variableNames.add(varName);
    }
    const classMatch = trimmedLine.match(/class\s+(\w+)/);
    if (classMatch) {
      const className = classMatch[1];
      nodesList.push({ id: `class_${className}_${lineNum}`, type: 'class', name: className, line: lineNum, code: trimmedLine, file: filename });
    }
    const ipcMatch = trimmedLine.match(/ipcRenderer\.(?:invoke|send|on|handle)\(['"]([^'"]+)['"]/);
    if (ipcMatch) {
      const ipcName = ipcMatch[1];
      if (!ipcChannels.has(ipcName)) {
        nodesList.push({ id: `ipc_${ipcName}`, type: 'ipcHandler', name: `IPC: ${ipcName}`, line: lineNum, code: trimmedLine, file: filename });
        ipcChannels.add(ipcName);
      }
    }
    if (trimmedLine.match(/if\s*\(|else|switch\s*\(/)) {
      nodesList.push({ id: `cond_${lineNum}`, type: 'condition', name: 'Conditional', line: lineNum, code: trimmedLine, file: filename });
    }
  });
  lines.forEach((line, index) => {
    const trimmedLine = line.trim();
    functionNames.forEach(funcName => {
      if (trimmedLine.includes(`${funcName}(`) && !trimmedLine.includes(`function ${funcName}`)) {
        const caller = nodesList.find(n => n.line <= index + 1 && n.type === 'function');
        const called = nodesList.find(n => n.name === funcName && n.type === 'function');
        if (caller && called && caller.id !== called.id) {
          linksList.push({ source: caller.id, target: called.id, type: 'function_call' });
        }
      }
    });
    const ipcMatch = trimmedLine.match(/ipcRenderer\.(?:invoke|send|on)\(['"]([^'"]+)['"]/);
    if (ipcMatch) {
      const ipcName = ipcMatch[1];
      const caller = nodesList.find(n => n.line <= index + 1 && n.type === 'function');
      const ipcNode = nodesList.find(n => n.id === `ipc_${ipcName}`);
      if (caller && ipcNode) {
        linksList.push({ source: caller.id, target: ipcNode.id, type: 'ipc_call' });
      }
    }
  });
  return { nodes: nodesList, links: linksList };
}

// === NEW PYTHON PARSER ===
function parsePythonCode(code, filename = 'unknown') {
  const lines = code.split('\n');
  const nodesList = [];
  const linksList = [];
  const functionNames = new Set();
  
  lines.forEach((line, index) => {
    const trimmedLine = line.trim();
    const lineNum = index + 1;
    if (trimmedLine.length === 0 || trimmedLine.startsWith('#')) {
      return;
    }
    const funcMatch = trimmedLine.match(/^def\s+(\w+)\s*\(.*\)\s*:/);
    if (funcMatch) {
      const funcName = funcMatch[1];
      nodesList.push({ id: `func_${funcName}_${lineNum}`, type: 'function', name: funcName, line: lineNum, code: trimmedLine, file: filename });
      functionNames.add(funcName);
    }
    const classMatch = trimmedLine.match(/^class\s+(\w+)\s*(\(.*\))?:/);
    if (classMatch) {
      const className = classMatch[1];
      nodesList.push({ id: `class_${className}_${lineNum}`, type: 'class', name: className, line: lineNum, code: trimmedLine, file: filename });
    }
    const varMatch = trimmedLine.match(/^(\w+)\s*=/);
    if (varMatch && !trimmedLine.startsWith('def') && !trimmedLine.startsWith('class')) {
      const varName = varMatch[1];
      nodesList.push({ id: `var_${varName}_${lineNum}`, type: 'variable', name: varName, line: lineNum, code: trimmedLine, file: filename });
    }
    const importMatch = trimmedLine.match(/^(?:import|from)\s+([^'"]+)/);
    if (importMatch) {
      const moduleName = importMatch[1].split('.').pop();
      nodesList.push({ id: `import_${moduleName}_${lineNum}`, type: 'import', name: moduleName, line: lineNum, code: trimmedLine, file: filename });
    }
    if (trimmedLine.match(/^(if|elif|else|for|while)\s+/)) {
      nodesList.push({ id: `cond_${lineNum}`, type: 'condition', name: 'Conditional', line: lineNum, code: trimmedLine, file: filename });
    }
  });
  lines.forEach((line, index) => {
    const trimmedLine = line.trim();
    functionNames.forEach(funcName => {
      if (trimmedLine.includes(`${funcName}(`) && !trimmedLine.startsWith(`def ${funcName}`)) {
        const caller = nodesList.find(n => n.line <= index + 1 && n.type === 'function');
        const called = nodesList.find(n => n.name === funcName && n.type === 'function');
        if (caller && called && caller.id !== called.id) {
          linksList.push({ source: caller.id, target: called.id, type: 'function_call' });
        }
      }
    });
  });
  return { nodes: nodesList, links: linksList };
}

function getNodeColor(type) {
  const colors = {
    function: '#4CAF50',
    variable: '#2196F3',
    ipcHandler: '#FFC107',
    condition: '#F44336',
    class: '#9C27B0',
    import: '#FF5722',
    export: '#FF5722'
  };
  return colors[type] || '#607D8B';
}

function renderEnhancedNodes() {
  const container = d3.select('#canvas-container');
  const svg = d3.select('#svg-canvas');
  container.selectAll('.node').remove();
  svg.selectAll('*').remove();
  if (nodes.length === 0) {
    document.getElementById('main-drop-zone').style.display = 'block';
    return;
  }
  document.getElementById('main-drop-zone').style.display = 'none';
  simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.id).distance(100))
    .force('charge', d3.forceManyBody().strength(-300))
    .force('center', d3.forceCenter(window.innerWidth / 2, window.innerHeight / 2))
    .force('collision', d3.forceCollide().radius(60));
  const link = svg.selectAll('.connection-line')
    .data(links)
    .enter()
    .append('line')
    .attr('class', 'connection-line')
    .style('display', showConnections ? 'block' : 'none');
  const nodeElements = container.selectAll('.node')
    .data(nodes)
    .enter()
    .append('div')
    .attr('class', 'node')
    .style('background-color', d => getNodeColor(d.type))
    .html(d => `<strong>${d.name}</strong><br><small>${d.type} (Line ${d.line})</small>`)
    .call(d3.drag()
      .on('start', dragStarted)
      .on('drag', dragged)
      .on('end', dragEnded))
    .on('click', function(event, d) { selectNode(d, this); })
    .on('mouseenter', function(event, d) { highlightConnections(d); })
    .on('mouseleave', function(event, d) { clearHighlights(); });
  simulation.on('tick', () => {
    link
      .attr('x1', d => d.source.x)
      .attr('y1', d => d.source.y)
      .attr('x2', d => d.target.x)
      .attr('y2', d => d.target.y);
    nodeElements
      .style('left', d => `${d.x - 60}px`)
      .style('top', d => `${d.y - 30}px`);
  });
  function dragStarted(event, d) {
    if (!event.active) simulation.alphaTarget(0.3).restart();
    d.fx = d.x; d.fy = d.y;
  }
  function dragged(event, d) { d.fx = event.x; d.fy = event.y; }
  function dragEnded(event, d) {
    if (!event.active) simulation.alphaTarget(0);
    d.fx = null; d.fy = null;
  }
}

function selectNode(nodeData, element) {
  document.querySelectorAll('.node').forEach(n => n.classList.remove('selected'));
  element.classList.add('selected');
  selectedNode = nodeData;
  const infoPanel = document.getElementById('sidebar-info-panel');
  const nodeDetails = document.getElementById('sidebar-node-details');
  nodeDetails.innerHTML = `
    <p><strong>Name:</strong> ${nodeData.name}</p>
    <p><strong>Type:</strong> ${nodeData.type}</p>
    <p><strong>File:</strong> ${nodeData.file}</p>
    <p><strong>Line:</strong> ${nodeData.line}</p>
    <p><strong>Code:</strong></p>
    <pre><code>${nodeData.code}</code></pre>
  `;
  infoPanel.style.display = 'block';
}

function highlightConnections(nodeData) {
  const connectedIds = new Set();
  links.forEach(link => {
    if (link.source.id === nodeData.id) { connectedIds.add(link.target.id); }
    if (link.target.id === nodeData.id) { connectedIds.add(link.source.id); }
  });
  document.querySelectorAll('.node').forEach(node => {
    const data = node.__data__;
    if (data && connectedIds.has(data.id)) { node.classList.add('highlighted'); }
  });
}

function clearHighlights() {
  document.querySelectorAll('.node').forEach(node => { node.classList.remove('highlighted'); });
}

// ================= LAYOUT AND VIEW FUNCTIONS =================
function layoutNodes(type) {
  if (nodes.length === 0) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  switch (type) {
    case 'force':
      if (simulation) { simulation.alpha(1).restart(); }
      return;
    case 'hierarchical':
      nodes.forEach((node, i) => {
        node.x = (width / (nodes.length + 1)) * (i + 1);
        node.y = height / 3 + (node.type === 'function' ? 0 : node.type === 'variable' ? 100 : 200);
      });
      break;
    case 'circular':
      const radius = Math.min(width, height) / 4;
      const angleStep = (2 * Math.PI) / nodes.length;
      nodes.forEach((node, i) => {
        node.x = width / 2 + radius * Math.cos(i * angleStep);
        node.y = height / 2 + radius * Math.sin(i * angleStep);
      });
      break;
  }
  if (simulation) { simulation.stop(); }
  updateNodePositions();
}

function updateNodePositions() {
  const container = d3.select('#canvas-container');
  const svg = d3.select('#svg-canvas');
  container.selectAll('.node').style('left', d => `${d.x - 60}px`).style('top', d => `${d.y - 30}px`);
  svg.selectAll('.connection-line').attr('x1', d => d.source.x).attr('y1', d => d.source.y).attr('x2', d => d.target.x).attr('y2', d => d.target.y);
}

function toggleConnections() {
  showConnections = !showConnections;
  const svg = d3.select('#svg-canvas');
  svg.selectAll('.connection-line').style('display', showConnections ? 'block' : 'none');
}

function resetView() {
  document.getElementById('sidebar-info-panel').style.display = 'none';
  clearHighlights();
  document.querySelectorAll('.node').forEach(n => n.classList.remove('selected'));
  if (simulation) { simulation.alpha(1).restart(); }
}

function exportMap() {
  const mapData = { nodes: nodes, links: links, timestamp: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(mapData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'code-map.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function clearAllData() {
  nodes = [];
  links = [];
  renderEnhancedNodes();
  document.getElementById('sidebar-info-panel').style.display = 'none';
  alert('Map data cleared!');
}

// ================= SIDE MENU LOGIC =================
function toggleSideMenu() {
  const sideMenu = document.getElementById('sideMenu');
  const menuToggle = document.getElementById('menuToggle');
  if (!menuOpen) {
    sideMenu.style.right = '0';
    menuToggle.innerHTML = '✖️';
  } else {
    sideMenu.style.right = '-400px';
    menuToggle.innerHTML = '⚙️';
  }
  menuOpen = !menuOpen;
}

function closeMenu() {
  const sideMenu = document.getElementById('sideMenu');
  const menuToggle = document.getElementById('menuToggle');
  if (sideMenu && menuToggle) {
    sideMenu.style.right = '-400px';
    menuToggle.innerHTML = '⚙️';
    menuOpen = false;
  }
}

// ================= DRAG AND DROP SETUP =================
function setupDragAndDrop() {
  const dragDropArea = document.getElementById('drag-drop-area');
  const mainDropZone = document.getElementById('main-drop-zone');
  
  // Set up event listeners for both drop areas
  [dragDropArea, mainDropZone].forEach(element => {
    if (!element) return;
    
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      element.addEventListener(eventName, e => {
        e.preventDefault();
        e.stopPropagation();
      }, false);
    });

    element.addEventListener('dragover', () => {
      element.classList.add('drag-over');
    }, false);

    ['dragleave', 'drop'].forEach(eventName => {
      element.addEventListener(eventName, () => {
        element.classList.remove('drag-over');
      }, false);
    });
    
    element.addEventListener('drop', e => {
      const files = e.dataTransfer.files;
      if (files.length === 0) return;
      
      Array.from(files).forEach(file => {
        let result = { nodes: [], links: [] };
        if (file.name.endsWith('.js') || file.name.endsWith('.ts')) {
          const reader = new FileReader();
          reader.onload = (event) => {
            result = parseCodeAdvanced(event.target.result, file.name);
            nodes = nodes.concat(result.nodes);
            links = links.concat(result.links);
            renderEnhancedNodes();
            closeMenu();
          };
          reader.readAsText(file);
        } else if (file.name.endsWith('.py')) {
          const reader = new FileReader();
          reader.onload = (event) => {
            result = parsePythonCode(event.target.result, file.name);
            nodes = nodes.concat(result.nodes);
            links = links.concat(result.links);
            renderEnhancedNodes();
            closeMenu();
          };
          reader.readAsText(file);
        } else {
          alert('Please drop a JavaScript (.js), TypeScript (.ts), or Python (.py) file.');
        }
      });
    }, false);
  });
}

// ================= LEGEND FUNCTIONALITY =================
function setupLegendListeners() {
  const legendItems = document.querySelectorAll('.sidebar-legend-item');
  legendItems.forEach(item => {
    item.addEventListener('click', () => {
      const typeSpan = item.querySelector('span');
      if (typeSpan) {
        const type = typeSpan.textContent.trim().toLowerCase();
        toggleNodesByType(type);
      }
    });
  });
}

function toggleNodesByType(type) {
  const allNodes = document.querySelectorAll('.node');
  let isCurrentlyFiltered = false;
  allNodes.forEach(node => {
    if (node.style.opacity === '0.2') { isCurrentlyFiltered = true; }
  });
  if (isCurrentlyFiltered) {
    allNodes.forEach(node => { node.style.opacity = '1'; });
    document.querySelectorAll('.connection-line').forEach(link => { link.style.opacity = showConnections ? '0.7' : '0'; });
  } else {
    allNodes.forEach(node => {
      const nodeType = node.querySelector('small').textContent.split(' ')[0].toLowerCase();
      if (nodeType === type) { node.style.opacity = '1'; } else { node.style.opacity = '0.2'; }
    });
    document.querySelectorAll('.connection-line').forEach(link => {
      const sourceNode = nodes.find(n => n.id === link.__data__?.source?.id);
      const targetNode = nodes.find(n => n.id === link.__data__?.target?.id);
      if (sourceNode && targetNode && (sourceNode.type.toLowerCase() === type || targetNode.type.toLowerCase() === type)) {
        link.style.opacity = '1';
      } else {
        link.style.opacity = '0';
      }
    });
  }
}

// ================= SYSTEM TOOLS PLACEHOLDERS =================
function openYoutubePlayer() { console.log('YouTube Player Opened'); alert('YouTube Player Not Implemented'); }
function openSystemMonitor() { console.log('System Monitor Opened'); alert('System Monitor Not Implemented'); }
function openAICompanion() { console.log('AI Companion Opened'); alert('AI Companion Not Implemented'); }
function openFileManager() { console.log('File Manager Opened'); alert('File Manager Not Implemented'); }
function openSettings() { console.log('Settings Opened'); alert('Settings Not Implemented'); }
function openHelp() { console.log('Help Opened'); alert('Help Not Implemented'); }

// ================= INITIALIZATION =================
document.addEventListener('DOMContentLoaded', () => {
  const menuToggle = document.getElementById('menuToggle');
  if (menuToggle) { menuToggle.addEventListener('click', toggleSideMenu); }
  setupDragAndDrop();
  setupLegendListeners();
  renderEnhancedNodes();
});