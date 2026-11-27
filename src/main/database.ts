import Database from 'better-sqlite3'
import { app } from 'electron'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'

let database: Database.Database | null = null

export function initializeDatabase(): Database.Database {
  if (database) return database

  const databasePath = join(app.getPath('userData'), 'yemeni-soft.sqlite')
  database = new Database(databasePath)
  database.pragma('journal_mode = WAL')
  database.pragma('foreign_keys = ON')

  database.exec(`
    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      address TEXT,
      phone TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS warehouses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      name TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS currencies (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      symbol TEXT NOT NULL,
      decimals INTEGER NOT NULL DEFAULT 2
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      account_type TEXT NOT NULL CHECK (account_type IN ('asset','liability','equity','revenue','expense')),
      parent_id INTEGER REFERENCES accounts(id),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS parties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      party_type TEXT NOT NULL CHECK (party_type IN ('customer','supplier','both')),
      name TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      tax_number TEXT,
      opening_balance REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT,
      unit TEXT NOT NULL DEFAULT 'قطعة',
      purchase_price REAL NOT NULL DEFAULT 0,
      sale_price REAL NOT NULL DEFAULT 0,
      reorder_level REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS stock_balances (
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity REAL NOT NULL DEFAULT 0,
      average_cost REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (warehouse_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      invoice_type TEXT NOT NULL CHECK (invoice_type IN ('sales','purchase','sales_return','purchase_return')),
      party_id INTEGER REFERENCES parties(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      currency_code TEXT NOT NULL REFERENCES currencies(code),
      invoice_date TEXT NOT NULL,
      subtotal REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      paid REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity REAL NOT NULL,
      unit_price REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      line_total REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS journal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      entry_number TEXT NOT NULL UNIQUE,
      entry_date TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'posted',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS journal_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      journal_entry_id INTEGER NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      debit REAL NOT NULL DEFAULT 0,
      credit REAL NOT NULL DEFAULT 0,
      currency_code TEXT NOT NULL REFERENCES currencies(code),
      memo TEXT
    );

    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role_id INTEGER NOT NULL REFERENCES roles(id),
      branch_id INTEGER REFERENCES branches(id),
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      pin_hash TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      resource TEXT NOT NULL,
      action TEXT NOT NULL,
      UNIQUE(role_id, resource, action)
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      action TEXT NOT NULL,
      resource TEXT NOT NULL,
      resource_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      movement_type TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit_cost REAL NOT NULL DEFAULT 0,
      reference_type TEXT,
      reference_id INTEGER,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cash_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      name TEXT NOT NULL,
      currency_code TEXT NOT NULL REFERENCES currencies(code),
      opening_balance REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS cash_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cash_account_id INTEGER NOT NULL REFERENCES cash_accounts(id),
      transaction_type TEXT NOT NULL CHECK (transaction_type IN ('receipt','payment','transfer')),
      amount REAL NOT NULL,
      transaction_date TEXT NOT NULL,
      account_id INTEGER REFERENCES accounts(id),
      party_id INTEGER REFERENCES parties(id),
      reference_type TEXT,
      reference_id INTEGER,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bank_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      name TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      account_number TEXT,
      currency_code TEXT NOT NULL REFERENCES currencies(code),
      opening_balance REAL NOT NULL DEFAULT 0,
      ledger_account_id INTEGER NOT NULL REFERENCES accounts(id),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bank_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bank_account_id INTEGER NOT NULL REFERENCES bank_accounts(id),
      transaction_type TEXT NOT NULL CHECK (transaction_type IN ('receipt','payment')),
      amount REAL NOT NULL CHECK (amount > 0),
      transaction_date TEXT NOT NULL,
      account_id INTEGER REFERENCES accounts(id),
      reference_type TEXT,
      reference_id INTEGER,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fund_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_type TEXT NOT NULL CHECK (source_type IN ('cash','bank')),
      source_id INTEGER NOT NULL,
      destination_type TEXT NOT NULL CHECK (destination_type IN ('cash','bank')),
      destination_id INTEGER NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      fee REAL NOT NULL DEFAULT 0 CHECK (fee >= 0),
      currency_code TEXT NOT NULL REFERENCES currencies(code),
      transaction_date TEXT NOT NULL,
      journal_entry_id INTEGER NOT NULL REFERENCES journal_entries(id),
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS purchase_invoice_imports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT NOT NULL,
      extracted_text TEXT NOT NULL,
      extracted_data_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'review' CHECK (status IN ('review','approved')),
      invoice_id INTEGER REFERENCES invoices(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `)

  seedDatabase(database)
  return database
}

function seedDatabase(db: Database.Database): void {
  const seed = db.transaction(() => {
    db.prepare(`
      INSERT INTO currencies(code, name, symbol, decimals)
      SELECT 'YER', 'ريال يمني', 'ر.ي', 2
      WHERE NOT EXISTS (SELECT 1 FROM currencies WHERE code = 'YER')
    `).run()
    db.prepare(`
      INSERT INTO currencies(code, name, symbol, decimals)
      SELECT 'SAR', 'ريال سعودي', 'ر.س', 2
      WHERE NOT EXISTS (SELECT 1 FROM currencies WHERE code = 'SAR')
    `).run()

    db.prepare(`
      INSERT INTO branches(name, address, phone)
      SELECT 'المقر الرئيسي', '', ''
      WHERE NOT EXISTS (SELECT 1 FROM branches)
    `).run()
    const branch = db.prepare('SELECT id FROM branches ORDER BY id LIMIT 1').get() as { id: number }
    db.prepare(`
      INSERT INTO warehouses(branch_id, name)
      SELECT ?, 'المخزن الرئيسي'
      WHERE NOT EXISTS (SELECT 1 FROM warehouses WHERE branch_id = ?)
    `).run(branch.id, branch.id)

    const accountSeed = [
      ['1000', 'الأصول', 'asset', null],
      ['1100', 'النقدية والصناديق', 'asset', '1000'],
      ['1200', 'العملاء', 'asset', '1000'],
      ['1300', 'المخزون', 'asset', '1000'],
      ['2000', 'الخصوم', 'liability', null],
      ['2100', 'الموردون', 'liability', '2000'],
      ['3000', 'حقوق الملكية', 'equity', null],
      ['4000', 'الإيرادات', 'revenue', null],
      ['4100', 'مبيعات', 'revenue', '4000'],
      ['4200', 'مرتجعات ومسموحات المبيعات', 'revenue', '4000'],
      ['5000', 'المصروفات', 'expense', null],
      ['5100', 'تكلفة المبيعات', 'expense', '5000'],
      ['5200', 'عمولات بنكية وحوالات', 'expense', '5000']
    ] as Array<[string, string, string, string | null]>

    for (const [code, name, accountType, parentCode] of accountSeed) {
      let parentId: number | null = null
      if (parentCode) {
        const parent = db.prepare('SELECT id FROM accounts WHERE code = ?').get(parentCode) as { id: number } | undefined
        parentId = parent?.id ?? null
      }
      db.prepare(`
        INSERT INTO accounts(code, name, account_type, parent_id)
        SELECT ?, ?, ?, ?
        WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE code = ?)
      `).run(code, name, accountType, parentId, code)
    }

    db.prepare(`
      INSERT INTO roles(name, description)
      SELECT 'مدير النظام', 'صلاحيات كاملة'
      WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'مدير النظام')
    `).run()

    const role = db.prepare('SELECT id FROM roles WHERE name = ?').get('مدير النظام') as { id: number }
    db.prepare(`
      INSERT INTO users(role_id, branch_id, username, display_name, active)
      SELECT ?, ?, 'admin', 'مدير النظام', 1
      WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'admin')
    `).run(role.id, branch.id)

    db.prepare(`
      INSERT INTO cash_accounts(branch_id, name, currency_code, opening_balance)
      SELECT ?, 'الصندوق الرئيسي', 'YER', 0
      WHERE NOT EXISTS (SELECT 1 FROM cash_accounts WHERE branch_id = ?)
    `).run(branch.id, branch.id)

    db.prepare(`
      INSERT INTO permissions(role_id, resource, action)
      SELECT ?, resource, action FROM (
        SELECT 'dashboard' AS resource UNION ALL SELECT 'accounts' UNION ALL
        SELECT 'parties' UNION ALL SELECT 'inventory' UNION ALL SELECT 'invoices' UNION ALL
        SELECT 'cash' UNION ALL SELECT 'reports' UNION ALL SELECT 'users' UNION ALL SELECT 'backup'
      ) resources
      CROSS JOIN (SELECT 'read' AS action UNION ALL SELECT 'write') actions
      WHERE NOT EXISTS (
        SELECT 1 FROM permissions WHERE role_id = ? AND resource = resources.resource AND action = actions.action
      )
    `).run(role.id, role.id)
  })

  seed()
}

type JournalLineInput = {
  accountId: number
  debit: number
  credit: number
  currencyCode: string
  memo?: string
}

function createJournalEntry(
  db: Database.Database,
  input: { branchId: number; entryDate: string; description: string; lines: JournalLineInput[] }
): number {
  const debit = input.lines.reduce((sum, line) => sum + line.debit, 0)
  const credit = input.lines.reduce((sum, line) => sum + line.credit, 0)
  if (input.lines.length < 2 || Math.abs(debit - credit) > 0.00001) {
    throw new Error('القيد المحاسبي غير متوازن')
  }
  const entryNumber = `JE-${Date.now()}-${randomUUID().slice(0, 8)}`
  const result = db.prepare(
    'INSERT INTO journal_entries(branch_id, entry_number, entry_date, description, status) VALUES (?, ?, ?, ?, \'posted\')'
  ).run(input.branchId, entryNumber, input.entryDate, input.description)
  const entryId = Number(result.lastInsertRowid)
  const insertLine = db.prepare(`
    INSERT INTO journal_lines(journal_entry_id, account_id, debit, credit, currency_code, memo)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  input.lines.forEach((line) => insertLine.run(
    entryId, line.accountId, line.debit, line.credit, line.currencyCode, line.memo ?? ''
  ))
  return entryId
}

export function getDashboardData(): {
  branchCount: number
  warehouseCount: number
  partyCount: number
  productCount: number
  salesTotal: number
  purchaseTotal: number
  salesByDay: unknown[]
  purchaseByDay: unknown[]
  lowStock: unknown[]
} {
  const db = initializeDatabase()
  return {
    branchCount: (db.prepare('SELECT COUNT(*) AS count FROM branches').get() as { count: number }).count,
    warehouseCount: (db.prepare('SELECT COUNT(*) AS count FROM warehouses').get() as { count: number }).count,
    partyCount: (db.prepare('SELECT COUNT(*) AS count FROM parties').get() as { count: number }).count,
    productCount: (db.prepare('SELECT COUNT(*) AS count FROM products').get() as { count: number }).count,
    salesTotal: (db.prepare("SELECT COALESCE(SUM(total), 0) AS total FROM invoices WHERE invoice_type = 'sales'").get() as { total: number }).total,
    purchaseTotal: (db.prepare("SELECT COALESCE(SUM(total), 0) AS total FROM invoices WHERE invoice_type = 'purchase'").get() as { total: number }).total,
    salesByDay: db.prepare(
      `SELECT invoice_date AS date, COALESCE(SUM(total), 0) AS total
       FROM invoices WHERE invoice_type = 'sales'
       GROUP BY invoice_date ORDER BY invoice_date DESC LIMIT 12`
    ).all(),
    purchaseByDay: db.prepare(
      `SELECT invoice_date AS date, COALESCE(SUM(total), 0) AS total
       FROM invoices WHERE invoice_type = 'purchase'
       GROUP BY invoice_date ORDER BY invoice_date DESC LIMIT 12`
    ).all(),
    lowStock: db.prepare(
      `SELECT p.sku, p.name, p.reorder_level AS reorderLevel, COALESCE(SUM(sb.quantity), 0) AS quantity
       FROM products p LEFT JOIN stock_balances sb ON sb.product_id = p.id
       WHERE p.active = 1 GROUP BY p.id HAVING quantity <= p.reorder_level`
    ).all()
  }
}

export type PartyInput = {
    partyType: 'customer' | 'supplier' | 'both'
    name: string
    phone?: string
    address?: string
    taxNumber?: string
    openingBalance?: number
  }

  export type ProductInput = {
    sku: string
    name: string
    category?: string
    unit?: string
    purchasePrice?: number
    salePrice?: number
    reorderLevel?: number
  }

  export type InvoiceInput = {
    invoiceType: 'sales' | 'purchase' | 'sales_return' | 'purchase_return'
    partyId?: number
    branchId?: number
    warehouseId?: number
    currencyCode?: string
    invoiceDate: string
    paid?: number
    cashAccountId?: number
    notes?: string
    items: Array<{ productId: number; quantity: number; unitPrice: number; discount?: number }>
  }

  export function listAccounts(): Array<{ id: number; code: string; name: string; accountType: string; parentId: number | null }> {
    return initializeDatabase().prepare(
      'SELECT id, code, name, account_type AS accountType, parent_id AS parentId FROM accounts WHERE active = 1 ORDER BY code'
    ).all() as Array<{ id: number; code: string; name: string; accountType: string; parentId: number | null }>
  }

  export function saveAccount(input: { code: string; name: string; accountType: string; parentId?: number }): number {
    const db = initializeDatabase()
    const result = db.prepare(
      'INSERT INTO accounts(code, name, account_type, parent_id) VALUES (?, ?, ?, ?) ON CONFLICT(code) DO UPDATE SET name = excluded.name, account_type = excluded.account_type, parent_id = excluded.parent_id'
    ).run(input.code.trim(), input.name.trim(), input.accountType, input.parentId ?? null)
    return Number(result.lastInsertRowid)
  }

  export function listParties(): unknown[] {
    return initializeDatabase().prepare(
      `SELECT id, party_type AS partyType, name, phone, address, tax_number AS taxNumber,
        opening_balance AS openingBalance, active FROM parties ORDER BY id DESC`
    ).all()
  }

  export function saveParty(input: PartyInput): number {
    const db = initializeDatabase()
    const result = db.prepare(
      `INSERT INTO parties(party_type, name, phone, address, tax_number, opening_balance)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(input.partyType, input.name.trim(), input.phone ?? '', input.address ?? '', input.taxNumber ?? '', input.openingBalance ?? 0)
    return Number(result.lastInsertRowid)
  }

  export function listProducts(): unknown[] {
    const db = initializeDatabase()
    return db.prepare(
      `SELECT p.id, p.sku, p.name, p.category, p.unit, p.purchase_price AS purchasePrice,
        p.sale_price AS salePrice, p.reorder_level AS reorderLevel, p.active,
        COALESCE(SUM(sb.quantity), 0) AS quantity
       FROM products p
       LEFT JOIN stock_balances sb ON sb.product_id = p.id
       WHERE p.active = 1
       GROUP BY p.id
       ORDER BY p.id DESC`
    ).all()
  }

  export function saveProduct(input: ProductInput): number {
    const db = initializeDatabase()
    const result = db.prepare(
      `INSERT INTO products(sku, name, category, unit, purchase_price, sale_price, reorder_level)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(input.sku.trim(), input.name.trim(), input.category ?? '', input.unit ?? 'قطعة',
      input.purchasePrice ?? 0, input.salePrice ?? 0, input.reorderLevel ?? 0)
    return Number(result.lastInsertRowid)
  }

  export function saveStockAdjustment(input: {
    warehouseId: number
    productId: number
    direction: 'in' | 'out'
    quantity: number
    unitCost?: number
    notes?: string
  }): number {
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) throw new Error('الكمية يجب أن تكون أكبر من صفر')
    if (input.direction === 'in' && (!Number.isFinite(input.unitCost ?? 0) || (input.unitCost ?? 0) < 0)) {
      throw new Error('تكلفة الوحدة غير صالحة')
    }

    const db = initializeDatabase()
    return db.transaction(() => {
      const warehouse = db.prepare('SELECT branch_id AS branchId FROM warehouses WHERE id = ? AND active = 1')
        .get(input.warehouseId) as { branchId: number } | undefined
      const product = db.prepare('SELECT id FROM products WHERE id = ? AND active = 1')
        .get(input.productId) as { id: number } | undefined
      if (!warehouse || !product) throw new Error('الصنف أو المخزن غير موجود أو غير نشط')
      const current = db.prepare(
        'SELECT quantity, average_cost AS averageCost FROM stock_balances WHERE warehouse_id = ? AND product_id = ?'
      ).get(input.warehouseId, input.productId) as { quantity: number; averageCost: number } | undefined
      const balance = current?.quantity ?? 0
      if (input.direction === 'out' && balance < input.quantity) throw new Error('الرصيد غير كافٍ للصرف')

      const unitCost = input.direction === 'in' ? input.unitCost ?? 0 : current?.averageCost ?? 0
      const newQuantity = balance + (input.direction === 'in' ? input.quantity : -input.quantity)
      const averageCost = input.direction === 'in' && newQuantity > 0
        ? ((balance * (current?.averageCost ?? 0)) + input.quantity * unitCost) / newQuantity
        : current?.averageCost ?? 0
      db.prepare(`
        INSERT INTO stock_balances(warehouse_id, product_id, quantity, average_cost)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(warehouse_id, product_id) DO UPDATE SET quantity = excluded.quantity, average_cost = excluded.average_cost
      `).run(input.warehouseId, input.productId, newQuantity, averageCost)
      const result = db.prepare(`
        INSERT INTO stock_movements(warehouse_id, product_id, movement_type, quantity, unit_cost, reference_type, notes)
        VALUES (?, ?, ?, ?, ?, 'adjustment', ?)
      `).run(input.warehouseId, input.productId, input.direction, input.quantity, unitCost, input.notes ?? '')
      const value = input.quantity * unitCost
      if (value > 0) {
        const inventory = db.prepare('SELECT id FROM accounts WHERE code = \'1300\'').get() as { id: number }
        const offset = db.prepare('SELECT id FROM accounts WHERE code = ?').get(input.direction === 'in' ? '3000' : '5100') as { id: number }
        createJournalEntry(db, {
          branchId: warehouse.branchId,
          entryDate: new Date().toISOString().slice(0, 10),
          description: `تسوية مخزون: ${input.notes?.trim() || 'تعديل كمية'}`,
          lines: input.direction === 'in'
            ? [
                { accountId: inventory.id, debit: value, credit: 0, currencyCode: 'YER' },
                { accountId: offset.id, debit: 0, credit: value, currencyCode: 'YER' }
              ]
            : [
                { accountId: offset.id, debit: value, credit: 0, currencyCode: 'YER' },
                { accountId: inventory.id, debit: 0, credit: value, currencyCode: 'YER' }
              ]
        })
      }
      return Number(result.lastInsertRowid)
    })()
  }

  export function listStockMovements(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT sm.id, sm.created_at AS createdAt, sm.movement_type AS movementType, sm.quantity,
        sm.unit_cost AS unitCost, sm.reference_type AS referenceType, sm.notes,
        p.sku, p.name AS productName, w.name AS warehouseName
      FROM stock_movements sm
      JOIN products p ON p.id = sm.product_id
      JOIN warehouses w ON w.id = sm.warehouse_id
      ORDER BY sm.id DESC LIMIT 100
    `).all()
  }

  export function listWarehouses(): unknown[] {
    return initializeDatabase().prepare(
      `SELECT w.id, w.name, w.branch_id AS branchId, b.name AS branchName
       FROM warehouses w JOIN branches b ON b.id = w.branch_id WHERE w.active = 1 ORDER BY w.id`
    ).all()
  }

  export function listInvoices(): unknown[] {
    return initializeDatabase().prepare(
      `SELECT i.id, i.invoice_number AS invoiceNumber, i.invoice_type AS invoiceType,
        i.invoice_date AS invoiceDate, i.total, i.paid, i.status, i.currency_code AS currencyCode,
        COALESCE(p.name, 'عميل نقدي') AS partyName
       FROM invoices i LEFT JOIN parties p ON p.id = i.party_id
       ORDER BY i.id DESC`
    ).all()
  }

  export function saveInvoice(input: InvoiceInput): number {
    if (!['sales', 'purchase', 'sales_return', 'purchase_return'].includes(input.invoiceType)) {
      throw new Error('نوع الفاتورة غير معروف')
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.invoiceDate)) throw new Error('تاريخ الفاتورة غير صالح')
    if (!input.items.length) throw new Error('يجب إضافة صنف واحد على الأقل')
    if (input.items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0 ||
      !Number.isFinite(item.unitPrice) || item.unitPrice < 0 ||
      !Number.isFinite(item.discount ?? 0) || (item.discount ?? 0) < 0 ||
      (item.discount ?? 0) > item.quantity * item.unitPrice)) {
      throw new Error('الكمية والسعر غير صالحين')
    }

    const db = initializeDatabase()
    const branch = db.prepare('SELECT id FROM branches WHERE active = 1 ORDER BY id LIMIT 1').get() as { id: number }
    const warehouse = db.prepare('SELECT id FROM warehouses WHERE active = 1 ORDER BY id LIMIT 1').get() as { id: number }
    if (!branch || !warehouse) throw new Error('يجب إعداد فرع ومخزن نشطين قبل تسجيل الفواتير')
    const subtotal = input.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
    const discountTotal = input.items.reduce((sum, item) => sum + (item.discount ?? 0), 0)
    const total = subtotal - discountTotal
    if (total <= 0) throw new Error('إجمالي الفاتورة يجب أن يكون أكبر من صفر')
    const paid = input.paid ?? 0
    if (!Number.isFinite(paid) || paid < 0 || paid > total) throw new Error('المبلغ المدفوع غير صالح')

    const transaction = db.transaction(() => {
      const prefix = input.invoiceType === 'sales' ? 'INV-S' : input.invoiceType === 'purchase' ? 'INV-P' : 'INV-R'
      const invoiceNumber = `${prefix}-${Date.now()}-${randomUUID().slice(0, 8)}`
      const currencyCode = input.currencyCode ?? 'YER'
      const selectedBranch = db.prepare('SELECT id FROM branches WHERE id = ? AND active = 1')
        .get(input.branchId ?? branch.id) as { id: number } | undefined
      const selectedWarehouse = db.prepare(
        'SELECT id FROM warehouses WHERE id = ? AND branch_id = ? AND active = 1'
      ).get(input.warehouseId ?? warehouse.id, selectedBranch?.id ?? -1) as { id: number } | undefined
      if (!selectedBranch || !selectedWarehouse) throw new Error('الفرع أو المخزن المحدد غير نشط أو غير متوافق')
      const cashAccount = db.prepare(
        'SELECT id FROM cash_accounts WHERE active = 1 AND branch_id = ? AND currency_code = ? ORDER BY id LIMIT 1'
      ).get(input.branchId ?? branch.id, currencyCode) as { id: number } | undefined
      if (paid > 0 && !cashAccount) throw new Error('لا يوجد صندوق نشط للعملة والفرع المحددين')
      if (input.cashAccountId && paid > 0) {
        const selectedCash = db.prepare(
          'SELECT id FROM cash_accounts WHERE id = ? AND active = 1 AND branch_id = ? AND currency_code = ?'
        ).get(input.cashAccountId, selectedBranch.id, currencyCode) as { id: number } | undefined
        if (!selectedCash) throw new Error('الصندوق المحدد غير نشط أو عملته غير مطابقة')
      }
      const result = db.prepare(
        `INSERT INTO invoices(invoice_number, invoice_type, party_id, branch_id, warehouse_id,
          currency_code, invoice_date, subtotal, discount, total, paid, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(invoiceNumber, input.invoiceType, input.partyId ?? null, input.branchId ?? branch.id,
        input.warehouseId ?? warehouse.id, currencyCode, input.invoiceDate,
        subtotal, discountTotal, total, paid, paid === total ? 'paid' : paid > 0 ? 'partial' : 'posted', input.notes ?? '')
      const invoiceId = Number(result.lastInsertRowid)
      let costOfGoods = 0

      for (const item of input.items) {
        const discount = item.discount ?? 0
        const lineTotal = item.quantity * item.unitPrice - discount
        const stock = db.prepare(
          'SELECT quantity, average_cost AS averageCost FROM stock_balances WHERE warehouse_id = ? AND product_id = ?'
        ).get(input.warehouseId ?? warehouse.id, item.productId) as { quantity: number; averageCost: number } | undefined
        const currentQuantity = stock?.quantity ?? 0
        const currentCost = stock?.averageCost ?? 0
        const quantityIn = input.invoiceType === 'purchase' || input.invoiceType === 'sales_return'
        const quantityOut = input.invoiceType === 'sales' || input.invoiceType === 'purchase_return'
        if (quantityOut && currentQuantity < item.quantity) {
          const product = db.prepare('SELECT name FROM products WHERE id = ?').get(item.productId) as { name: string } | undefined
          throw new Error(`الرصيد غير كافٍ للصنف: ${product?.name ?? item.productId}`)
        }
        costOfGoods += quantityOut || input.invoiceType === 'sales_return' ? item.quantity * currentCost : 0

        db.prepare(
          `INSERT INTO invoice_items(invoice_id, product_id, quantity, unit_price, discount, line_total)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(invoiceId, item.productId, item.quantity, item.unitPrice, discount, lineTotal)

        const quantityChange = quantityIn ? item.quantity : -item.quantity
        const nextQuantity = currentQuantity + quantityChange
        const averageCost = quantityIn && input.invoiceType === 'purchase' && nextQuantity > 0
          ? ((currentQuantity * currentCost) + item.quantity * item.unitPrice) / nextQuantity
          : currentCost || (input.invoiceType === 'sales_return' ? item.unitPrice : 0)
        db.prepare(
          `INSERT INTO stock_balances(warehouse_id, product_id, quantity, average_cost)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(warehouse_id, product_id) DO UPDATE SET quantity = excluded.quantity, average_cost = excluded.average_cost`
        ).run(input.warehouseId ?? warehouse.id, item.productId, nextQuantity, averageCost)

        db.prepare(
          `INSERT INTO stock_movements(warehouse_id, product_id, movement_type, quantity, unit_cost, reference_type, reference_id)
           VALUES (?, ?, ?, ?, ?, 'invoice', ?)`
        ).run(input.warehouseId ?? warehouse.id, item.productId,
          quantityChange >= 0 ? 'in' : 'out', Math.abs(quantityChange),
          item.unitPrice, invoiceId)
      }

      const accountId = (code: string): number => {
        const row = db.prepare('SELECT id FROM accounts WHERE code = ?').get(code) as { id: number } | undefined
        if (!row) throw new Error(`الحساب المحاسبي ${code} غير موجود`)
        return row.id
      }
      const journalLines: Array<{ accountId: number; debit: number; credit: number; memo: string }> = []
      const addLine = (code: string, debit: number, credit: number, memo: string) => {
        if (debit > 0 || credit > 0) journalLines.push({ accountId: accountId(code), debit, credit, memo })
      }
      const cashPaid = paid
      const unpaid = total - paid
      if (input.invoiceType === 'sales') {
        addLine('1100', cashPaid, 0, 'تحصيل نقدي')
        addLine('1200', unpaid, 0, 'ذمم العملاء')
        addLine('4100', 0, total, 'إيراد مبيعات')
        addLine('5100', costOfGoods, 0, 'تكلفة البضاعة المباعة')
        addLine('1300', 0, costOfGoods, 'تخفيض المخزون')
      } else if (input.invoiceType === 'purchase') {
        addLine('1300', total, 0, 'زيادة المخزون')
        addLine('1100', 0, cashPaid, 'مدفوع نقداً')
        addLine('2100', 0, unpaid, 'ذمم الموردين')
      } else if (input.invoiceType === 'sales_return') {
        addLine('4200', total, 0, 'مرتجع مبيعات')
        addLine('1100', 0, cashPaid, 'رد نقدي')
        addLine('1200', 0, unpaid, 'تخفيض ذمم العملاء')
        addLine('1300', costOfGoods, 0, 'إعادة المخزون')
        addLine('5100', 0, costOfGoods, 'عكس تكلفة المبيعات')
      } else {
        addLine('2100', unpaid, 0, 'تخفيض ذمم الموردين')
        addLine('1100', cashPaid, 0, 'استرداد نقدي')
        addLine('1300', 0, total, 'مرتجع مشتريات')
      }
      createJournalEntry(db, {
        branchId: input.branchId ?? branch.id,
        entryDate: input.invoiceDate,
        description: `ترحيل ${invoiceNumber}`,
        lines: journalLines.map(({ accountId: id, debit, credit, memo }) => ({
          accountId: id, debit, credit, currencyCode, memo
        }))
      })
      if (cashPaid > 0 && cashAccount) {
        db.prepare(`
          INSERT INTO cash_transactions(cash_account_id, transaction_type, amount, transaction_date, account_id, party_id, reference_type, reference_id, notes)
          VALUES (?, ?, ?, ?, ?, ?, 'invoice', ?, ?)
        `).run(input.cashAccountId ?? cashAccount.id,
          input.invoiceType === 'sales' || input.invoiceType === 'purchase_return' ? 'receipt' : 'payment',
          cashPaid, input.invoiceDate, accountId(input.invoiceType === 'purchase' || input.invoiceType === 'purchase_return' ? '2100' : '1200'),
          input.partyId ?? null, invoiceId, `فاتورة ${invoiceNumber}`)
      }
      return invoiceId
    })

    return transaction()
  }

  export type PurchaseImportData = {
    supplierName: string
    invoiceNumber: string
    invoiceDate: string
    currencyCode: string
    total: number
    lines: Array<{ description: string; quantity: number; unitPrice: number }>
  }

  export function createPurchaseInvoiceImport(input: {
    fileName: string
    extractedText: string
    extractedData: PurchaseImportData
  }): number {
    if (!input.extractedText.trim()) throw new Error('لم يتم استخراج نص من الملف. قد يكون PDF مصوراً ويتطلب OCR.')
    const result = initializeDatabase().prepare(`
      INSERT INTO purchase_invoice_imports(file_name, extracted_text, extracted_data_json)
      VALUES (?, ?, ?)
    `).run(input.fileName, input.extractedText, JSON.stringify(input.extractedData))
    return Number(result.lastInsertRowid)
  }

  export function listPurchaseInvoiceImports(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT id, file_name AS fileName, extracted_text AS extractedText,
        extracted_data_json AS extractedDataJson, status, invoice_id AS invoiceId,
        created_at AS createdAt
      FROM purchase_invoice_imports ORDER BY id DESC LIMIT 50
    `).all()
  }

  export function approvePurchaseInvoiceImport(importId: number, input: InvoiceInput): number {
    if (input.invoiceType !== 'purchase') throw new Error('يجب اعتماد الاستيراد كفاتورة مشتريات')
    const db = initializeDatabase()
    return db.transaction(() => {
      const imported = db.prepare(
        'SELECT id, status FROM purchase_invoice_imports WHERE id = ?'
      ).get(importId) as { id: number; status: string } | undefined
      if (!imported) throw new Error('مسودة الاستيراد غير موجودة')
      if (imported.status !== 'review') throw new Error('تم اعتماد هذه المسودة مسبقاً')
      const invoiceId = saveInvoice(input)
      db.prepare('UPDATE purchase_invoice_imports SET status = \'approved\', invoice_id = ? WHERE id = ?')
        .run(invoiceId, importId)
      return invoiceId
    })()
  }

  export function listCashAccounts(): unknown[] {
    const db = initializeDatabase()
    return db.prepare(
      `SELECT c.id, c.name, c.currency_code AS currencyCode, c.opening_balance AS openingBalance,
        COALESCE(SUM(CASE WHEN t.transaction_type = 'receipt' THEN t.amount
                         WHEN t.transaction_type = 'payment' THEN -t.amount ELSE 0 END), 0) AS movement,
        c.opening_balance + COALESCE(SUM(CASE WHEN t.transaction_type = 'receipt' THEN t.amount
                                               WHEN t.transaction_type = 'payment' THEN -t.amount ELSE 0 END), 0) AS balance
       FROM cash_accounts c
       LEFT JOIN cash_transactions t ON t.cash_account_id = c.id
       WHERE c.active = 1 GROUP BY c.id`
    ).all()
  }

  export function listBankAccounts(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT b.id, b.name, b.bank_name AS bankName, b.account_number AS accountNumber,
        b.branch_id AS branchId, br.name AS branchName, b.currency_code AS currencyCode,
        b.opening_balance AS openingBalance, b.ledger_account_id AS ledgerAccountId,
        b.opening_balance + COALESCE(SUM(CASE WHEN t.transaction_type = 'receipt' THEN t.amount
                                              WHEN t.transaction_type = 'payment' THEN -t.amount ELSE 0 END), 0) AS balance
      FROM bank_accounts b
      JOIN branches br ON br.id = b.branch_id
      LEFT JOIN bank_transactions t ON t.bank_account_id = b.id
      WHERE b.active = 1
      GROUP BY b.id
      ORDER BY b.id DESC
    `).all()
  }

  export function saveBankAccount(input: {
    branchId?: number
    name: string
    bankName: string
    accountNumber?: string
    currencyCode: string
    openingBalance?: number
  }): number {
    const name = input.name.trim()
    const bankName = input.bankName.trim()
    const openingBalance = input.openingBalance ?? 0
    if (!name || !bankName || !Number.isFinite(openingBalance) || openingBalance < 0) {
      throw new Error('بيانات البنك أو الرصيد الافتتاحي غير صالحة')
    }
    const db = initializeDatabase()
    return db.transaction(() => {
      const branch = input.branchId
        ? db.prepare('SELECT id FROM branches WHERE id = ? AND active = 1').get(input.branchId) as { id: number } | undefined
        : db.prepare('SELECT id FROM branches WHERE active = 1 ORDER BY id LIMIT 1').get() as { id: number } | undefined
      if (!branch) throw new Error('الفرع المحدد غير موجود أو غير نشط')
      const currency = db.prepare('SELECT code FROM currencies WHERE code = ?').get(input.currencyCode)
      if (!currency) throw new Error('العملة المحددة غير معرفة')
      const parent = db.prepare('SELECT id FROM accounts WHERE code = \'1100\'').get() as { id: number } | undefined
      if (!parent) throw new Error('الحساب الأب للنقدية غير موجود')
      const ledger = db.prepare(
        'INSERT INTO accounts(code, name, account_type, parent_id) VALUES (?, ?, \'asset\', ?)'
      ).run(`BANK-${randomUUID()}`, `${bankName} - ${name}`, parent.id)
      const ledgerAccountId = Number(ledger.lastInsertRowid)
      const result = db.prepare(`
        INSERT INTO bank_accounts(branch_id, name, bank_name, account_number, currency_code, opening_balance, ledger_account_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(branch.id, name, bankName, input.accountNumber?.trim() ?? '', input.currencyCode, openingBalance, ledgerAccountId)
      if (openingBalance > 0) {
        const equity = db.prepare('SELECT id FROM accounts WHERE code = \'3000\'').get() as { id: number }
        createJournalEntry(db, {
          branchId: branch.id,
          entryDate: new Date().toISOString().slice(0, 10),
          description: `رصيد افتتاحي للبنك ${name}`,
          lines: [
            { accountId: ledgerAccountId, debit: openingBalance, credit: 0, currencyCode: input.currencyCode },
            { accountId: equity.id, debit: 0, credit: openingBalance, currencyCode: input.currencyCode }
          ]
        })
      }
      return Number(result.lastInsertRowid)
    })()
  }

  export function saveBankTransaction(input: {
    bankAccountId: number
    transactionType: 'receipt' | 'payment'
    amount: number
    transactionDate: string
    accountId: number
    notes?: string
  }): number {
    if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر')
    if (!['receipt', 'payment'].includes(input.transactionType)) throw new Error('نوع حركة البنك غير صالح')
    const db = initializeDatabase()
    return db.transaction(() => {
      const bank = db.prepare(`
        SELECT id, branch_id AS branchId, currency_code AS currencyCode, ledger_account_id AS ledgerAccountId
        FROM bank_accounts WHERE id = ? AND active = 1
      `).get(input.bankAccountId) as { id: number; branchId: number; currencyCode: string; ledgerAccountId: number } | undefined
      const counterpart = db.prepare('SELECT id FROM accounts WHERE id = ? AND active = 1')
        .get(input.accountId) as { id: number } | undefined
      if (!bank || !counterpart) throw new Error('البنك أو الحساب المقابل غير موجود أو غير نشط')
      const result = db.prepare(`
        INSERT INTO bank_transactions(bank_account_id, transaction_type, amount, transaction_date, account_id, notes)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(input.bankAccountId, input.transactionType, input.amount, input.transactionDate, input.accountId, input.notes ?? '')
      createJournalEntry(db, {
        branchId: bank.branchId,
        entryDate: input.transactionDate,
        description: input.notes?.trim() || (input.transactionType === 'receipt' ? 'إيداع بنكي' : 'سحب بنكي'),
        lines: input.transactionType === 'receipt'
          ? [
              { accountId: bank.ledgerAccountId, debit: input.amount, credit: 0, currencyCode: bank.currencyCode },
              { accountId: input.accountId, debit: 0, credit: input.amount, currencyCode: bank.currencyCode }
            ]
          : [
              { accountId: input.accountId, debit: input.amount, credit: 0, currencyCode: bank.currencyCode },
              { accountId: bank.ledgerAccountId, debit: 0, credit: input.amount, currencyCode: bank.currencyCode }
            ]
      })
      return Number(result.lastInsertRowid)
    })()
  }

  export function listBankTransactions(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT t.id, t.transaction_type AS transactionType, t.amount,
        t.transaction_date AS transactionDate, t.notes, b.bank_name AS bankName,
        b.name AS bankAccountName, b.currency_code AS currencyCode,
        a.code AS accountCode, a.name AS accountName
      FROM bank_transactions t
      JOIN bank_accounts b ON b.id = t.bank_account_id
      LEFT JOIN accounts a ON a.id = t.account_id
      ORDER BY t.id DESC LIMIT 100
    `).all()
  }

  export function listTransferAccounts(): Array<{
    key: string
    type: 'cash' | 'bank'
    id: number
    name: string
    currencyCode: string
    branchId: number
    balance: number
  }> {
    const db = initializeDatabase()
    const cash = db.prepare(`
      SELECT 'cash' AS type, c.id, c.name, c.currency_code AS currencyCode, c.branch_id AS branchId,
        c.opening_balance + COALESCE(SUM(CASE WHEN t.transaction_type = 'receipt' THEN t.amount
                                              WHEN t.transaction_type = 'payment' THEN -t.amount ELSE 0 END), 0) AS balance
      FROM cash_accounts c LEFT JOIN cash_transactions t ON t.cash_account_id = c.id
      WHERE c.active = 1 GROUP BY c.id
    `).all() as Array<{ type: 'cash'; id: number; name: string; currencyCode: string; branchId: number; balance: number }>
    const banks = db.prepare(`
      SELECT 'bank' AS type, b.id, b.name, b.currency_code AS currencyCode, b.branch_id AS branchId,
        b.opening_balance + COALESCE(SUM(CASE WHEN t.transaction_type = 'receipt' THEN t.amount
                                              WHEN t.transaction_type = 'payment' THEN -t.amount ELSE 0 END), 0) AS balance
      FROM bank_accounts b LEFT JOIN bank_transactions t ON t.bank_account_id = b.id
      WHERE b.active = 1 GROUP BY b.id
    `).all() as Array<{ type: 'bank'; id: number; name: string; currencyCode: string; branchId: number; balance: number }>
    return [...cash, ...banks].map((account) => ({ ...account, key: `${account.type}:${account.id}` }))
  }

  export function saveFundTransfer(input: {
    sourceType: 'cash' | 'bank'
    sourceId: number
    destinationType: 'cash' | 'bank'
    destinationId: number
    amount: number
    fee?: number
    transactionDate: string
    notes?: string
  }): number {
    const fee = input.fee ?? 0
    if (!['cash', 'bank'].includes(input.sourceType) || !['cash', 'bank'].includes(input.destinationType) ||
      input.sourceType === input.destinationType && input.sourceId === input.destinationId) {
      throw new Error('حسابات التحويل غير صالحة')
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0 || !Number.isFinite(fee) || fee < 0) {
      throw new Error('مبلغ الحوالة أو العمولة غير صالح')
    }
    const db = initializeDatabase()
    return db.transaction(() => {
      const getFund = (type: 'cash' | 'bank', id: number) => type === 'cash'
        ? db.prepare(`
            SELECT c.id, c.branch_id AS branchId, c.currency_code AS currencyCode,
              c.opening_balance + COALESCE(SUM(CASE WHEN t.transaction_type = 'receipt' THEN t.amount
                                                    WHEN t.transaction_type = 'payment' THEN -t.amount ELSE 0 END), 0) AS balance,
              (SELECT id FROM accounts WHERE code = '1100') AS ledgerAccountId
            FROM cash_accounts c LEFT JOIN cash_transactions t ON t.cash_account_id = c.id
            WHERE c.id = ? AND c.active = 1 GROUP BY c.id
          `).get(id) as { id: number; branchId: number; currencyCode: string; balance: number; ledgerAccountId: number } | undefined
        : db.prepare(`
            SELECT b.id, b.branch_id AS branchId, b.currency_code AS currencyCode,
              b.opening_balance + COALESCE(SUM(CASE WHEN t.transaction_type = 'receipt' THEN t.amount
                                                    WHEN t.transaction_type = 'payment' THEN -t.amount ELSE 0 END), 0) AS balance,
              b.ledger_account_id AS ledgerAccountId
            FROM bank_accounts b LEFT JOIN bank_transactions t ON t.bank_account_id = b.id
            WHERE b.id = ? AND b.active = 1 GROUP BY b.id
          `).get(id) as { id: number; branchId: number; currencyCode: string; balance: number; ledgerAccountId: number } | undefined
      const source = getFund(input.sourceType, input.sourceId)
      const destination = getFund(input.destinationType, input.destinationId)
      if (!source || !destination) throw new Error('حساب المصدر أو الوجهة غير موجود أو غير نشط')
      if (source.branchId !== destination.branchId) throw new Error('التحويل بين الفروع غير مدعوم في هذه الدفعة')
      if (source.currencyCode !== destination.currencyCode) throw new Error('يجب تطابق عملة حسابي التحويل حالياً')
      if (source.balance < input.amount + fee) throw new Error('الرصيد غير كافٍ لتغطية الحوالة والعمولة')
      const commission = db.prepare('SELECT id FROM accounts WHERE code = \'5200\'').get() as { id: number } | undefined
      if (fee > 0 && !commission) throw new Error('حساب العمولات البنكية غير موجود')

      const date = input.transactionDate

      const lines: JournalLineInput[] = [
        { accountId: destination.ledgerAccountId, debit: input.amount, credit: 0, currencyCode: source.currencyCode, memo: 'استلام حوالة' },
        { accountId: source.ledgerAccountId, debit: 0, credit: input.amount + fee, currencyCode: source.currencyCode, memo: 'إرسال حوالة' }
      ]
      if (fee > 0) lines.push({
        accountId: commission!.id, debit: fee, credit: 0, currencyCode: source.currencyCode, memo: 'عمولة حوالة'
      })
      const journalId = createJournalEntry(db, {
        branchId: source.branchId,
        entryDate: date,
        description: `حوالة ${input.sourceType}:${input.sourceId} إلى ${input.destinationType}:${input.destinationId}`,
        lines
      })
      const transfer = db.prepare(`
        INSERT INTO fund_transfers(source_type, source_id, destination_type, destination_id, amount, fee, currency_code, transaction_date, journal_entry_id, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(input.sourceType, input.sourceId, input.destinationType, input.destinationId,
        input.amount, fee, source.currencyCode, date, journalId, input.notes ?? '')
      const transferId = Number(transfer.lastInsertRowid)
      const insertCash = db.prepare(`
        INSERT INTO cash_transactions(cash_account_id, transaction_type, amount, transaction_date, reference_type, reference_id, notes)
        VALUES (?, ?, ?, ?, 'transfer', ?, ?)
      `)
      const insertBank = db.prepare(`
        INSERT INTO bank_transactions(bank_account_id, transaction_type, amount, transaction_date, reference_type, reference_id, notes)
        VALUES (?, ?, ?, ?, 'transfer', ?, ?)
      `)
      if (input.sourceType === 'cash') insertCash.run(input.sourceId, 'payment', input.amount + fee, date, transferId, input.notes ?? '')
      else insertBank.run(input.sourceId, 'payment', input.amount + fee, date, transferId, input.notes ?? '')
      if (input.destinationType === 'cash') insertCash.run(input.destinationId, 'receipt', input.amount, date, transferId, input.notes ?? '')
      else insertBank.run(input.destinationId, 'receipt', input.amount, date, transferId, input.notes ?? '')
      return transferId
    })()
  }

  export function listFundTransfers(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT t.id, t.transaction_date AS transactionDate, t.source_type AS sourceType,
        t.destination_type AS destinationType, t.amount, t.fee, t.currency_code AS currencyCode, t.notes,
        CASE WHEN t.source_type = 'cash' THEN (SELECT name FROM cash_accounts WHERE id = t.source_id)
             ELSE (SELECT name FROM bank_accounts WHERE id = t.source_id) END AS sourceName,
        CASE WHEN t.destination_type = 'cash' THEN (SELECT name FROM cash_accounts WHERE id = t.destination_id)
             ELSE (SELECT name FROM bank_accounts WHERE id = t.destination_id) END AS destinationName
      FROM fund_transfers t ORDER BY t.id DESC LIMIT 100
    `).all()
  }

  export function saveCashTransaction(input: {
    cashAccountId: number
    transactionType: 'receipt' | 'payment'
    amount: number
    transactionDate: string
    accountId: number
    partyId?: number
    notes?: string
  }): number {
    if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر')
    const db = initializeDatabase()
    return db.transaction(() => {
      const cashAccount = db.prepare(
        'SELECT id, branch_id AS branchId, currency_code AS currencyCode FROM cash_accounts WHERE id = ? AND active = 1'
      ).get(input.cashAccountId) as { id: number; branchId: number; currencyCode: string } | undefined
      if (!cashAccount) throw new Error('الصندوق غير موجود أو غير نشط')
      const counterpart = db.prepare('SELECT id FROM accounts WHERE id = ? AND active = 1').get(input.accountId) as { id: number } | undefined
      if (!counterpart) throw new Error('الحساب المقابل غير موجود أو غير نشط')
      const cashAccountId = db.prepare('SELECT id FROM accounts WHERE code = \'1100\'').get() as { id: number } | undefined
      if (!cashAccountId) throw new Error('حساب النقدية غير موجود')

      const result = db.prepare(
        `INSERT INTO cash_transactions(cash_account_id, transaction_type, amount, transaction_date, account_id, party_id, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(input.cashAccountId, input.transactionType, input.amount, input.transactionDate,
        input.accountId, input.partyId ?? null, input.notes ?? '')
      createJournalEntry(db, {
        branchId: cashAccount.branchId,
        entryDate: input.transactionDate,
        description: input.notes?.trim() || (input.transactionType === 'receipt' ? 'سند قبض' : 'سند صرف'),
        lines: input.transactionType === 'receipt'
          ? [
              { accountId: cashAccountId.id, debit: input.amount, credit: 0, currencyCode: cashAccount.currencyCode },
              { accountId: input.accountId, debit: 0, credit: input.amount, currencyCode: cashAccount.currencyCode }
            ]
          : [
              { accountId: input.accountId, debit: input.amount, credit: 0, currencyCode: cashAccount.currencyCode },
              { accountId: cashAccountId.id, debit: 0, credit: input.amount, currencyCode: cashAccount.currencyCode }
            ]
      })
      return Number(result.lastInsertRowid)
    })()
  }

  export function listCashTransactions(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT t.id, t.transaction_type AS transactionType, t.amount, t.transaction_date AS transactionDate,
        t.notes, c.name AS cashAccountName, a.code AS accountCode, a.name AS accountName,
        p.name AS partyName
      FROM cash_transactions t
      JOIN cash_accounts c ON c.id = t.cash_account_id
      LEFT JOIN accounts a ON a.id = t.account_id
      LEFT JOIN parties p ON p.id = t.party_id
      ORDER BY t.id DESC LIMIT 100
    `).all()
  }

  export function saveManualJournal(input: {
    debitAccountId: number
    creditAccountId: number
    amount: number
    entryDate: string
    description: string
    currencyCode?: string
  }): number {
    if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error('قيمة القيد يجب أن تكون أكبر من صفر')
    if (input.debitAccountId === input.creditAccountId) throw new Error('يجب اختيار حسابين مختلفين')
    const db = initializeDatabase()
    const branch = db.prepare('SELECT id FROM branches WHERE active = 1 ORDER BY id LIMIT 1').get() as { id: number } | undefined
    if (!branch) throw new Error('لا يوجد فرع نشط')
    return db.transaction(() => createJournalEntry(db, {
      branchId: branch.id,
      entryDate: input.entryDate,
      description: input.description.trim(),
      lines: [
        { accountId: input.debitAccountId, debit: input.amount, credit: 0, currencyCode: input.currencyCode ?? 'YER' },
        { accountId: input.creditAccountId, debit: 0, credit: input.amount, currencyCode: input.currencyCode ?? 'YER' }
      ]
    }))()
  }

  export function listRolePermissions(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT r.id AS roleId, r.name AS roleName, p.resource, p.action
      FROM roles r LEFT JOIN permissions p ON p.role_id = r.id
      ORDER BY r.id, p.resource, p.action
    `).all()
  }

  export function saveRolePermissions(input: { roleId: number; permissions: Array<{ resource: string; action: string }> }): void {
    const allowedResources = new Set(['dashboard', 'accounts', 'parties', 'inventory', 'invoices', 'cash', 'reports', 'users', 'backup'])
    const role = initializeDatabase().prepare('SELECT id FROM roles WHERE id = ?').get(input.roleId) as { id: number } | undefined
    if (!role) throw new Error('الدور المحدد غير موجود')
    if (input.permissions.some(({ resource, action }) => !allowedResources.has(resource) || !['read', 'write'].includes(action))) {
      throw new Error('صلاحية غير معروفة')
    }
    const db = initializeDatabase()
    db.transaction(() => {
      db.prepare('DELETE FROM permissions WHERE role_id = ?').run(input.roleId)
      const insert = db.prepare('INSERT INTO permissions(role_id, resource, action) VALUES (?, ?, ?)')
      input.permissions.forEach(({ resource, action }) => insert.run(input.roleId, resource, action))
    })()
  }

  export function listUsers(): unknown[] {
    return initializeDatabase().prepare(
      `SELECT u.id, u.username, u.display_name AS displayName, u.active,
        r.name AS roleName, b.name AS branchName
       FROM users u JOIN roles r ON r.id = u.role_id LEFT JOIN branches b ON b.id = u.branch_id
       ORDER BY u.id`
    ).all()
  }

  export function saveUser(input: { username: string; displayName: string; roleId?: number; branchId?: number }): number {
    const db = initializeDatabase()
    const role = db.prepare('SELECT id FROM roles ORDER BY id LIMIT 1').get() as { id: number }
    const branch = db.prepare('SELECT id FROM branches ORDER BY id LIMIT 1').get() as { id: number }
    const result = db.prepare(
      `INSERT INTO users(role_id, branch_id, username, display_name)
       VALUES (?, ?, ?, ?)`
    ).run(input.roleId ?? role.id, input.branchId ?? branch.id, input.username.trim(), input.displayName.trim())
    return Number(result.lastInsertRowid)
  }

  export function listRoles(): unknown[] {
    return initializeDatabase().prepare('SELECT id, name, description FROM roles ORDER BY id').all()
  }

  export function saveRole(input: { name: string; description?: string }): number {
    const name = input.name.trim()
    if (!name) throw new Error('اسم الدور مطلوب')
    const result = initializeDatabase().prepare(
      'INSERT INTO roles(name, description) VALUES (?, ?)'
    ).run(name, input.description?.trim() ?? '')
    return Number(result.lastInsertRowid)
  }

  export function getReports(): {
    salesByDay: unknown[]
    purchaseByDay: unknown[]
    balances: unknown[]
    lowStock: unknown[]
    accountBalances: unknown[]
  } {
    const db = initializeDatabase()
    return {
      salesByDay: db.prepare(
        `SELECT invoice_date AS date, COALESCE(SUM(total), 0) AS total
         FROM invoices WHERE invoice_type = 'sales' GROUP BY invoice_date ORDER BY invoice_date DESC LIMIT 30`
      ).all(),
      purchaseByDay: db.prepare(
        `SELECT invoice_date AS date, COALESCE(SUM(total), 0) AS total
         FROM invoices WHERE invoice_type = 'purchase' GROUP BY invoice_date ORDER BY invoice_date DESC LIMIT 30`
      ).all(),
      balances: db.prepare(
        `SELECT i.invoice_type AS invoiceType, COALESCE(SUM(total-paid), 0) AS balance
         FROM invoices i GROUP BY i.invoice_type`
      ).all(),
      accountBalances: db.prepare(`
        SELECT a.code, a.name, a.account_type AS accountType, jl.currency_code AS currencyCode,
          COALESCE(SUM(jl.debit), 0) AS debit, COALESCE(SUM(jl.credit), 0) AS credit,
          COALESCE(SUM(jl.debit - jl.credit), 0) AS balance
        FROM accounts a
        JOIN journal_lines jl ON jl.account_id = a.id
        JOIN journal_entries je ON je.id = jl.journal_entry_id AND je.status = 'posted'
        WHERE a.active = 1
        GROUP BY a.id, jl.currency_code
        ORDER BY a.code, jl.currency_code
      `).all(),
      lowStock: db.prepare(
        `SELECT p.sku, p.name, p.reorder_level AS reorderLevel, COALESCE(SUM(sb.quantity), 0) AS quantity
         FROM products p LEFT JOIN stock_balances sb ON sb.product_id = p.id
         WHERE p.active = 1 GROUP BY p.id HAVING quantity <= p.reorder_level`
      ).all()
    }
  }

export function globalSearch(query: string): {
    parties: unknown[]
    products: unknown[]
    invoices: unknown[]
  } {
    const db = initializeDatabase()
    const term = `%${query.trim()}%`
    return {
      parties: db.prepare(
        `SELECT id, name, phone, party_type AS partyType FROM parties
         WHERE name LIKE ? OR phone LIKE ? OR address LIKE ? LIMIT 20`
      ).all(term, term, term),
      products: db.prepare(
        `SELECT id, sku, name, sale_price AS salePrice FROM products
         WHERE sku LIKE ? OR name LIKE ? OR category LIKE ? LIMIT 20`
      ).all(term, term, term),
      invoices: db.prepare(
        `SELECT id, invoice_number AS invoiceNumber, invoice_type AS invoiceType, total
         FROM invoices WHERE invoice_number LIKE ? LIMIT 20`
      ).all(term)
    }
  }
