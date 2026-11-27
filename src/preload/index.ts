import { contextBridge, ipcRenderer } from 'electron'

export interface AppInfo {
  name: string
  version: string
  platform: NodeJS.Platform
}

contextBridge.exposeInMainWorld('desktop', {
  getInfo: (): Promise<AppInfo> => ipcRenderer.invoke('app:getInfo'),
  getDashboardData: (): Promise<{
    branchCount: number
    warehouseCount: number
    partyCount: number
    productCount: number
    salesTotal: number
    purchaseTotal: number
    salesByDay: Array<{ date: string; total: number }>
    purchaseByDay: Array<{ date: string; total: number }>
    lowStock: Array<{ sku: string; name: string; reorderLevel: number; quantity: number }>
  }> => ipcRenderer.invoke('dashboard:getData'),
  accountsList: (): Promise<unknown[]> => ipcRenderer.invoke('accounts:list'),
  accountsSave: (input: unknown): Promise<number> => ipcRenderer.invoke('accounts:save', input),
  partiesList: (): Promise<unknown[]> => ipcRenderer.invoke('parties:list'),
  partiesSave: (input: unknown): Promise<number> => ipcRenderer.invoke('parties:save', input),
  productsList: (): Promise<unknown[]> => ipcRenderer.invoke('products:list'),
  productsSave: (input: unknown): Promise<number> => ipcRenderer.invoke('products:save', input),
  inventoryAdjust: (input: unknown): Promise<number> => ipcRenderer.invoke('inventory:adjust', input),
  inventoryMovements: (): Promise<unknown[]> => ipcRenderer.invoke('inventory:movements'),
  warehousesList: (): Promise<unknown[]> => ipcRenderer.invoke('warehouses:list'),
  invoicesList: (): Promise<unknown[]> => ipcRenderer.invoke('invoices:list'),
  invoicesSave: (input: unknown): Promise<number> => ipcRenderer.invoke('invoices:save', input),
  cashList: (): Promise<unknown[]> => ipcRenderer.invoke('cash:list'),
  cashSave: (input: unknown): Promise<number> => ipcRenderer.invoke('cash:save', input),
  cashTransactions: (): Promise<unknown[]> => ipcRenderer.invoke('cash:transactions'),
  banksList: (): Promise<unknown[]> => ipcRenderer.invoke('banks:list'),
  bankTransactions: (): Promise<unknown[]> => ipcRenderer.invoke('banks:transactions'),
  banksSave: (input: unknown): Promise<number> => ipcRenderer.invoke('banks:save', input),
  bankTransactionSave: (input: unknown): Promise<number> => ipcRenderer.invoke('banks:transaction', input),
  fundsList: (): Promise<unknown[]> => ipcRenderer.invoke('funds:list'),
  fundTransferSave: (input: unknown): Promise<number> => ipcRenderer.invoke('funds:transfer', input),
  fundTransfersList: (): Promise<unknown[]> => ipcRenderer.invoke('funds:transfers'),
  journalSave: (input: unknown): Promise<number> => ipcRenderer.invoke('journal:save', input),
  usersList: (): Promise<unknown[]> => ipcRenderer.invoke('users:list'),
  usersSave: (input: unknown): Promise<number> => ipcRenderer.invoke('users:save', input),
  rolesList: (): Promise<unknown[]> => ipcRenderer.invoke('roles:list'),
  rolesSave: (input: unknown): Promise<number> => ipcRenderer.invoke('roles:save', input),
  rolePermissionsList: (): Promise<unknown[]> => ipcRenderer.invoke('roles:permissions'),
  rolePermissionsSave: (input: unknown): Promise<void> => ipcRenderer.invoke('roles:permissions:save', input),
  reportsGet: (): Promise<unknown> => ipcRenderer.invoke('reports:get'),
  purchaseImportsList: (): Promise<unknown[]> => ipcRenderer.invoke('purchase-imports:list'),
  purchaseImportPdf: (): Promise<unknown> => ipcRenderer.invoke('purchase-imports:open-pdf'),
  purchaseImportApprove: (input: unknown): Promise<number> => ipcRenderer.invoke('purchase-imports:approve', input),
  searchGlobal: (query: string): Promise<unknown> => ipcRenderer.invoke('search:global', query),
  backupCreate: (destination?: string): Promise<string> => ipcRenderer.invoke('backup:create', destination)
})
