// Canvas initialization
const canvas = document.getElementById('main-canvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    drawConnections();
}

// Electron API functions
function openYoutube() {
    if (window.electronAPI) {
        window.electronAPI.openYoutube('https://youtube.com');
    }
}

function openMonitor() {
    if (window.electronAPI) {
        window.electronAPI.openMonitor();
    }
}

function openComingSoon() {
    if (window.electronAPI) {
        window.electronAPI.openComingSoon();
    }
}

// ================= DRAGGABLE NODES =================
let selectedNode = null;
let offsetX, offsetY;

function makeNodesDraggable() {
    const nodes = document.querySelectorAll('.node');
    
    nodes.forEach(node => {
        const newNode = node.cloneNode(true);
        node.parentNode.replaceChild(newNode, node);
    });
    
    const freshNodes = document.querySelectorAll('.node');
    
    freshNodes.forEach(node => {
        node.addEventListener('mousedown', (e) => {
            selectedNode = node;
            const rect = node.getBoundingClientRect();
            offsetX = e.clientX - rect.left;
            offsetY = e.clientY - rect.top;
            
            node.style.zIndex = '1000';
            node.style.boxShadow = '0 0 20px rgba(76, 175, 80, 0.8)';
            e.preventDefault();
        });
    });

    document.addEventListener('mousemove', (e) => {
        if (selectedNode) {
            const x = e.clientX - offsetX;
            const y = e.clientY - offsetY;
            
            selectedNode.style.left = x + 'px';
            selectedNode.style.top = y + 'px';
            
            drawConnections();
        }
    });

    document.addEventListener('mouseup', () => {
        if (selectedNode) {
            selectedNode.style.zIndex = '';
            selectedNode.style.boxShadow = '';
            selectedNode = null;
            
            drawConnections();
            saveLayout();
        }
    });
}

// ================= IMPROVED CONNECTIONS =================
function drawConnections() {
    if (!ctx) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(76, 175, 80, 0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 5]);
    
    const nodes = document.querySelectorAll('.node');
    const nodePositions = [];
    
    nodes.forEach(node => {
        const rect = node.getBoundingClientRect();
        const containerRect = canvas.getBoundingClientRect();
        
        nodePositions.push({
            x: rect.left + rect.width / 2 - containerRect.left,
            y: rect.top + rect.height / 2 - containerRect.top,
            element: node
        });
    });
    
    if (nodePositions.length >= 2) {
        for (let i = 0; i < nodePositions.length; i++) {
            for (let j = i + 1; j < nodePositions.length; j++) {
                ctx.beginPath();
                ctx.moveTo(nodePositions[i].x, nodePositions[i].y);
                ctx.lineTo(nodePositions[j].x, nodePositions[j].y);
                ctx.stroke();
            }
        }
    }
}

// ================= CONTEXT MENU =================
let contextMenu = null;

function createContextMenu() {
    if (contextMenu) contextMenu.remove();
    
    contextMenu = document.createElement('div');
    contextMenu.className = 'context-menu';
    contextMenu.innerHTML = `
        <div class="context-menu-item" onclick="changeNodeType('youtube')">🎬 YouTube Node</div>
        <div class="context-menu-item" onclick="changeNodeType('monitor')">📊 Monitor Node</div>
        <div class="context-menu-item" onclick="changeNodeType('database')">💾 Database Node</div>
        <div class="context-menu-divider"></div>
        <div class="context-menu-item" onclick="changeNodeType('api')">🌐 API Node</div>
        <div class="context-menu-item" onclick="changeNodeType('compute')">⚡ Compute Node</div>
        <div class="context-menu-item" onclick="changeNodeType('storage')">📦 Storage Node</div>
        <div class="context-menu-divider"></div>
        <div class="context-menu-item" onclick="deleteNode()" style="color: #ff6b6b;">🗑️ Delete Node</div>
    `;
    
    document.body.appendChild(contextMenu);
    return contextMenu;
}

function showContextMenu(x, y, node) {
    const menu = createContextMenu();
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
    menu.currentNode = node;
    menu.style.display = 'block';
}

function hideContextMenu() {
    if (contextMenu) contextMenu.style.display = 'none';
}

function changeNodeType(type) {
    if (!contextMenu.currentNode) return;
    
    const node = contextMenu.currentNode;
    const icon = node.querySelector('.node-icon');
    
    switch(type) {
        case 'youtube': icon.textContent = '🎬'; node.style.borderColor = '#FF6B6B'; break;
        case 'monitor': icon.textContent = '📊'; node.style.borderColor = '#4ECDC4'; break;
        case 'database': icon.textContent = '💾'; node.style.borderColor = '#45B7D1'; break;
        case 'api': icon.textContent = '🌐'; node.style.borderColor = '#FFD93D'; break;
        case 'compute': icon.textContent = '⚡'; node.style.borderColor = '#FF9A3D'; break;
        case 'storage': icon.textContent = '📦'; node.style.borderColor = '#6C5CE7'; break;
    }
    
    hideContextMenu();
    saveLayout();
}

function deleteNode() {
    if (contextMenu.currentNode) {
        contextMenu.currentNode.remove();
        drawConnections();
        saveLayout();
    }
    hideContextMenu();
}

function setupContextMenu() {
    document.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (e.target.closest('.node')) {
            showContextMenu(e.clientX, e.clientY, e.target.closest('.node'));
        } else {
            hideContextMenu();
        }
    });
    
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.context-menu')) hideContextMenu();
    });
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') hideContextMenu();
    });
}

// ================= AUTO-SAVE & AUTO-LOAD =================
const LAYOUT_KEY = 'architecture-layout';

function setupAutoSave() {
    loadLayout();
    setInterval(saveLayout, 2000);
}

function saveLayout() {
    const nodes = document.querySelectorAll('.node');
    const layout = {
        version: '1.0',
        timestamp: Date.now(),
        nodes: []
    };
    
    nodes.forEach(node => {
        const iconElement = node.querySelector('.node-icon');
        const icon = iconElement ? iconElement.textContent : '⚙️';
        const borderColor = node.style.borderColor || '#4CAF50';
        
        layout.nodes.push({
            icon: icon,
            color: borderColor,
            x: parseInt(node.style.left) || 0,
            y: parseInt(node.style.top) || 0
        });
    });
    
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
}

function loadLayout() {
    const saved = localStorage.getItem(LAYOUT_KEY);
    if (!saved) return;
    
    try {
        const layout = JSON.parse(saved);
        clearAllNodes();
        createNodesFromLayout(layout);
        showSaveStatus('Previous layout restored');
    } catch (error) {
        console.error('Load error:', error);
        showSaveStatus('Could not restore layout', true);
    }
}

function clearAllNodes() {
    document.querySelectorAll('.node').forEach(node => node.remove());
}

function createNodesFromLayout(layout) {
    if (!layout.nodes) return;
    
    layout.nodes.forEach(nodeData => {
        const node = document.createElement('div');
        node.className = 'node';
        node.style.left = nodeData.x + 'px';
        node.style.top = nodeData.y + 'px';
        node.style.borderColor = nodeData.color;
        
        const icon = document.createElement('div');
        icon.className = 'node-icon';
        icon.textContent = nodeData.icon;
        
        node.appendChild(icon);
        document.getElementById('canvas-container').appendChild(node);
    });
    
    makeNodesDraggable();
    drawConnections();
}

function showSaveStatus(message, isError = false) {
    let status = document.querySelector('.save-status');
    if (!status) {
        status = document.createElement('div');
        status.className = 'save-status';
        document.body.appendChild(status);
    }
    
    status.textContent = message;
    status.style.color = isError ? '#ff6b6b' : '#4CAF50';
    status.classList.add('show');
    
    setTimeout(() => {
        status.classList.remove('show');
    }, 2000);
}

// ================= CODE UPLOAD & AUTO-MAPPING =================
function setupCodeUpload() {
    const uploadContainer = document.createElement('div');
    uploadContainer.className = 'upload-container';
    uploadContainer.innerHTML = `
        <input type="file" id="code-upload" accept=".js,.ts,.html" style="display: none;">
        <button class="control-btn" onclick="document.getElementById('code-upload').click()">
            📁 Upload Code File
        </button>
    `;
    document.body.appendChild(uploadContainer);
    
    document.getElementById('code-upload').addEventListener('change', handleCodeUpload);
}

function handleCodeUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const code = e.target.result;
        analyzeCodeAndGenerateMap(code, file.name);
    };
    reader.readAsText(file);
}

function analyzeCodeAndGenerateMap(code, filename) {
    clearAllNodes();
    
    const architecture = {
        dependencies: [],
        handlers: [],
        windows: [],
        variables: []
    };
    
    const requireRegex = /require\(['"]([^'"]+)['"]\)/g;
    let match;
    while ((match = requireRegex.exec(code)) !== null) {
        architecture.dependencies.push(match[1]);
    }
    
    const ipcRegex = /ipcMain\.handle\(['"]([^'"]+)['"]/g;
    while ((match = ipcRegex.exec(code)) !== null) {
        architecture.handlers.push(match[1]);
    }
    
    const windowRegex = /new BrowserWindow\(/g;
    while ((match = windowRegex.exec(code)) !== null) {
        architecture.windows.push('BrowserWindow');
    }
    
    const variableRegex = /(let|const|var)\s+(\w+)\s*=/g;
    while ((match = variableRegex.exec(code)) !== null) {
        architecture.variables.push(match[2]);
    }
    
    generateVisualMap(architecture, filename);
}

function generateVisualMap(architecture, filename) {
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    
    createArchNode(filename, 'file', centerX, centerY - 200, '#45B7D1');
    
    architecture.dependencies.forEach((dep, index) => {
        createArchNode(dep, 'dependency', centerX - 300, centerY - 150 + (index * 80), '#FFD93D');
    });
    
    architecture.handlers.forEach((handler, index) => {
        createArchNode(handler, 'handler', centerX + 300, centerY - 150 + (index * 80), '#4ECDC4');
    });
    
    architecture.windows.forEach((win, index) => {
        createArchNode(win, 'window', centerX - 150 + (index * 150), centerY + 200, '#FF6B6B');
    });
    
    architecture.variables.forEach((variable, index) => {
        createArchNode(variable, 'variable', centerX - 150 + (index * 150), centerY - 300, '#6C5CE7');
    });
    
    setTimeout(() => {
        makeNodesDraggable();
        drawConnections();
    }, 100);
}

function createArchNode(label, type, x, y, color) {
    const node = document.createElement('div');
    node.className = 'node';
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    node.style.borderColor = color;
    
    const icon = document.createElement('div');
    icon.className = 'node-icon';
    
    switch(type) {
        case 'dependency': icon.textContent = '📦'; break;
        case 'handler': icon.textContent = '⚙️'; break;
        case 'window': icon.textContent = '🪟'; break;
        case 'variable': icon.textContent = '💾'; break;
        case 'file': icon.textContent = '📄'; break;
    }
    
    const labelEl = document.createElement('div');
    labelEl.className = 'node-label';
    labelEl.textContent = label;
    labelEl.style.fontSize = '12px';
    labelEl.style.marginTop = '5px';
    labelEl.style.color = '#fff';
    labelEl.style.textAlign = 'center';
    
    node.appendChild(icon);
    node.appendChild(labelEl);
    document.getElementById('canvas-container').appendChild(node);
}

// ================= REAL-TIME DATA FLOW =================
let animationActive = false;

function createDataParticle(startX, startY, endX, endY, duration = 2000) {
    const particle = document.createElement('div');
    particle.className = 'data-particle';
    
    const containerRect = document.getElementById('canvas-container').getBoundingClientRect();
    const relStartX = startX - containerRect.left;
    const relStartY = startY - containerRect.top;
    const relEndX = endX - containerRect.left;
    const relEndY = endY - containerRect.top;
    
    particle.style.setProperty('--start-x', relStartX + 'px');
    particle.style.setProperty('--start-y', relStartY + 'px');
    particle.style.setProperty('--end-x', (relEndX - relStartX) + 'px');
    particle.style.setProperty('--end-y', (relEndY - relStartY) + 'px');
    
    particle.style.left = relStartX + 'px';
    particle.style.top = relStartY + 'px';
    particle.style.animation = `moveParticle ${duration}ms linear forwards`;
    
    document.getElementById('canvas-container').appendChild(particle);
    
    setTimeout(() => {
        if (particle.parentNode) particle.parentNode.removeChild(particle);
    }, duration);
}

function animateDataFlow() {
    if (!animationActive) return;
    
    const nodes = document.querySelectorAll('.node');
    if (nodes.length < 2) return;
    
    if (Math.random() > 0.7) {
        const node1 = nodes[Math.floor(Math.random() * nodes.length)];
        const node2 = nodes[Math.floor(Math.random() * nodes.length)];
        
        if (node1 !== node2) {
            const rect1 = node1.getBoundingClientRect();
            const rect2 = node2.getBoundingClientRect();
            
            const startX = rect1.left + rect1.width / 2;
            const startY = rect1.top + rect1.height / 2;
            const endX = rect2.left + rect2.width / 2;
            const endY = rect2.top + rect2.height / 2;
            
            createDataParticle(startX, startY, endX, endY, 1500 + Math.random() * 1000);
        }
    }
    
    requestAnimationFrame(animateDataFlow);
}

function startDataFlow() {
    animationActive = true;
    animateDataFlow();
}

function stopDataFlow() {
    animationActive = false;
}

function addDataFlowControl() {
    const controls = document.createElement('div');
    controls.className = 'controls';
    controls.innerHTML = `
        <button class="control-btn" id="data-flow-toggle" onclick="toggleDataFlow()">▶️ Start Data Flow</button>
    `;
    document.body.appendChild(controls);
}

function toggleDataFlow() {
    const btn = document.getElementById('data-flow-toggle');
    if (animationActive) {
        stopDataFlow();
        btn.textContent = '▶️ Start Data Flow';
        btn.style.background = 'rgba(42, 42, 58, 0.9)';
    } else {
        startDataFlow();
        btn.textContent = '⏹️ Stop Data Flow';
        btn.style.background = 'rgba(76, 175, 80, 0.3)';
    }
}

// ================= INITIALIZATION =================
function initVisualMap() {
    resizeCanvas();
    setupAutoSave();
    makeNodesDraggable();
    setupContextMenu();
    setupCodeUpload();
    addDataFlowControl();
    animateConnections();
}

function animateConnections() {
    requestAnimationFrame(animateConnections);
    drawConnections();
}

// Start everything
window.addEventListener('load', initVisualMap);
window.addEventListener('resize', resizeCanvas);