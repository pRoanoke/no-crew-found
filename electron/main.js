
const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('path');

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    backgroundColor: '#0f172a',
    title: "NO CREW FOUND",
    frame: false, // Borderless
    fullscreen: true, // Default to fullscreen
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js') 
    },
  });

  // Remove menu bar for immersive game feel
  mainWindow.setMenuBarVisibility(false);

  // In development, load from Vite dev server
  // In production, load from the dist folder
  const isDev = !app.isPackaged;

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    // mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Open external links (docs, etc) in browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // IPC Handlers
  ipcMain.handle('set-fullscreen', (event, flag) => {
    if (flag) {
      mainWindow.setFullScreen(true);
    } else {
      mainWindow.setFullScreen(false);
      mainWindow.maximize();
    }
  });

  ipcMain.handle('get-fullscreen', () => {
    return mainWindow.isFullScreen();
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});
