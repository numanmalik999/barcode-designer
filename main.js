const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const http = require('http');
const url = require('url');
const fs = require('fs');
const { exec } = require('child_process');

let mainWindow = null;
let authWindow = null;
let authServer = null;

// Single Instance Lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', (event, argv, workingDirectory) => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
            
            // Find file argument in second-instance arguments list
            const filePath = argv.find(arg => typeof arg === 'string' && arg.toLowerCase().endsWith('.sfd'));
            if (filePath) {
                loadFileFromPath(filePath);
            }
        }
    });
}

function loadFileFromPath(filePath) {
    if (!mainWindow) return;
    try {
        if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf8');
            mainWindow.webContents.send('load-sfd-file', { content, filePath });
        }
    } catch (err) {
        console.error("Failed to read file:", err);
    }
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1280,
        height: 820,
        minWidth: 900,
        minHeight: 650,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        icon: path.join(__dirname, 'icon.png') // Use new premium app icon
    });

    mainWindow = win;

    // Maximize the window by default to make it fill the screen on open
    win.maximize();

    // Load the local HTML file
    win.loadFile(path.join(__dirname, 'index.html'));

    // Set page title
    win.setTitle("ScanForge - Free Premium Custom Barcode & QR Designer");

    // Hide menu bar to make the application look like a premium native product
    win.setMenuBarVisibility(false);

    // Check startup argv once page finished loading
    win.webContents.on('did-finish-load', () => {
        const filePath = process.argv.find(arg => typeof arg === 'string' && arg.toLowerCase().endsWith('.sfd'));
        if (filePath) {
            loadFileFromPath(filePath);
        }
    });
}

// Global IPC event listeners
ipcMain.handle('get-app-version', () => {
    return app.getVersion();
});

ipcMain.handle('get-printers', async (event) => {
    return await event.sender.getPrintersAsync();
});

function handlePrintJob(webContents, options, callback) {
    const printOptions = {
        silent: options.silent !== undefined ? options.silent : true,
        printBackground: true,
        margins: { marginType: 'none' }
    };

    if (options.printerName && typeof options.printerName === 'string' && options.printerName.trim() !== '') {
        printOptions.deviceName = options.printerName.trim();
    }

    if (options.widthMicrons && options.heightMicrons) {
        printOptions.pageSize = {
            width: Math.round(options.widthMicrons),
            height: Math.round(options.heightMicrons)
        };
    }

    webContents.print(printOptions, (success, errorType) => {
        if (!success) {
            console.error('Electron Silent Print Failed:', errorType);
            if (callback) callback({ success: false, errorType });
        } else {
            console.log('Electron Silent Print Succeeded!');
            if (callback) callback({ success: true });
        }
    });
}

ipcMain.handle('print-silent', async (event, options) => {
    return new Promise((resolve) => {
        handlePrintJob(event.sender, options || {}, resolve);
    });
});

ipcMain.on('print-silent', (event, options) => {
    handlePrintJob(event.sender, options || {});
});

// File save/open IPC operations
ipcMain.handle('save-file', async (event, { filePath, content }) => {
    try {
        if (!filePath) {
            throw new Error("No file path specified");
        }
        fs.writeFileSync(filePath, content, 'utf8');
        return { success: true, filePath };
    } catch (err) {
        console.error("Save file error:", err);
        return { success: false, error: err.message };
    }
});

ipcMain.handle('save-file-as', async (event, { defaultPath, content }) => {
    try {
        const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
            title: 'Save ScanForge Design As',
            defaultPath: defaultPath || 'scanforge-design.sfd',
            filters: [
                { name: 'ScanForge Design (*.sfd)', extensions: ['sfd'] },
                { name: 'JSON File (*.json)', extensions: ['json'] },
                { name: 'All Files (*.*)', extensions: ['*'] }
            ]
        });

        if (canceled || !filePath) {
            return { canceled: true };
        }

        fs.writeFileSync(filePath, content, 'utf8');
        return { success: true, filePath };
    } catch (err) {
        console.error("Save file as error:", err);
        return { success: false, error: err.message };
    }
});

ipcMain.handle('open-file-dialog', async (event) => {
    try {
        const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
            title: 'Open ScanForge Design or Data',
            filters: [
                { name: 'Supported Files (*.sfd, *.json, *.csv)', extensions: ['sfd', 'json', 'csv'] },
                { name: 'ScanForge Design (*.sfd)', extensions: ['sfd'] },
                { name: 'CSV Spreadsheet (*.csv)', extensions: ['csv'] },
                { name: 'All Files (*.*)', extensions: ['*'] }
            ],
            properties: ['openFile']
        });

        if (canceled || !filePaths || filePaths.length === 0) {
            return { canceled: true };
        }

        const filePath = filePaths[0];
        const content = fs.readFileSync(filePath, 'utf8');
        return { success: true, filePath, content };
    } catch (err) {
        console.error("Open file dialog error:", err);
        return { success: false, error: err.message };
    }
});

ipcMain.on('set-window-title', (event, title) => {
    if (mainWindow && typeof title === 'string') {
        mainWindow.setTitle(title);
    }
});

// Start local server to capture redirect callback
ipcMain.on('start-desktop-auth', (event) => {
    const webContents = event.sender;
    
    if (authServer) {
        authServer.close();
        authServer = null;
    }

    authServer = http.createServer((req, res) => {
        const reqUrl = url.parse(req.url, true);
        
        if (reqUrl.pathname === '/auth') {
            fs.readFile(path.join(__dirname, 'auth.html'), 'utf8', (err, data) => {
                if (err) {
                    res.writeHead(500, { 'Content-Type': 'text/plain' });
                    res.end('Internal Server Error: Could not read auth.html');
                    return;
                }
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end(data);
            });
        } else if (reqUrl.pathname === '/callback') {
            const authDataStr = reqUrl.query.authData;
            if (authDataStr) {
                try {
                    const userProfile = JSON.parse(decodeURIComponent(authDataStr));
                    
                    // Dispatch login profile back to renderer (app.js)
                    webContents.send('desktop-login-success', userProfile);
                    
                    // Send response page back to browser
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(`
                        <!DOCTYPE html>
                        <html>
                        <head>
                            <title>Authorization Success</title>
                            <style>
                                body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; color: #0f172a; text-align: center; padding: 60px 20px; }
                                .card { max-width: 440px; margin: 0 auto; background: white; padding: 40px; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0; }
                                h1 { color: #4f46e5; margin: 0 0 12px 0; font-size: 1.6rem; }
                                p { color: #475569; font-size: 0.95rem; line-height: 1.6; margin: 0 0 20px 0; }
                                .badge { display: inline-block; background: #ecfdf5; color: #059669; padding: 4px 12px; border-radius: 20px; font-size: 0.8rem; font-weight: 600; margin-bottom: 20px; }
                            </style>
                        </head>
                        <body>
                            <div class="card">
                                <div class="badge">✓ Connected</div>
                                <h1>ScanForge Desktop Authorized</h1>
                                <p>You have successfully logged in using Google. Your account settings and dynamic redirect barcodes are now synchronized.</p>
                                <p style="color: #94a3b8; font-size: 0.8rem; margin: 0;">This window will close automatically.</p>
                            </div>
                            <script>
                                setTimeout(() => {
                                    window.close();
                                }, 1500);
                            </script>
                        </body>
                        </html>
                    `);
                } catch (e) {
                    res.writeHead(400, { 'Content-Type': 'text/plain' });
                    res.end('Invalid authorization payload');
                }
            } else {
                res.writeHead(400, { 'Content-Type': 'text/plain' });
                res.end('Missing authorization data');
            }

            // Shutdown server gracefully
            setTimeout(() => {
                if (authServer) {
                    authServer.close();
                    authServer = null;
                }
            }, 2000);
        } else {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('Not Found');
        }
    });
    authServer.listen(5999, () => {
        console.log('ScanForge: Local callback redirect server listening on port 5999');
        
        // Use hosted production auth on Vercel when packaged, local auth for development
        const targetUrl = app.isPackaged
            ? 'https://barcode-designer-ecru.vercel.app/auth.html'
            : 'http://localhost:5999/auth';
        
        console.log(`ScanForge: Opening auth landing page: ${targetUrl}`);

        if (process.platform === 'win32') {
            // Launch Google Chrome in App Mode (Hides search/url bar) and bypass profile picker using default directory
            exec(`start chrome --profile-directory="Default" --app="${targetUrl}"`, (err) => {
                if (err) {
                    console.warn("ScanForge: Chrome app mode launch failed, falling back to default browser:", err);
                    shell.openExternal(targetUrl);
                }
            });
        } else {
            shell.openExternal(targetUrl);
        }
    });
});

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
