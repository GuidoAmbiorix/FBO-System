import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { initDB } from './db'
import { registerHandlers } from './ipc-handlers'
import { registerLicenseHandlers } from './license-ipc'
import { checkLicense, heartbeat } from './license'
import { setCurrentLicenseMode, currentLicenseMode } from './license-state'

function createMainWindow(): BrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    frame: true,
    backgroundColor: '#070C18',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}

function createActivationWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 440,
    height: 640,
    resizable: false,
    show: false,
    autoHideMenuBar: true,
    frame: true,
    center: true,
    backgroundColor: '#0a0f1e',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  win.on('ready-to-show', () => {
    win.show()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#/activation`)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), { hash: '/activation' })
  }

  return win
}

export { createMainWindow, createActivationWindow }

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.fbatrack.app')
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  const db = initDB()
  registerHandlers(db)
  registerLicenseHandlers(db)

  // Check license before showing any window
  const licenseMode = await checkLicense(db)
  setCurrentLicenseMode(licenseMode)

  // Fire heartbeat in background — no await
  heartbeat(db)

  let mainWin: BrowserWindow | null = null

  if (licenseMode.mode === 'active' || licenseMode.mode === 'trial') {
    mainWin = createMainWindow()
  } else {
    createActivationWindow()
  }

  // Re-validate license on window focus + every 30 min
  let lastCheck = Date.now()
  const MIN_CHECK_INTERVAL = 60 * 1000 // don't re-check more than once per minute

  async function revalidate() {
    if (Date.now() - lastCheck < MIN_CHECK_INTERVAL) return
    lastCheck = Date.now()
    const mode = await checkLicense(db)
    setCurrentLicenseMode(mode)
    if (mode.mode !== 'active' && mode.mode !== 'trial') {
      const wins = BrowserWindow.getAllWindows()
      const hasMain = wins.some(w => {
        try { return !w.webContents.getURL().includes('activation') } catch { return false }
      })
      if (hasMain) {
        createActivationWindow()
        wins.forEach(w => w.close())
      }
    }
  }

  app.on('browser-window-focus', () => { revalidate() })
  setInterval(() => { revalidate() }, 30 * 60 * 1000)

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) {
      if (currentLicenseMode?.mode === 'active' || currentLicenseMode?.mode === 'trial') {
        createMainWindow()
      } else {
        createActivationWindow()
      }
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
