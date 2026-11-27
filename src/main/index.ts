import { app, BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from 'electron'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { copyFileSync } from 'node:fs'
import { PDFParse } from 'pdf-parse'
import { createWorker } from 'tesseract.js'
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
  saveRole,
  listBankAccounts,
  listBankTransactions,
  saveBankAccount,
  saveBankTransaction,
  listTransferAccounts,
  saveFundTransfer,
  listFundTransfers,
  createPurchaseInvoiceImport,
  listPurchaseInvoiceImports,
  approvePurchaseInvoiceImport,
  type PurchaseImportData,
  listCurrencies,
  saveExchangeRate,
  listBranches,
  saveBranch,
  listFuelAssets,
  saveFuelTank,
  addFuelPump,
  recordFuelSale,
  listFuelCounts,
  saveManufacturingRecipe,
  listManufacturingRecipes,
  completeProductionOrder,
  listProductionOrders,
  listRetailVariants,
  saveRetailVariant,
  recordRetailWastage,
  listRetailWastage,
  createHospitalityTable,
  listHospitalityTables,
  openHospitalityOrder,
  addHospitalityOrderItem,
  closeHospitalityOrder,
  saveHotelRoom,
  listHotelRooms,
  bookHotelRoom,
  listHotelReservations,
  checkoutHotelRoom,
  createMedicalPatient,
  listMedicalPatients,
  createMedicalAppointment,
  listMedicalAppointments,
  saveMedicalService,
  listMedicalServices,
  recordMedicalEncounter,
  createDentalPlan,
  listDentalPlans,
  completeDentalSession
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

function normalizeDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
}

function parsePurchaseInvoiceText(text: string): PurchaseImportData {
  const normalized = normalizeDigits(text).replace(/\u200f|\u200e/g, '')
  const lines = normalized.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const labeled = (pattern: RegExp): string => lines.find((line) => pattern.test(line))
    ?.replace(pattern, '').replace(/^[:：\s-]+/, '').trim() ?? ''
  const dateText = normalized.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/)?.[0]
    ?? normalized.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/)?.[0]
    ?? new Date().toISOString().slice(0, 10)
  const dateParts = dateText.match(/\d+/g) ?? []
  const invoiceDate = dateParts[0]?.length === 4
    ? `${dateParts[0]}-${(dateParts[1] ?? '01').padStart(2, '0')}-${(dateParts[2] ?? '01').padStart(2, '0')}`
    : `${dateParts[2] ?? new Date().getFullYear()}-${(dateParts[1] ?? '01').padStart(2, '0')}-${(dateParts[0] ?? '01').padStart(2, '0')}`
  const numberValue = (value: string): number => {
    const parsed = Number(value.replace(/[٬,]/g, '').replace('٫', '.'))
    return Number.isFinite(parsed) ? parsed : 0
  }
  const linesData = lines.flatMap((line) => {
    const match = line.match(/^(.+?)\s+([\d٬,]+(?:[٫.]\d+)?)\s+([\d٬,]+(?:[٫.]\d+)?)(?:\s+([\d٬,]+(?:[٫.]\d+)?))?$/)
    if (!match) return []
    const description = match[1].trim()
    const quantity = numberValue(match[2])
    const unitPrice = numberValue(match[3])
    if (!description || quantity <= 0 || unitPrice < 0) return []
    return [{ description, quantity, unitPrice }]
  })
  const totalLine = lines.find((line) => /(?:grand\s*)?total|الإجمالي|الاجمالي|المجموع|الصافي/i.test(line))
  const totalNumbers = totalLine?.match(/[\d٬,]+(?:[٫.]\d+)?/g) ?? []
  const totalMatch = totalNumbers[totalNumbers.length - 1]
  const invoiceNumber = labeled(/^(?:invoice\s*(?:no|number)?|رقم\s*(?:الفاتورة|الفاتوره))\s*[:：-]?/i)
  const supplierName = labeled(/^(?:supplier|vendor|اسم\s*المورد|المورد)\s*[:：-]?/i)
  const currencyCode = /\bSAR\b|ر\.?\s*س|ريال\s*سعودي/i.test(normalized) ? 'SAR' : 'YER'
  return {
    supplierName,
    invoiceNumber,
    invoiceDate,
    currencyCode,
    total: totalMatch ? numberValue(totalMatch) : linesData.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    lines: linesData
  }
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
  ipcMain.handle('banks:list', () => listBankAccounts())
  ipcMain.handle('banks:transactions', () => listBankTransactions())
  ipcMain.handle('banks:save', (_event, input) => saveBankAccount(input))
  ipcMain.handle('banks:transaction', (_event, input) => saveBankTransaction(input))
  ipcMain.handle('funds:list', () => listTransferAccounts())
  ipcMain.handle('funds:transfer', (_event, input) => saveFundTransfer(input))
  ipcMain.handle('funds:transfers', () => listFundTransfers())
  ipcMain.handle('currencies:list', () => listCurrencies())
  ipcMain.handle('currencies:rate:save', (_event, input) => saveExchangeRate(input))
  ipcMain.handle('branches:list', () => listBranches())
  ipcMain.handle('branches:save', (_event, input) => saveBranch(input))
  ipcMain.handle('fuel:list', () => listFuelAssets())
  ipcMain.handle('fuel:tank:save', (_event, input) => saveFuelTank(input))
  ipcMain.handle('fuel:pump:save', (_event, input) => addFuelPump(input))
  ipcMain.handle('fuel:sale:save', (_event, input) => recordFuelSale(input))
  ipcMain.handle('fuel:counts:list', () => listFuelCounts())
  ipcMain.handle('manufacturing:recipes:list', () => listManufacturingRecipes())
  ipcMain.handle('manufacturing:recipe:save', (_event, input) => saveManufacturingRecipe(input))
  ipcMain.handle('manufacturing:order:complete', (_event, input) => completeProductionOrder(input))
  ipcMain.handle('manufacturing:orders:list', () => listProductionOrders())
  ipcMain.handle('retail:variants:list', () => listRetailVariants())
  ipcMain.handle('retail:variant:save', (_event, input) => saveRetailVariant(input))
  ipcMain.handle('retail:wastage:save', (_event, input) => recordRetailWastage(input))
  ipcMain.handle('retail:wastage:list', () => listRetailWastage())
  ipcMain.handle('hospitality:tables:list', () => listHospitalityTables())
  ipcMain.handle('hospitality:table:save', (_event, input) => createHospitalityTable(input))
  ipcMain.handle('hospitality:order:open', (_event, input) => openHospitalityOrder(input))
  ipcMain.handle('hospitality:order:item:add', (_event, input) => addHospitalityOrderItem(input))
  ipcMain.handle('hospitality:order:close', (_event, input) => closeHospitalityOrder(input))
  ipcMain.handle('hospitality:rooms:list', () => listHotelRooms())
  ipcMain.handle('hospitality:room:save', (_event, input) => saveHotelRoom(input))
  ipcMain.handle('hospitality:reservation:save', (_event, input) => bookHotelRoom(input))
  ipcMain.handle('hospitality:reservations:list', () => listHotelReservations())
  ipcMain.handle('hospitality:reservation:checkout', (_event, input) => checkoutHotelRoom(input))
  ipcMain.handle('medical:patients:list', () => listMedicalPatients())
  ipcMain.handle('medical:patient:save', (_event, input) => createMedicalPatient(input))
  ipcMain.handle('medical:appointments:list', () => listMedicalAppointments())
  ipcMain.handle('medical:appointment:save', (_event, input) => createMedicalAppointment(input))
  ipcMain.handle('medical:services:list', () => listMedicalServices())
  ipcMain.handle('medical:service:save', (_event, input) => saveMedicalService(input))
  ipcMain.handle('medical:encounter:save', (_event, input) => recordMedicalEncounter(input))
  ipcMain.handle('medical:dental:plans:list', () => listDentalPlans())
  ipcMain.handle('medical:dental:plan:save', (_event, input) => createDentalPlan(input))
  ipcMain.handle('medical:dental:session:complete', (_event, input) => completeDentalSession(input))
  ipcMain.handle('journal:save', (_event, input) => saveManualJournal(input))
  ipcMain.handle('users:list', () => listUsers())
  ipcMain.handle('users:save', (_event, input) => saveUser(input))
  ipcMain.handle('roles:list', () => listRoles())
  ipcMain.handle('roles:save', (_event, input) => saveRole(input))
  ipcMain.handle('roles:permissions', () => listRolePermissions())
  ipcMain.handle('roles:permissions:save', (_event, input) => saveRolePermissions(input))
  ipcMain.handle('reports:get', () => getReports())
  ipcMain.handle('purchase-imports:list', () => listPurchaseInvoiceImports())
  ipcMain.handle('purchase-imports:approve', (_event, input: { importId: number; invoice: Parameters<typeof approvePurchaseInvoiceImport>[1] }) =>
    approvePurchaseInvoiceImport(input.importId, input.invoice))
  ipcMain.handle('purchase-imports:open-pdf', async () => {
    const options: OpenDialogOptions = {
      title: 'اختيار فاتورة مشتريات PDF',
      properties: ['openFile'],
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    }
    const selection = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options)
    if (selection.canceled || !selection.filePaths[0]) return null
    const filePath = selection.filePaths[0]
    const fileStat = await stat(filePath)
    if (fileStat.size <= 0 || fileStat.size > 20 * 1024 * 1024) {
      throw new Error('حجم ملف PDF يجب أن يكون بين 1 بايت و20 ميغابايت')
    }
    const buffer = await readFile(filePath)
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('الملف المحدد ليس ملف PDF صالحاً')
    const parser = new PDFParse({ data: buffer })
    let extractedText: string
    try {
      extractedText = (await parser.getText()).text
    } finally {
      await parser.destroy()
    }
    let ocrUsed = false
    if (extractedText.replace(/\s/g, '').length < 30) {
      const imageParser = new PDFParse({ data: buffer })
      let screenshots: Awaited<ReturnType<typeof imageParser.getScreenshot>>
      try {
        screenshots = await imageParser.getScreenshot({ scale: 1.5, first: 10, imageBuffer: true, imageDataUrl: false })
      } finally {
        await imageParser.destroy()
      }
      if (screenshots.pages.length === 0) throw new Error('لم يتم العثور على صفحات قابلة للقراءة في PDF')
      const worker = await createWorker('ara+eng')
      try {
        const ocrPages: string[] = []
        for (let index = 0; index < screenshots.pages.length; index += 1) {
          const result = await worker.recognize(Buffer.from(screenshots.pages[index].data))
          ocrPages.push(`--- الصفحة ${index + 1} ---\n${result.data.text}`)
        }
        extractedText = ocrPages.join('\n')
        ocrUsed = true
      } finally {
        await worker.terminate()
      }
    }
    const extractedData = parsePurchaseInvoiceText(extractedText)
    const fileName = filePath.split(/[\\/]/).pop() || 'invoice.pdf'
    const importId = createPurchaseInvoiceImport({
      fileName,
      extractedText,
      extractedData,
      ocrUsed
    })
    return { importId, fileName, extractedData, extractedText, ocrUsed }
  })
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
