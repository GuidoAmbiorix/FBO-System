import { ipcMain, BrowserWindow } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import Database from 'better-sqlite3'
import { checkLicense, activateLicense, getMachineId, checkTrialUsed } from './license'
import { setCurrentLicenseMode } from './license-state'

export function registerLicenseHandlers(db: Database.Database): void {
  ipcMain.handle('license:check', async () => {
    return checkLicense(db)
  })

  ipcMain.handle('license:activate', async (_e, key: string) => {
    const result = await activateLicense(db, key)

    if (result.success) {
      const newMode = await checkLicense(db)
      setCurrentLicenseMode(newMode)

      // After a short delay (to allow renderer to show success), open main window
      if (newMode.mode === 'active' || newMode.mode === 'trial') {
        setTimeout(() => {
          const existingWins = BrowserWindow.getAllWindows()

          const mainWin = new BrowserWindow({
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

          mainWin.on('ready-to-show', () => mainWin.show())

          if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
            mainWin.loadURL(process.env['ELECTRON_RENDERER_URL'])
          } else {
            mainWin.loadFile(join(__dirname, '../renderer/index.html'))
          }

          // Close the activation windows
          existingWins.forEach((w) => w.close())
        }, 1500)
      }
    }

    return result
  })

  ipcMain.handle('license:get-machine-id', () => {
    return getMachineId(db)
  })

  ipcMain.handle('license:start-trial', async () => {
    const machineId = getMachineId(db)

    // Block if this machine already consumed a trial
    const alreadyUsed = await checkTrialUsed(machineId)
    if (alreadyUsed) {
      return { mode: 'expired' }
    }

    // Clear any stored license key so checkLicense falls into trial path
    db.prepare("DELETE FROM config WHERE clave IN ('license_key', 'license_status', 'last_validated')").run()
    const mode = await checkLicense(db)
    setCurrentLicenseMode(mode)

    if (mode.mode === 'trial') {
      setTimeout(() => {
        const existingWins = BrowserWindow.getAllWindows()
        const mainWin = new BrowserWindow({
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
        mainWin.on('ready-to-show', () => mainWin.show())
        if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
          mainWin.loadURL(process.env['ELECTRON_RENDERER_URL'])
        } else {
          mainWin.loadFile(join(__dirname, '../renderer/index.html'))
        }
        existingWins.forEach((w) => w.close())
      }, 800)
    }

    return mode
  })
}
