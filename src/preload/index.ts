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
  currenciesList: (): Promise<unknown[]> => ipcRenderer.invoke('currencies:list'),
  exchangeRateSave: (input: unknown): Promise<void> => ipcRenderer.invoke('currencies:rate:save', input),
  branchesList: (): Promise<unknown[]> => ipcRenderer.invoke('branches:list'),
  branchSave: (input: unknown): Promise<number> => ipcRenderer.invoke('branches:save', input),
  fuelList: (): Promise<unknown[]> => ipcRenderer.invoke('fuel:list'),
  fuelTankSave: (input: unknown): Promise<number> => ipcRenderer.invoke('fuel:tank:save', input),
  fuelPumpSave: (input: unknown): Promise<number> => ipcRenderer.invoke('fuel:pump:save', input),
  fuelSaleSave: (input: unknown): Promise<number> => ipcRenderer.invoke('fuel:sale:save', input),
  fuelCountsList: (): Promise<unknown[]> => ipcRenderer.invoke('fuel:counts:list'),
  manufacturingRecipesList: (): Promise<unknown[]> => ipcRenderer.invoke('manufacturing:recipes:list'),
  manufacturingRecipeSave: (input: unknown): Promise<number> => ipcRenderer.invoke('manufacturing:recipe:save', input),
  productionOrderComplete: (input: unknown): Promise<number> => ipcRenderer.invoke('manufacturing:order:complete', input),
  productionOrdersList: (): Promise<unknown[]> => ipcRenderer.invoke('manufacturing:orders:list'),
  retailVariantsList: (): Promise<unknown[]> => ipcRenderer.invoke('retail:variants:list'),
  retailVariantSave: (input: unknown): Promise<number> => ipcRenderer.invoke('retail:variant:save', input),
  retailWastageSave: (input: unknown): Promise<number> => ipcRenderer.invoke('retail:wastage:save', input),
  retailWastageList: (): Promise<unknown[]> => ipcRenderer.invoke('retail:wastage:list'),
  hospitalityTablesList: (): Promise<unknown[]> => ipcRenderer.invoke('hospitality:tables:list'),
  hospitalityTableSave: (input: unknown): Promise<number> => ipcRenderer.invoke('hospitality:table:save', input),
  hospitalityOrderOpen: (input: unknown): Promise<number> => ipcRenderer.invoke('hospitality:order:open', input),
  hospitalityOrderItemAdd: (input: unknown): Promise<void> => ipcRenderer.invoke('hospitality:order:item:add', input),
  hospitalityOrderClose: (input: unknown): Promise<number> => ipcRenderer.invoke('hospitality:order:close', input),
  hotelRoomsList: (): Promise<unknown[]> => ipcRenderer.invoke('hospitality:rooms:list'),
  hotelRoomSave: (input: unknown): Promise<number> => ipcRenderer.invoke('hospitality:room:save', input),
  hotelReservationSave: (input: unknown): Promise<number> => ipcRenderer.invoke('hospitality:reservation:save', input),
  hotelReservationsList: (): Promise<unknown[]> => ipcRenderer.invoke('hospitality:reservations:list'),
  hotelCheckout: (input: unknown): Promise<number> => ipcRenderer.invoke('hospitality:reservation:checkout', input),
  medicalPatientsList: (): Promise<unknown[]> => ipcRenderer.invoke('medical:patients:list'),
  medicalPatientSave: (input: unknown): Promise<number> => ipcRenderer.invoke('medical:patient:save', input),
  medicalAppointmentsList: (): Promise<unknown[]> => ipcRenderer.invoke('medical:appointments:list'),
  medicalAppointmentSave: (input: unknown): Promise<number> => ipcRenderer.invoke('medical:appointment:save', input),
  medicalServicesList: (): Promise<unknown[]> => ipcRenderer.invoke('medical:services:list'),
  medicalServiceSave: (input: unknown): Promise<number> => ipcRenderer.invoke('medical:service:save', input),
  medicalEncounterSave: (input: unknown): Promise<number> => ipcRenderer.invoke('medical:encounter:save', input),
  dentalPlansList: (): Promise<unknown[]> => ipcRenderer.invoke('medical:dental:plans:list'),
  dentalPlanSave: (input: unknown): Promise<number> => ipcRenderer.invoke('medical:dental:plan:save', input),
  dentalSessionComplete: (input: unknown): Promise<number> => ipcRenderer.invoke('medical:dental:session:complete', input),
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
