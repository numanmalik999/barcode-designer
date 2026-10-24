const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    getVersion: () => ipcRenderer.invoke('get-app-version'),
    getPrinters: () => ipcRenderer.invoke('get-printers'),
    printSilent: (options) => ipcRenderer.invoke('print-silent', options),
    startDesktopAuth: () => ipcRenderer.send('start-desktop-auth'),
    onDesktopLoginSuccess: (callback) => ipcRenderer.on('desktop-login-success', (event, userProfile) => callback(userProfile)),
    onLoadSfdFile: (callback) => ipcRenderer.on('load-sfd-file', (event, data) => callback(data)),
    getPathForFile: (file) => {
        try {
            if (webUtils && typeof webUtils.getPathForFile === 'function') {
                return webUtils.getPathForFile(file);
            }
        } catch (e) {
            // fallback
        }
        return file && file.path ? file.path : '';
    },
    saveFile: (data) => ipcRenderer.invoke('save-file', data),
    saveFileAs: (data) => ipcRenderer.invoke('save-file-as', data),
    openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
    setWindowTitle: (title) => ipcRenderer.send('set-window-title', title)
});
