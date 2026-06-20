const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    getVersion: () => ipcRenderer.invoke('get-app-version'),
    getPrinters: () => ipcRenderer.invoke('get-printers'),
    printSilent: (options) => ipcRenderer.send('print-silent', options),
    startDesktopAuth: () => ipcRenderer.send('start-desktop-auth'),
    onDesktopLoginSuccess: (callback) => ipcRenderer.on('desktop-login-success', (event, userProfile) => callback(userProfile)),
    onLoadSfdFile: (callback) => ipcRenderer.on('load-sfd-file', (event, content) => callback(content))
});
