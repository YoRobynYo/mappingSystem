// A simple function
function setupApp() {
    console.log("App is being set up.");
    initializeUI();
}

// A function that calls another function
function initializeUI() {
    console.log("UI initialized.");
    // This is a common JavaScript function call
    updateStatus("UI is ready!");
}

// Another simple function
function updateStatus(message) {
    console.log(message);
    // This is an IPC call to the main process
    sendDataToMainProcess("status-update", message);
}

// An IPC-specific function to send data
function sendDataToMainProcess(channel, data) {
    // This function doesn't call other functions inside this file
    // but the new parser will recognize it as an IPC interaction.
    ipcRenderer.invoke(channel, data);
}

// Call the main function to start the chain
setupApp();