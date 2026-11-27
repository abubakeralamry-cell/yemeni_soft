import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { copyFileSync } from 'node:fs'
import {
  getDashboardData,
  initializeDatabase,
  listAccounts,
  listInvoices,
  listParties,
  listProducts,
  listWarehouses,
  saveAccount,
  saveInvoice,
  saveParty,
  saveProduct,
  listCashAccounts,
  saveCashTransaction,
  listUsers,
  saveUser,
  listRoles,
  getReports,
  globalSearch,
  saveStockAdjustment,
  listStockMovements,
  listCashTransactions,
  saveManualJournal,
  listRolePermissions,
  saveRolePermissions,
  saveRole
} from './database'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    title: 'يمن سوفت',
    backgroundColor: '#0b1220',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  initializeDatabase()

  ipcMain.handle('app:getInfo', () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform
  }))
  ipcMain.handle('dashboard:getData', () => getDashboardData())
  ipcMain.handle('accounts:list', () => listAccounts())
  ipcMain.handle('accounts:save', (_event, input) => saveAccount(input))
  ipcMain.handle('parties:list', () => listParties())
  ipcMain.handle('parties:save', (_event, input) => saveParty(input))
  ipcMain.handle('products:list', () => listProducts())
  ipcMain.handle('products:save', (_event, input) => saveProduct(input))
  ipcMain.handle('inventory:adjust', (_event, input) => saveStockAdjustment(input))
  ipcMain.handle('inventory:movements', () => listStockMovements())
  ipcMain.handle('warehouses:list', () => listWarehouses())
  ipcMain.handle('invoices:list', () => listInvoices())
  ipcMain.handle('invoices:save', (_event, input) => saveInvoice(input))
  ipcMain.handle('cash:list', () => listCashAccounts())
  ipcMain.handle('cash:save', (_event, input) => saveCashTransaction(input))
  ipcMain.handle('cash:transactions', () => listCashTransactions())
  ipcMain.handle('journal:save', (_event, input) => saveManualJournal(input))
  ipcMain.handle('users:list', () => listUsers())
  ipcMain.handle('users:save', (_event, input) => saveUser(input))
  ipcMain.handle('roles:list', () => listRoles())
  ipcMain.handle('roles:save', (_event, input) => saveRole(input))
  ipcMain.handle('roles:permissions', () => listRolePermissions())
  ipcMain.handle('roles:permissions:save', (_event, input) => saveRolePermissions(input))
  ipcMain.handle('reports:get', () => getReports())
  ipcMain.handle('search:global', (_event, query) => globalSearch(query))
  ipcMain.handle('backup:create', (_event, destination?: string) => {
    const source = join(app.getPath('userData'), 'yemeni-soft.sqlite')
    const target = destination || join(app.getPath('documents'), `yemeni-soft-${new Date().toISOString().slice(0, 10)}.sqlite`)
    copyFileSync(source, target)
    return target
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
