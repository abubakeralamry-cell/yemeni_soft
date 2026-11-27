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

    CREATE TABLE IF NOT EXISTS exchange_rates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      currency_code TEXT NOT NULL REFERENCES currencies(code),
      rate_date TEXT NOT NULL,
      rate_to_base REAL NOT NULL CHECK (rate_to_base > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(currency_code, rate_date)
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
      base_debit REAL NOT NULL DEFAULT 0,
      base_credit REAL NOT NULL DEFAULT 0,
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
      destination_currency_code TEXT,
      destination_amount REAL,
      exchange_rate REAL,
      source_branch_id INTEGER REFERENCES branches(id),
      destination_branch_id INTEGER REFERENCES branches(id),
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
      ocr_used INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'review' CHECK (status IN ('review','approved')),
      invoice_id INTEGER REFERENCES invoices(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_barcodes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      barcode TEXT NOT NULL UNIQUE,
      unit_name TEXT NOT NULL DEFAULT 'قطعة',
      unit_factor REAL NOT NULL DEFAULT 1 CHECK (unit_factor > 0),
      sale_price REAL,
      UNIQUE(product_id, unit_name)
    );

    CREATE TABLE IF NOT EXISTS fuel_tanks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      name TEXT NOT NULL,
      capacity REAL NOT NULL CHECK (capacity > 0),
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS fuel_pumps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tank_id INTEGER NOT NULL REFERENCES fuel_tanks(id),
      name TEXT NOT NULL,
      meter_reading REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS fuel_daily_counts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pump_id INTEGER NOT NULL REFERENCES fuel_pumps(id),
      count_date TEXT NOT NULL,
      opening_reading REAL NOT NULL,
      closing_reading REAL NOT NULL,
      sold_quantity REAL NOT NULL,
      expected_quantity REAL NOT NULL,
      actual_quantity REAL NOT NULL,
      variance REAL NOT NULL,
      waste REAL NOT NULL DEFAULT 0,
      invoice_id INTEGER REFERENCES invoices(id),
      notes TEXT,
      UNIQUE(pump_id, count_date)
    );

    CREATE TABLE IF NOT EXISTS manufacturing_recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      output_quantity REAL NOT NULL CHECK (output_quantity > 0),
      UNIQUE(product_id)
    );

    CREATE TABLE IF NOT EXISTS recipe_components (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL REFERENCES manufacturing_recipes(id) ON DELETE CASCADE,
      component_product_id INTEGER NOT NULL REFERENCES products(id),
      quantity REAL NOT NULL CHECK (quantity > 0),
      UNIQUE(recipe_id, component_product_id)
    );

    CREATE TABLE IF NOT EXISTS production_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      recipe_id INTEGER NOT NULL REFERENCES manufacturing_recipes(id),
      output_quantity REAL NOT NULL,
      labor_cost REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'completed',
      completed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hospitality_tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available'
    );

    CREATE TABLE IF NOT EXISTS hospitality_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_id INTEGER NOT NULL REFERENCES hospitality_tables(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      status TEXT NOT NULL DEFAULT 'open',
      invoice_id INTEGER REFERENCES invoices(id),
      opened_at TEXT NOT NULL DEFAULT (datetime('now')),
      closed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS hospitality_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES hospitality_orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity REAL NOT NULL,
      unit_price REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hotel_rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      room_number TEXT NOT NULL,
      room_type TEXT NOT NULL,
      nightly_rate REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'available',
      UNIQUE(branch_id, room_number)
    );

    CREATE TABLE IF NOT EXISTS hotel_reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL REFERENCES hotel_rooms(id),
      party_id INTEGER REFERENCES parties(id),
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'booked',
      invoice_id INTEGER REFERENCES invoices(id)
    );

    CREATE TABLE IF NOT EXISTS retail_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      barcode TEXT UNIQUE,
      size TEXT,
      color TEXT,
      expiry_date TEXT,
      UNIQUE(product_id, size, color, expiry_date)
    );

    CREATE TABLE IF NOT EXISTS retail_wastage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity REAL NOT NULL CHECK (quantity > 0),
      unit_cost REAL NOT NULL DEFAULT 0,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS medical_patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_number TEXT NOT NULL UNIQUE,
      party_id INTEGER REFERENCES parties(id),
      full_name TEXT NOT NULL,
      phone TEXT,
      date_of_birth TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS medical_appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES medical_patients(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      clinic TEXT NOT NULL,
      appointment_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled',
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS medical_services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      service_type TEXT NOT NULL,
      price REAL NOT NULL CHECK (price >= 0),
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS medical_encounters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES medical_patients(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      service_id INTEGER NOT NULL REFERENCES medical_services(id),
      product_id INTEGER REFERENCES products(id),
      quantity REAL NOT NULL DEFAULT 1,
      unit_price REAL NOT NULL,
      invoice_id INTEGER REFERENCES invoices(id),
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dental_treatment_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES medical_patients(id),
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dental_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL REFERENCES dental_treatment_plans(id),
      service_id INTEGER NOT NULL REFERENCES medical_services(id),
      performed_at TEXT NOT NULL,
      invoice_id INTEGER REFERENCES invoices(id),
      notes TEXT
    );
  `)
  migrateDatabase(database)

  seedDatabase(database)
  return database
}

function migrateDatabase(db: Database.Database): void {
  const importColumns = db.pragma('table_info(purchase_invoice_imports)') as Array<{ name: string }>
  if (!importColumns.some((column) => column.name === 'ocr_used')) {
    db.exec('ALTER TABLE purchase_invoice_imports ADD COLUMN ocr_used INTEGER NOT NULL DEFAULT 0')
  }
  const journalColumns = db.pragma('table_info(journal_lines)') as Array<{ name: string }>
  if (!journalColumns.some((column) => column.name === 'base_debit')) {
    db.exec('ALTER TABLE journal_lines ADD COLUMN base_debit REAL NOT NULL DEFAULT 0')
  }
  if (!journalColumns.some((column) => column.name === 'base_credit')) {
    db.exec('ALTER TABLE journal_lines ADD COLUMN base_credit REAL NOT NULL DEFAULT 0')
  }
  const transferColumns = db.pragma('table_info(fund_transfers)') as Array<{ name: string }>
  for (const [name, definition] of [
    ['destination_currency_code', 'TEXT'],
    ['destination_amount', 'REAL'],
    ['exchange_rate', 'REAL'],
    ['source_branch_id', 'INTEGER REFERENCES branches(id)'],
    ['destination_branch_id', 'INTEGER REFERENCES branches(id)']
  ]) {
    if (!transferColumns.some((column) => column.name === name)) {
      db.exec(`ALTER TABLE fund_transfers ADD COLUMN ${name} ${definition}`)
    }
  }
  db.prepare(`
    INSERT INTO exchange_rates(currency_code, rate_date, rate_to_base)
    SELECT 'YER', date('now'), 1
    WHERE NOT EXISTS (SELECT 1 FROM exchange_rates WHERE currency_code = 'YER' AND rate_date = date('now'))
  `).run()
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
      ['4300', 'أرباح فروق العملة', 'revenue', '4000'],
      ['5000', 'المصروفات', 'expense', null],
      ['5100', 'تكلفة المبيعات', 'expense', '5000'],
      ['5200', 'عمولات بنكية وحوالات', 'expense', '5000'],
      ['5300', 'خسائر فروق العملة', 'expense', '5000']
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
  baseDebit?: number
  baseCredit?: number
  memo?: string
}

function getExchangeRate(db: Database.Database, currencyCode: string, rateDate: string): number {
  if (currencyCode === 'YER') return 1
  const rate = db.prepare(`
    SELECT rate_to_base AS rateToBase FROM exchange_rates
    WHERE currency_code = ? AND rate_date <= ? ORDER BY rate_date DESC LIMIT 1
  `).get(currencyCode, rateDate) as { rateToBase: number } | undefined
  if (!rate) throw new Error(`سعر صرف ${currencyCode} غير مسجل حتى ${rateDate}`)
  return rate.rateToBase
}

function createJournalEntry(
  db: Database.Database,
  input: { branchId: number; entryDate: string; description: string; lines: JournalLineInput[] }
): number {
  const lines = input.lines.map((line) => {
    const rate = getExchangeRate(db, line.currencyCode, input.entryDate)
    return {
      ...line,
      baseDebit: line.baseDebit ?? line.debit * rate,
      baseCredit: line.baseCredit ?? line.credit * rate
    }
  })
  const debit = lines.reduce((sum, line) => sum + (line.baseDebit ?? 0), 0)
  const credit = lines.reduce((sum, line) => sum + (line.baseCredit ?? 0), 0)
  if (input.lines.length < 2 || Math.abs(debit - credit) > 0.00001) {
    throw new Error('القيد المحاسبي غير متوازن')
  }
  const entryNumber = `JE-${Date.now()}-${randomUUID().slice(0, 8)}`
  const result = db.prepare(
    'INSERT INTO journal_entries(branch_id, entry_number, entry_date, description, status) VALUES (?, ?, ?, ?, \'posted\')'
  ).run(input.branchId, entryNumber, input.entryDate, input.description)
  const entryId = Number(result.lastInsertRowid)
  const insertLine = db.prepare(`
    INSERT INTO journal_lines(journal_entry_id, account_id, debit, credit, currency_code, base_debit, base_credit, memo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  lines.forEach((line) => insertLine.run(
    entryId, line.accountId, line.debit, line.credit, line.currencyCode,
    line.baseDebit, line.baseCredit, line.memo ?? ''
  ))
  return entryId
}

export function listCurrencies(): unknown[] {
  const db = initializeDatabase()
  return db.prepare(`
    SELECT c.code, c.name, c.symbol, c.decimals,
      (SELECT rate_to_base FROM exchange_rates r WHERE r.currency_code = c.code
       ORDER BY rate_date DESC LIMIT 1) AS latestRate,
      (SELECT rate_date FROM exchange_rates r WHERE r.currency_code = c.code
       ORDER BY rate_date DESC LIMIT 1) AS rateDate
    FROM currencies c ORDER BY c.code
  `).all()
}

export function saveExchangeRate(input: { currencyCode: string; rateDate: string; rateToBase: number }): void {
  if (!Number.isFinite(input.rateToBase) || input.rateToBase <= 0) throw new Error('سعر الصرف يجب أن يكون أكبر من صفر')
  if (input.currencyCode === 'YER' && input.rateToBase !== 1) throw new Error('العملة الأساسية YER يجب أن يساوي سعرها 1')
  const db = initializeDatabase()
  if (!db.prepare('SELECT code FROM currencies WHERE code = ?').get(input.currencyCode)) {
    throw new Error('العملة غير معرفة')
  }
  db.prepare(`
    INSERT INTO exchange_rates(currency_code, rate_date, rate_to_base)
    VALUES (?, ?, ?)
    ON CONFLICT(currency_code, rate_date) DO UPDATE SET rate_to_base = excluded.rate_to_base
  `).run(input.currencyCode, input.rateDate, input.rateToBase)
}

export function listBranches(): unknown[] {
  return initializeDatabase().prepare(`
    SELECT b.id, b.name, b.address, b.phone,
      (SELECT COUNT(*) FROM warehouses w WHERE w.branch_id = b.id AND w.active = 1) AS warehouseCount
    FROM branches b WHERE b.active = 1 ORDER BY b.id
  `).all()
}

export function saveBranch(input: { name: string; address?: string; phone?: string }): number {
  const name = input.name.trim()
  if (!name) throw new Error('اسم الفرع مطلوب')
  const db = initializeDatabase()
  return db.transaction(() => {
    const branch = db.prepare('INSERT INTO branches(name, address, phone) VALUES (?, ?, ?)')
      .run(name, input.address?.trim() ?? '', input.phone?.trim() ?? '')
    const branchId = Number(branch.lastInsertRowid)
    db.prepare('INSERT INTO warehouses(branch_id, name) VALUES (?, ?)').run(branchId, `مخزن ${name}`)
    db.prepare(`
      INSERT INTO cash_accounts(branch_id, name, currency_code, opening_balance)
      VALUES (?, ?, 'YER', 0)
    `).run(branchId, `صندوق ${name}`)
    return branchId
  })()
}

export function listFuelAssets(): unknown[] {
  return initializeDatabase().prepare(`
    SELECT t.id AS tankId, t.name AS tankName, t.capacity, t.branch_id AS branchId,
      w.name AS warehouseName, p.id AS productId, p.name AS productName,
      COALESCE(sb.quantity, 0) AS stockQuantity,
      pump.id AS pumpId, pump.name AS pumpName, pump.meter_reading AS meterReading
    FROM fuel_tanks t
    JOIN warehouses w ON w.id = t.warehouse_id
    JOIN products p ON p.id = t.product_id
    LEFT JOIN stock_balances sb ON sb.warehouse_id = t.warehouse_id AND sb.product_id = t.product_id
    LEFT JOIN fuel_pumps pump ON pump.tank_id = t.id AND pump.active = 1
    WHERE t.active = 1 ORDER BY t.id, pump.id
  `).all()
}

export function saveFuelTank(input: {
  branchId: number
  warehouseId: number
  productId: number
  name: string
  capacity: number
  pumpName?: string
  initialMeter?: number
}): number {
  if (!input.name.trim() || !Number.isFinite(input.capacity) || input.capacity <= 0 ||
    !Number.isFinite(input.initialMeter ?? 0) || (input.initialMeter ?? 0) < 0) throw new Error('بيانات الخزان غير صالحة')
  const db = initializeDatabase()
  return db.transaction(() => {
    const warehouse = db.prepare('SELECT id FROM warehouses WHERE id = ? AND branch_id = ? AND active = 1')
      .get(input.warehouseId, input.branchId)
    if (!warehouse) throw new Error('المخزن لا يتبع الفرع المحدد')
    const tank = db.prepare(`
      INSERT INTO fuel_tanks(branch_id, warehouse_id, product_id, name, capacity)
      VALUES (?, ?, ?, ?, ?)
    `).run(input.branchId, input.warehouseId, input.productId, input.name.trim(), input.capacity)
    const tankId = Number(tank.lastInsertRowid)
    if (input.pumpName?.trim()) db.prepare(
      'INSERT INTO fuel_pumps(tank_id, name, meter_reading) VALUES (?, ?, ?)'
    ).run(tankId, input.pumpName.trim(), input.initialMeter ?? 0)
    return tankId
  })()
}

export function addFuelPump(input: { tankId: number; name: string; meterReading?: number }): number {
  if (!input.name.trim() || !Number.isFinite(input.meterReading ?? 0) || (input.meterReading ?? 0) < 0) {
    throw new Error('بيانات المضخة أو العداد غير صالحة')
  }
  const result = initializeDatabase().prepare(
    'INSERT INTO fuel_pumps(tank_id, name, meter_reading) VALUES (?, ?, ?)'
  ).run(input.tankId, input.name.trim(), input.meterReading ?? 0)
  return Number(result.lastInsertRowid)
}

export function recordFuelSale(input: {
  pumpId: number
  closingReading: number
  actualTankQuantity: number
  unitPrice: number
  paid: number
  partyId?: number
  saleDate: string
}): number {
  const db = initializeDatabase()
  return db.transaction(() => {
    const pump = db.prepare(`
      SELECT p.id, p.meter_reading AS openingReading, t.branch_id AS branchId,
        t.warehouse_id AS warehouseId, t.product_id AS productId, t.capacity
      FROM fuel_pumps p JOIN fuel_tanks t ON t.id = p.tank_id
      WHERE p.id = ? AND p.active = 1 AND t.active = 1
    `).get(input.pumpId) as { id: number; openingReading: number; branchId: number; warehouseId: number; productId: number; capacity: number } | undefined
    if (!pump) throw new Error('المضخة غير موجودة')
    const sold = input.closingReading - pump.openingReading
    if (!Number.isFinite(sold) || sold <= 0 || !Number.isFinite(input.actualTankQuantity) ||
      input.actualTankQuantity < 0 || input.actualTankQuantity > pump.capacity ||
      !Number.isFinite(input.unitPrice) || input.unitPrice < 0) {
      throw new Error('قراءات العداد أو الخزان غير صالحة')
    }
    const stock = db.prepare('SELECT quantity FROM stock_balances WHERE warehouse_id = ? AND product_id = ?')
      .get(pump.warehouseId, pump.productId) as { quantity: number } | undefined
    const expected = (stock?.quantity ?? 0) - sold
    const variance = input.actualTankQuantity - expected
    if (variance < -0.00001 && (stock?.quantity ?? 0) < sold + Math.abs(variance)) {
      throw new Error('الكمية المباعة والهالك تتجاوز رصيد المخزون')
    }
    const invoiceId = saveInvoice({
      invoiceType: 'sales',
      branchId: pump.branchId,
      warehouseId: pump.warehouseId,
      invoiceDate: input.saleDate,
      paid: input.paid,
      partyId: input.partyId,
      notes: `مبيعات وقود - قراءة ${pump.openingReading} إلى ${input.closingReading}`,
      items: [{ productId: pump.productId, quantity: sold, unitPrice: input.unitPrice }]
    })
    let waste = 0
    if (variance < -0.00001) {
      waste = Math.abs(variance)
      saveStockAdjustment({
        warehouseId: pump.warehouseId,
        productId: pump.productId,
        direction: 'out',
        quantity: waste,
        notes: 'هالك/فرق جرد خزان وقود'
      })
    } else if (variance > 0.00001) {
      saveStockAdjustment({
        warehouseId: pump.warehouseId,
        productId: pump.productId,
        direction: 'in',
        quantity: variance,
        unitCost: 0,
        notes: 'زيادة فرق جرد خزان وقود'
      })
    }
    db.prepare('UPDATE fuel_pumps SET meter_reading = ? WHERE id = ?').run(input.closingReading, pump.id)
    db.prepare(`
      INSERT INTO fuel_daily_counts(pump_id, count_date, opening_reading, closing_reading, sold_quantity,
        expected_quantity, actual_quantity, variance, waste, invoice_id, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(input.pumpId, input.saleDate, pump.openingReading, input.closingReading,
      sold, expected, input.actualTankQuantity, variance, waste, invoiceId, '')
    return invoiceId
  })()
}

export function listFuelCounts(): unknown[] {
  return initializeDatabase().prepare(`
    SELECT d.id, d.count_date AS countDate, p.name AS pumpName, t.name AS tankName,
      d.opening_reading AS openingReading, d.closing_reading AS closingReading,
      d.sold_quantity AS soldQuantity, d.expected_quantity AS expectedQuantity,
      d.actual_quantity AS actualQuantity, d.variance, d.waste, d.invoice_id AS invoiceId
    FROM fuel_daily_counts d JOIN fuel_pumps p ON p.id = d.pump_id
    JOIN fuel_tanks t ON t.id = p.tank_id ORDER BY d.id DESC LIMIT 100
  `).all()
}

export function saveManufacturingRecipe(input: {
  productId: number
  outputQuantity: number
  components: Array<{ productId: number; quantity: number }>
}): number {
  if (!Number.isFinite(input.outputQuantity) || input.outputQuantity <= 0 || input.components.length === 0 ||
    input.components.some((item) => item.productId === input.productId || !Number.isFinite(item.quantity) || item.quantity <= 0)) {
    throw new Error('الوصفة أو مكوناتها غير صالحة')
  }
  const db = initializeDatabase()
  return db.transaction(() => {
    const recipe = db.prepare(`
      INSERT INTO manufacturing_recipes(product_id, output_quantity) VALUES (?, ?)
      ON CONFLICT(product_id) DO UPDATE SET output_quantity = excluded.output_quantity
      RETURNING id
    `).get(input.productId, input.outputQuantity) as { id: number }
    db.prepare('DELETE FROM recipe_components WHERE recipe_id = ?').run(recipe.id)
    const insert = db.prepare('INSERT INTO recipe_components(recipe_id, component_product_id, quantity) VALUES (?, ?, ?)')
    input.components.forEach((item) => insert.run(recipe.id, item.productId, item.quantity))
    return recipe.id
  })()
}

export function listManufacturingRecipes(): unknown[] {
  return initializeDatabase().prepare(`
    SELECT r.id AS recipeId, r.product_id AS productId, p.name AS productName,
      r.output_quantity AS outputQuantity, c.component_product_id AS componentProductId,
      cp.name AS componentName, c.quantity AS componentQuantity
    FROM manufacturing_recipes r JOIN products p ON p.id = r.product_id
    JOIN recipe_components c ON c.recipe_id = r.id
    JOIN products cp ON cp.id = c.component_product_id
    ORDER BY r.id, cp.name
  `).all()
}

export function completeProductionOrder(input: {
  recipeId: number
  warehouseId: number
  outputQuantity: number
  laborCost: number
}): number {
  if (!Number.isFinite(input.outputQuantity) || input.outputQuantity <= 0 ||
    !Number.isFinite(input.laborCost) || input.laborCost < 0) throw new Error('كمية الإنتاج أو كلفة التشغيل غير صالحة')
  const db = initializeDatabase()
  return db.transaction(() => {
    const recipe = db.prepare(`
      SELECT r.id, r.product_id AS productId, r.output_quantity AS outputQuantity, w.branch_id AS branchId
      FROM manufacturing_recipes r JOIN warehouses w ON w.id = ? AND w.active = 1
      WHERE r.id = ?
    `).get(input.warehouseId, input.recipeId) as { id: number; productId: number; outputQuantity: number; branchId: number } | undefined
    if (!recipe) throw new Error('الوصفة أو المخزن غير موجود')
    const components = db.prepare(`
      SELECT component_product_id AS productId, quantity
      FROM recipe_components WHERE recipe_id = ?
    `).all(input.recipeId) as Array<{ productId: number; quantity: number }>
    if (components.length === 0) throw new Error('الوصفة لا تحتوي مكونات')
    let materialCost = 0
    const costs = components.map((component) => {
      const stock = db.prepare(`
        SELECT quantity, average_cost AS averageCost FROM stock_balances
        WHERE warehouse_id = ? AND product_id = ?
      `).get(input.warehouseId, component.productId) as { quantity: number; averageCost: number } | undefined
      const quantity = component.quantity * input.outputQuantity / recipe.outputQuantity
      if (!stock || stock.quantity < quantity) throw new Error(`مخزون غير كافٍ لمكون الصنف ${component.productId}`)
      materialCost += quantity * stock.averageCost
      return { productId: component.productId, quantity, unitCost: stock.averageCost }
    })
    const totalCost = materialCost + input.laborCost
    const unitCost = totalCost / input.outputQuantity
    for (const component of costs) {
      db.prepare('UPDATE stock_balances SET quantity = quantity - ? WHERE warehouse_id = ? AND product_id = ?')
        .run(component.quantity, input.warehouseId, component.productId)
      db.prepare(`
        INSERT INTO stock_movements(warehouse_id, product_id, movement_type, quantity, unit_cost, reference_type, notes)
        VALUES (?, ?, 'out', ?, ?, 'production', 'صرف مواد لأمر تصنيع')
      `).run(input.warehouseId, component.productId, component.quantity, component.unitCost)
    }
    const output = db.prepare(`
      INSERT INTO stock_balances(warehouse_id, product_id, quantity, average_cost)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(warehouse_id, product_id) DO UPDATE SET
        average_cost = ((stock_balances.quantity * stock_balances.average_cost) + excluded.quantity * excluded.average_cost)
                      / (stock_balances.quantity + excluded.quantity),
        quantity = stock_balances.quantity + excluded.quantity
    `).run(input.warehouseId, recipe.productId, input.outputQuantity, unitCost)
    void output
    db.prepare(`
      INSERT INTO stock_movements(warehouse_id, product_id, movement_type, quantity, unit_cost, reference_type, notes)
      VALUES (?, ?, 'in', ?, ?, 'production', 'إنتاج تام')
    `).run(input.warehouseId, recipe.productId, input.outputQuantity, unitCost)
    const order = db.prepare(`
      INSERT INTO production_orders(branch_id, warehouse_id, recipe_id, output_quantity, labor_cost)
      VALUES (?, ?, ?, ?, ?)
    `).run(recipe.branchId, input.warehouseId, input.recipeId, input.outputQuantity, input.laborCost)
    const inventory = db.prepare('SELECT id FROM accounts WHERE code = \'1300\'').get() as { id: number }
    const payable = db.prepare('SELECT id FROM accounts WHERE code = \'2100\'').get() as { id: number }
    const lines: JournalLineInput[] = [
      { accountId: inventory.id, debit: totalCost, credit: 0, currencyCode: 'YER', memo: 'تكلفة الإنتاج التام' },
      { accountId: inventory.id, debit: 0, credit: materialCost, currencyCode: 'YER', memo: 'صرف المواد الخام' }
    ]
    if (input.laborCost > 0) lines.push({
      accountId: payable.id, debit: 0, credit: input.laborCost, currencyCode: 'YER', memo: 'أجور تشغيل مستحقة'
    })
    createJournalEntry(db, {
      branchId: recipe.branchId,
      entryDate: new Date().toISOString().slice(0, 10),
      description: `أمر تصنيع رقم ${order.lastInsertRowid}`,
      lines
    })
    return Number(order.lastInsertRowid)
  })()
}

export function listProductionOrders(): unknown[] {
  return initializeDatabase().prepare(`
    SELECT o.id, p.name AS productName, o.output_quantity AS outputQuantity,
      o.labor_cost AS laborCost, o.status, o.completed_at AS completedAt, w.name AS warehouseName
    FROM production_orders o JOIN manufacturing_recipes r ON r.id = o.recipe_id
    JOIN products p ON p.id = r.product_id JOIN warehouses w ON w.id = o.warehouse_id
    ORDER BY o.id DESC LIMIT 100
  `).all()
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
    ocrUsed?: boolean
  }): number {
    if (!input.extractedText.trim()) throw new Error('لم يتم استخراج نص من الملف. قد يكون PDF مصوراً ويتطلب OCR.')
    const result = initializeDatabase().prepare(`
      INSERT INTO purchase_invoice_imports(file_name, extracted_text, extracted_data_json, ocr_used)
      VALUES (?, ?, ?, ?)
    `).run(input.fileName, input.extractedText, JSON.stringify(input.extractedData), input.ocrUsed ? 1 : 0)
    return Number(result.lastInsertRowid)
  }

  export function listPurchaseInvoiceImports(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT id, file_name AS fileName, extracted_text AS extractedText,
        extracted_data_json AS extractedDataJson, status, invoice_id AS invoiceId,
        ocr_used AS ocrUsed, created_at AS createdAt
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
    branchName: string
    currencyCode: string
    branchId: number
    balance: number
  }> {
    const db = initializeDatabase()
    const cash = db.prepare(`
      SELECT 'cash' AS type, c.id, c.name, b.name AS branchName, c.currency_code AS currencyCode, c.branch_id AS branchId,
        c.opening_balance + COALESCE(SUM(CASE WHEN t.transaction_type = 'receipt' THEN t.amount
                                              WHEN t.transaction_type = 'payment' THEN -t.amount ELSE 0 END), 0) AS balance
      FROM cash_accounts c LEFT JOIN cash_transactions t ON t.cash_account_id = c.id
      JOIN branches b ON b.id = c.branch_id
      WHERE c.active = 1 GROUP BY c.id
    `).all() as Array<{ type: 'cash'; id: number; name: string; branchName: string; currencyCode: string; branchId: number; balance: number }>
    const banks = db.prepare(`
      SELECT 'bank' AS type, b.id, b.name, br.name AS branchName, b.currency_code AS currencyCode, b.branch_id AS branchId,
        b.opening_balance + COALESCE(SUM(CASE WHEN t.transaction_type = 'receipt' THEN t.amount
                                              WHEN t.transaction_type = 'payment' THEN -t.amount ELSE 0 END), 0) AS balance
      FROM bank_accounts b LEFT JOIN bank_transactions t ON t.bank_account_id = b.id
      JOIN branches br ON br.id = b.branch_id
      WHERE b.active = 1 GROUP BY b.id
    `).all() as Array<{ type: 'bank'; id: number; name: string; branchName: string; currencyCode: string; branchId: number; balance: number }>
    return [...cash, ...banks].map((account) => ({ ...account, key: `${account.type}:${account.id}` }))
  }

  export function saveFundTransfer(input: {
    sourceType: 'cash' | 'bank'
    sourceId: number
    destinationType: 'cash' | 'bank'
    destinationId: number
    amount: number
    fee?: number
    exchangeRate?: number
    destinationAmount?: number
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
      const exchangeRate = input.exchangeRate ?? (source.currencyCode === destination.currencyCode ? 1 : 0)
      if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) throw new Error('أدخل سعر التحويل: كم تساوي وحدة المصدر بعملة الوجهة')
      if (source.currencyCode === destination.currencyCode && exchangeRate !== 1) {
        throw new Error('سعر التحويل بين الحسابات ذات العملة نفسها يجب أن يساوي 1')
      }
      const destinationAmount = input.destinationAmount ?? input.amount * exchangeRate
      if (!Number.isFinite(destinationAmount) || destinationAmount <= 0 ||
        Math.abs(destinationAmount - input.amount * exchangeRate) > 0.01) {
        throw new Error('مبلغ الوجهة لا يطابق سعر التحويل والمبلغ المصدر')
      }
      if (source.balance < input.amount + fee) throw new Error('الرصيد غير كافٍ لتغطية الحوالة والعمولة')
      const commission = db.prepare('SELECT id FROM accounts WHERE code = \'5200\'').get() as { id: number } | undefined
      if (fee > 0 && !commission) throw new Error('حساب العمولات البنكية غير موجود')

      const date = input.transactionDate
      const sourceRate = getExchangeRate(db, source.currencyCode, date)
      const destinationRate = getExchangeRate(db, destination.currencyCode, date)
      const sourceBase = input.amount * sourceRate
      const destinationBase = destinationAmount * destinationRate
      const feeBase = fee * sourceRate
      const sourceLedger = source.ledgerAccountId
      const destinationLedger = destination.ledgerAccountId
      const fxGain = Math.max(0, destinationBase - sourceBase)
      const fxLoss = Math.max(0, sourceBase - destinationBase)
      const gainAccount = db.prepare('SELECT id FROM accounts WHERE code = \'4300\'').get() as { id: number } | undefined
      const lossAccount = db.prepare('SELECT id FROM accounts WHERE code = \'5300\'').get() as { id: number } | undefined
      if (fxGain > 0.01 && !gainAccount || fxLoss > 0.01 && !lossAccount) throw new Error('حساب أرباح أو خسائر فروق العملة غير موجود')
      const lines: JournalLineInput[] = [
        {
          accountId: destinationLedger,
          debit: destinationAmount,
          credit: 0,
          currencyCode: destination.currencyCode,
          baseDebit: destinationBase,
          baseCredit: 0,
          memo: `استلام حوالة للفرع ${destination.branchId}`
        },
        {
          accountId: sourceLedger,
          debit: 0,
          credit: input.amount + fee,
          currencyCode: source.currencyCode,
          baseDebit: 0,
          baseCredit: sourceBase + feeBase,
          memo: `إرسال حوالة من الفرع ${source.branchId}`
        }
      ]
      if (fee > 0) lines.push({
        accountId: commission!.id, debit: fee, credit: 0, currencyCode: source.currencyCode,
        baseDebit: feeBase, baseCredit: 0, memo: 'عمولة حوالة'
      })
      if (fxGain > 0.01) lines.push({
        accountId: gainAccount!.id, debit: 0, credit: fxGain, currencyCode: 'YER',
        baseDebit: 0, baseCredit: fxGain, memo: 'ربح فرق عملة/تسوية فروع'
      })
      if (fxLoss > 0.01) lines.push({
        accountId: lossAccount!.id, debit: fxLoss, credit: 0, currencyCode: 'YER',
        baseDebit: fxLoss, baseCredit: 0, memo: 'خسارة فرق عملة/تسوية فروع'
      })
      const journalId = createJournalEntry(db, {
        branchId: source.branchId,
        entryDate: date,
        description: `حوالة من فرع ${source.branchId} (${source.currencyCode}) إلى فرع ${destination.branchId} (${destination.currencyCode})`,
        lines
      })
      const transfer = db.prepare(`
        INSERT INTO fund_transfers(source_type, source_id, destination_type, destination_id, amount, fee, currency_code,
          destination_currency_code, destination_amount, exchange_rate, source_branch_id, destination_branch_id,
          transaction_date, journal_entry_id, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(input.sourceType, input.sourceId, input.destinationType, input.destinationId,
        input.amount, fee, source.currencyCode, destination.currencyCode, destinationAmount, exchangeRate,
        source.branchId, destination.branchId, date, journalId, input.notes ?? '')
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
      if (input.destinationType === 'cash') insertCash.run(input.destinationId, 'receipt', destinationAmount, date, transferId, input.notes ?? '')
      else insertBank.run(input.destinationId, 'receipt', destinationAmount, date, transferId, input.notes ?? '')
      return transferId
    })()
  }

  export function listFundTransfers(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT t.id, t.transaction_date AS transactionDate, t.source_type AS sourceType,
        t.destination_type AS destinationType, t.amount, t.fee, t.currency_code AS currencyCode,
        t.destination_currency_code AS destinationCurrencyCode, t.destination_amount AS destinationAmount,
        t.exchange_rate AS exchangeRate, t.source_branch_id AS sourceBranchId,
        t.destination_branch_id AS destinationBranchId,
        (SELECT name FROM branches WHERE id = t.source_branch_id) AS sourceBranchName,
        (SELECT name FROM branches WHERE id = t.destination_branch_id) AS destinationBranchName,
        t.notes,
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

  type OperationalSaleInput = {
    branchId: number
    warehouseId: number
    currencyCode: string
    invoiceDate: string
    partyId?: number
    paid?: number
    description: string
    serviceAmount?: number
    serviceAccountId?: number
    items?: Array<{ productId: number; quantity: number; unitPrice: number }>
  }

  function postOperationalSale(input: OperationalSaleInput): number {
    const db = initializeDatabase()
    return db.transaction(() => {
      const branch = db.prepare('SELECT id FROM branches WHERE id = ? AND active = 1').get(input.branchId)
      const warehouse = db.prepare('SELECT id FROM warehouses WHERE id = ? AND branch_id = ? AND active = 1')
        .get(input.warehouseId, input.branchId)
      if (!branch || !warehouse) throw new Error('الفرع أو المخزن غير موجود أو غير نشط')
      if (!db.prepare('SELECT code FROM currencies WHERE code = ?').get(input.currencyCode)) throw new Error('العملة غير معرفة')
      const items = input.items ?? []
      if (items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0 ||
        !Number.isFinite(item.unitPrice) || item.unitPrice < 0)) throw new Error('بند بيع غير صالح')
      const serviceAmount = input.serviceAmount ?? 0
      if (!Number.isFinite(serviceAmount) || serviceAmount < 0) throw new Error('قيمة الخدمة غير صالحة')
      if (serviceAmount > 0 && !input.serviceAccountId) throw new Error('حساب إيراد الخدمة مطلوب')
      const total = serviceAmount + items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
      const paid = input.paid ?? 0
      if (total <= 0 || !Number.isFinite(paid) || paid < 0 || paid > total) throw new Error('إجمالي الفاتورة أو المدفوع غير صالح')
      const cash = paid > 0 ? db.prepare(`
        SELECT id FROM cash_accounts WHERE branch_id = ? AND currency_code = ? AND active = 1 ORDER BY id LIMIT 1
      `).get(input.branchId, input.currencyCode) as { id: number } | undefined : undefined
      if (paid > 0 && !cash) throw new Error('لا يوجد صندوق نشط بعملة الفاتورة في الفرع')
      const number = `OPS-${Date.now()}-${randomUUID().slice(0, 8)}`
      const invoice = db.prepare(`
        INSERT INTO invoices(invoice_number, invoice_type, party_id, branch_id, warehouse_id, currency_code,
          invoice_date, subtotal, total, paid, status, notes)
        VALUES (?, 'sales', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(number, input.partyId ?? null, input.branchId, input.warehouseId, input.currencyCode,
        input.invoiceDate, total, total, paid, paid === total ? 'paid' : paid > 0 ? 'partial' : 'posted', input.description)
      const invoiceId = Number(invoice.lastInsertRowid)
      const lines: JournalLineInput[] = []
      if (paid > 0 && cash) lines.push({
        accountId: Number((db.prepare('SELECT id FROM accounts WHERE code = \'1100\'').get() as { id: number }).id),
        debit: paid, credit: 0, currencyCode: input.currencyCode, memo: 'تحصيل بيع قطاع تشغيلي'
      })
      if (total > paid) lines.push({
        accountId: Number((db.prepare('SELECT id FROM accounts WHERE code = \'1200\'').get() as { id: number }).id),
        debit: total - paid, credit: 0, currencyCode: input.currencyCode, memo: 'ذمم العملاء'
      })
      if (serviceAmount > 0 && input.serviceAccountId) lines.push({
        accountId: input.serviceAccountId, debit: 0, credit: serviceAmount,
        currencyCode: input.currencyCode, memo: input.description
      })
      let cogs = 0
      const itemSales = db.prepare('SELECT id FROM accounts WHERE code = \'4100\'').get() as { id: number }
      const inventoryAccount = db.prepare('SELECT id FROM accounts WHERE code = \'1300\'').get() as { id: number }
      const costAccount = db.prepare('SELECT id FROM accounts WHERE code = \'5100\'').get() as { id: number }
      for (const item of items) {
        const product = db.prepare('SELECT id FROM products WHERE id = ? AND active = 1').get(item.productId)
        if (!product) throw new Error(`الصنف ${item.productId} غير موجود أو غير نشط`)
        const stock = db.prepare(`
          SELECT quantity, average_cost AS averageCost FROM stock_balances
          WHERE warehouse_id = ? AND product_id = ?
        `).get(input.warehouseId, item.productId) as { quantity: number; averageCost: number } | undefined
        if (!stock || stock.quantity < item.quantity) throw new Error(`رصيد الصنف ${item.productId} غير كافٍ`)
        const lineTotal = item.quantity * item.unitPrice
        cogs += item.quantity * stock.averageCost
        db.prepare(`
          INSERT INTO invoice_items(invoice_id, product_id, quantity, unit_price, line_total)
          VALUES (?, ?, ?, ?, ?)
        `).run(invoiceId, item.productId, item.quantity, item.unitPrice, lineTotal)
        db.prepare('UPDATE stock_balances SET quantity = quantity - ? WHERE warehouse_id = ? AND product_id = ?')
          .run(item.quantity, input.warehouseId, item.productId)
        db.prepare(`
          INSERT INTO stock_movements(warehouse_id, product_id, movement_type, quantity, unit_cost, reference_type, reference_id, notes)
          VALUES (?, ?, 'out', ?, ?, 'invoice', ?, ?)
        `).run(input.warehouseId, item.productId, item.quantity, stock.averageCost, invoiceId, input.description)
        lines.push({ accountId: itemSales.id, debit: 0, credit: lineTotal, currencyCode: input.currencyCode, memo: input.description })
      }
      if (cogs > 0) {
        lines.push({ accountId: costAccount.id, debit: cogs, credit: 0, currencyCode: input.currencyCode, memo: 'تكلفة مواد/أدوية مصروفة' })
        lines.push({ accountId: inventoryAccount.id, debit: 0, credit: cogs, currencyCode: input.currencyCode, memo: 'تخفيض المخزون' })
      }
      createJournalEntry(db, {
        branchId: input.branchId,
        entryDate: input.invoiceDate,
        description: `ترحيل ${input.description} ${number}`,
        lines
      })
      if (paid > 0 && cash) db.prepare(`
        INSERT INTO cash_transactions(cash_account_id, transaction_type, amount, transaction_date, account_id, party_id, reference_type, reference_id, notes)
        VALUES (?, 'receipt', ?, ?, ?, ?, 'invoice', ?, ?)
      `).run(cash.id, paid, input.invoiceDate,
        Number((db.prepare('SELECT id FROM accounts WHERE code = \'1200\'').get() as { id: number }).id),
        input.partyId ?? null, invoiceId, input.description)
      return invoiceId
    })()
  }

  export function listRetailVariants(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT v.id, v.product_id AS productId, p.sku, p.name, v.barcode, v.size, v.color,
        v.expiry_date AS expiryDate
      FROM retail_variants v JOIN products p ON p.id = v.product_id ORDER BY v.id DESC
    `).all()
  }

  export function saveRetailVariant(input: {
    productId: number
    barcode?: string
    size?: string
    color?: string
    expiryDate?: string
  }): number {
    const result = initializeDatabase().prepare(`
      INSERT INTO retail_variants(product_id, barcode, size, color, expiry_date)
      VALUES (?, ?, ?, ?, ?)
    `).run(input.productId, input.barcode?.trim() || null, input.size?.trim() || null,
      input.color?.trim() || null, input.expiryDate || null)
    return Number(result.lastInsertRowid)
  }

  export function recordRetailWastage(input: {
    branchId: number
    warehouseId: number
    productId: number
    quantity: number
    reason: string
  }): number {
    if (!input.reason.trim()) throw new Error('سبب التلف مطلوب')
    const db = initializeDatabase()
    return db.transaction(() => {
      const stock = db.prepare(`
        SELECT sb.quantity, sb.average_cost AS averageCost
        FROM stock_balances sb JOIN warehouses w ON w.id = sb.warehouse_id
        WHERE sb.warehouse_id = ? AND sb.product_id = ? AND w.branch_id = ?
      `).get(input.warehouseId, input.productId, input.branchId) as { quantity: number; averageCost: number } | undefined
      if (!stock || stock.quantity < input.quantity) throw new Error('رصيد المخزون غير كافٍ لتسجيل التالف')
      saveStockAdjustment({
        warehouseId: input.warehouseId, productId: input.productId, direction: 'out',
        quantity: input.quantity, notes: `تالف/هالك تجزئة: ${input.reason}`
      })
      const result = db.prepare(`
        INSERT INTO retail_wastage(branch_id, warehouse_id, product_id, quantity, unit_cost, reason)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(input.branchId, input.warehouseId, input.productId, input.quantity, stock.averageCost, input.reason.trim())
      return Number(result.lastInsertRowid)
    })()
  }

  export function listRetailWastage(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT x.id, x.quantity, x.unit_cost AS unitCost, x.reason, x.created_at AS createdAt,
        p.name AS productName, w.name AS warehouseName, b.name AS branchName
      FROM retail_wastage x JOIN products p ON p.id = x.product_id
      JOIN warehouses w ON w.id = x.warehouse_id JOIN branches b ON b.id = x.branch_id
      ORDER BY x.id DESC LIMIT 100
    `).all()
  }

  export function createHospitalityTable(input: { branchId: number; name: string }): number {
    const result = initializeDatabase().prepare(
      'INSERT INTO hospitality_tables(branch_id, name) VALUES (?, ?)'
    ).run(input.branchId, input.name.trim())
    return Number(result.lastInsertRowid)
  }

  export function listHospitalityTables(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT t.id, t.branch_id AS branchId, b.name AS branchName, t.name,
        t.status, o.id AS orderId, o.opened_at AS openedAt
      FROM hospitality_tables t JOIN branches b ON b.id = t.branch_id
      LEFT JOIN hospitality_orders o ON o.table_id = t.id AND o.status = 'open'
      ORDER BY t.id
    `).all()
  }

  export function openHospitalityOrder(input: { tableId: number; warehouseId: number }): number {
    const db = initializeDatabase()
    return db.transaction(() => {
      const table = db.prepare('SELECT id, branch_id AS branchId, status FROM hospitality_tables WHERE id = ?')
        .get(input.tableId) as { id: number; branchId: number; status: string } | undefined
      const warehouse = db.prepare('SELECT id FROM warehouses WHERE id = ? AND branch_id = ? AND active = 1')
        .get(input.warehouseId, table?.branchId ?? -1)
      if (!table || !warehouse || table.status !== 'available') throw new Error('الطاولة غير متاحة أو المخزن غير تابع للفرع')
      const order = db.prepare(`
        INSERT INTO hospitality_orders(table_id, branch_id, warehouse_id) VALUES (?, ?, ?)
      `).run(table.id, table.branchId, input.warehouseId)
      db.prepare('UPDATE hospitality_tables SET status = \'occupied\' WHERE id = ?').run(table.id)
      return Number(order.lastInsertRowid)
    })()
  }

  export function addHospitalityOrderItem(input: { orderId: number; productId: number; quantity: number; unitPrice: number }): void {
    if (!Number.isFinite(input.quantity) || input.quantity <= 0 || !Number.isFinite(input.unitPrice) || input.unitPrice < 0) {
      throw new Error('كمية أو سعر الطلب غير صالح')
    }
    const result = initializeDatabase().prepare(`
      INSERT INTO hospitality_order_items(order_id, product_id, quantity, unit_price)
      SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM hospitality_orders WHERE id = ? AND status = 'open')
    `).run(input.orderId, input.productId, input.quantity, input.unitPrice, input.orderId)
    if (result.changes === 0) throw new Error('الطلب غير مفتوح')
  }

  export function closeHospitalityOrder(input: { orderId: number; paid: number }): number {
    const db = initializeDatabase()
    return db.transaction(() => {
      const order = db.prepare(`
        SELECT id, table_id AS tableId, branch_id AS branchId, warehouse_id AS warehouseId
        FROM hospitality_orders WHERE id = ? AND status = 'open'
      `).get(input.orderId) as { id: number; tableId: number; branchId: number; warehouseId: number } | undefined
      if (!order) throw new Error('الطلب غير مفتوح')
      const items = db.prepare(`
        SELECT product_id AS productId, quantity, unit_price AS unitPrice
        FROM hospitality_order_items WHERE order_id = ?
      `).all(order.id) as Array<{ productId: number; quantity: number; unitPrice: number }>
      if (items.length === 0) throw new Error('أضف أصنافًا إلى الطلب قبل إغلاقه')
      const invoiceId = postOperationalSale({
        branchId: order.branchId, warehouseId: order.warehouseId, currencyCode: 'YER',
        invoiceDate: new Date().toISOString().slice(0, 10), paid: input.paid,
        description: `طلب طاولة ${order.tableId}`, items
      })
      db.prepare('UPDATE hospitality_orders SET status = \'closed\', invoice_id = ?, closed_at = datetime(\'now\') WHERE id = ?')
        .run(invoiceId, order.id)
      db.prepare('UPDATE hospitality_tables SET status = \'available\' WHERE id = ?').run(order.tableId)
      return invoiceId
    })()
  }

  export function saveHotelRoom(input: { branchId: number; roomNumber: string; roomType: string; nightlyRate: number }): number {
    if (!Number.isFinite(input.nightlyRate) || input.nightlyRate < 0) throw new Error('سعر الليلة غير صالح')
    const result = initializeDatabase().prepare(`
      INSERT INTO hotel_rooms(branch_id, room_number, room_type, nightly_rate) VALUES (?, ?, ?, ?)
    `).run(input.branchId, input.roomNumber.trim(), input.roomType.trim(), input.nightlyRate)
    return Number(result.lastInsertRowid)
  }

  export function listHotelRooms(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT r.id, r.room_number AS roomNumber, r.room_type AS roomType, r.nightly_rate AS nightlyRate,
        r.status, b.name AS branchName
      FROM hotel_rooms r JOIN branches b ON b.id = r.branch_id ORDER BY r.room_number
    `).all()
  }

  export function bookHotelRoom(input: { roomId: number; partyId?: number; checkIn: string; checkOut: string }): number {
    if (input.checkOut <= input.checkIn) throw new Error('تاريخ المغادرة يجب أن يكون بعد الوصول')
    const db = initializeDatabase()
    return db.transaction(() => {
      const room = db.prepare('SELECT id, status FROM hotel_rooms WHERE id = ?').get(input.roomId) as { id: number; status: string } | undefined
      if (!room || room.status !== 'available') throw new Error('الغرفة غير متاحة')
      const reservation = db.prepare(`
        INSERT INTO hotel_reservations(room_id, party_id, check_in, check_out) VALUES (?, ?, ?, ?)
      `).run(input.roomId, input.partyId ?? null, input.checkIn, input.checkOut)
      db.prepare('UPDATE hotel_rooms SET status = \'occupied\' WHERE id = ?').run(input.roomId)
      return Number(reservation.lastInsertRowid)
    })()
  }

  export function listHotelReservations(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT h.id, h.check_in AS checkIn, h.check_out AS checkOut, h.status,
        h.party_id AS partyId, p.name AS guestName, r.room_number AS roomNumber,
        r.nightly_rate AS nightlyRate, b.name AS branchName,
        h.invoice_id AS invoiceId
      FROM hotel_reservations h JOIN hotel_rooms r ON r.id = h.room_id
      JOIN branches b ON b.id = r.branch_id
      LEFT JOIN parties p ON p.id = h.party_id
      ORDER BY h.id DESC LIMIT 100
    `).all()
  }

  export function checkoutHotelRoom(input: { reservationId: number; paid: number }): number {
    const db = initializeDatabase()
    return db.transaction(() => {
      const reservation = db.prepare(`
        SELECT h.id, h.room_id AS roomId, h.party_id AS partyId, h.check_in AS checkIn,
          h.check_out AS checkOut, h.status, r.branch_id AS branchId, r.nightly_rate AS nightlyRate,
          (SELECT id FROM warehouses WHERE branch_id = r.branch_id AND active = 1 ORDER BY id LIMIT 1) AS warehouseId
        FROM hotel_reservations h JOIN hotel_rooms r ON r.id = h.room_id WHERE h.id = ?
      `).get(input.reservationId) as {
        id: number; roomId: number; partyId: number | null; checkIn: string; checkOut: string;
        status: string; branchId: number; nightlyRate: number; warehouseId: number
      } | undefined
      if (!reservation || reservation.status !== 'booked') throw new Error('الحجز غير نشط')
      const days = Math.max(1, Math.ceil((Date.parse(reservation.checkOut) - Date.parse(reservation.checkIn)) / 86400000))
      const amount = days * reservation.nightlyRate
      const revenue = db.prepare('SELECT id FROM accounts WHERE code = \'4100\'').get() as { id: number }
      const invoiceId = postOperationalSale({
        branchId: reservation.branchId, warehouseId: reservation.warehouseId, currencyCode: 'YER',
        invoiceDate: reservation.checkOut, partyId: reservation.partyId ?? undefined, paid: input.paid,
        description: `إقامة الغرفة - الحجز ${reservation.id}`, serviceAmount: amount, serviceAccountId: revenue.id
      })
      db.prepare('UPDATE hotel_reservations SET status = \'checked_out\', invoice_id = ? WHERE id = ?')
        .run(invoiceId, reservation.id)
      db.prepare('UPDATE hotel_rooms SET status = \'available\' WHERE id = ?').run(reservation.roomId)
      return invoiceId
    })()
  }

  export function createMedicalPatient(input: { fullName: string; phone?: string; dateOfBirth?: string; notes?: string }): number {
    const name = input.fullName.trim()
    if (!name) throw new Error('اسم المريض مطلوب')
    const db = initializeDatabase()
    return db.transaction(() => {
      const partyId = Number(db.prepare(`
        INSERT INTO parties(party_type, name, phone) VALUES ('customer', ?, ?)
      `).run(name, input.phone ?? '').lastInsertRowid)
      const fileNumber = `PT-${Date.now()}-${randomUUID().slice(0, 6)}`
      const result = db.prepare(`
        INSERT INTO medical_patients(file_number, party_id, full_name, phone, date_of_birth, notes)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(fileNumber, partyId, name, input.phone ?? '', input.dateOfBirth ?? null, input.notes ?? '')
      return Number(result.lastInsertRowid)
    })()
  }

  export function listMedicalPatients(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT id, file_number AS fileNumber, party_id AS partyId, full_name AS fullName,
        phone, date_of_birth AS dateOfBirth, notes FROM medical_patients ORDER BY id DESC
    `).all()
  }

  export function createMedicalAppointment(input: {
    patientId: number
    branchId: number
    clinic: string
    appointmentAt: string
    notes?: string
  }): number {
    const result = initializeDatabase().prepare(`
      INSERT INTO medical_appointments(patient_id, branch_id, clinic, appointment_at, notes)
      VALUES (?, ?, ?, ?, ?)
    `).run(input.patientId, input.branchId, input.clinic.trim(), input.appointmentAt, input.notes ?? '')
    return Number(result.lastInsertRowid)
  }

  export function listMedicalAppointments(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT a.id, a.appointment_at AS appointmentAt, a.clinic, a.status, a.notes,
        p.file_number AS fileNumber, p.full_name AS patientName, b.name AS branchName
      FROM medical_appointments a JOIN medical_patients p ON p.id = a.patient_id
      JOIN branches b ON b.id = a.branch_id ORDER BY a.appointment_at DESC LIMIT 100
    `).all()
  }

  export function saveMedicalService(input: { name: string; serviceType: string; price: number }): number {
    if (!input.name.trim() || !Number.isFinite(input.price) || input.price < 0) throw new Error('بيانات الخدمة الطبية غير صالحة')
    const db = initializeDatabase()
    return db.transaction(() => {
      const account = db.prepare('SELECT id FROM accounts WHERE code = \'4100\'').get() as { id: number }
      const result = db.prepare(`
        INSERT INTO medical_services(name, service_type, price, account_id) VALUES (?, ?, ?, ?)
      `).run(input.name.trim(), input.serviceType.trim(), input.price, account.id)
      return Number(result.lastInsertRowid)
    })()
  }

  export function listMedicalServices(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT id, name, service_type AS serviceType, price, account_id AS accountId
      FROM medical_services WHERE active = 1 ORDER BY name
    `).all()
  }

  export function recordMedicalEncounter(input: {
    patientId: number
    branchId: number
    warehouseId: number
    serviceId: number
    productId?: number
    quantity?: number
    paid?: number
    notes?: string
  }): number {
    const db = initializeDatabase()
    return db.transaction(() => {
      const patient = db.prepare('SELECT id, party_id AS partyId FROM medical_patients WHERE id = ?')
        .get(input.patientId) as { id: number; partyId: number | null } | undefined
      const service = db.prepare('SELECT id, name, price, account_id AS accountId FROM medical_services WHERE id = ? AND active = 1')
        .get(input.serviceId) as { id: number; name: string; price: number; accountId: number } | undefined
      if (!patient || !service) throw new Error('المريض أو الخدمة الطبية غير موجودة')
      const productId = input.productId
      const quantity = input.quantity ?? 1
      if (productId && (!Number.isFinite(quantity) || quantity <= 0)) throw new Error('كمية الدواء غير صالحة')
      const items: Array<{ productId: number; quantity: number; unitPrice: number }> = []
      if (productId) {
        const product = db.prepare('SELECT sale_price AS salePrice FROM products WHERE id = ? AND active = 1')
          .get(productId) as { salePrice: number } | undefined
        if (!product) throw new Error('دواء الصيدلية غير موجود')
        items.push({ productId, quantity, unitPrice: product.salePrice })
      }
      const encounter = db.prepare(`
        INSERT INTO medical_encounters(patient_id, branch_id, warehouse_id, service_id, product_id, quantity, unit_price, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(input.patientId, input.branchId, input.warehouseId, input.serviceId, productId ?? null, quantity, service.price, input.notes ?? '')
      const invoiceId = postOperationalSale({
        branchId: input.branchId, warehouseId: input.warehouseId, currencyCode: 'YER',
        invoiceDate: new Date().toISOString().slice(0, 10),
        partyId: patient.partyId ?? undefined,
        paid: input.paid ?? 0,
        description: `خدمة طبية: ${service.name}`,
        serviceAmount: service.price,
        serviceAccountId: service.accountId,
        items
      })
      db.prepare('UPDATE medical_encounters SET invoice_id = ? WHERE id = ?').run(invoiceId, encounter.lastInsertRowid)
      return invoiceId
    })()
  }

  export function createDentalPlan(input: { patientId: number; description: string }): number {
    const result = initializeDatabase().prepare(`
      INSERT INTO dental_treatment_plans(patient_id, description) VALUES (?, ?)
    `).run(input.patientId, input.description.trim())
    return Number(result.lastInsertRowid)
  }

  export function listDentalPlans(): unknown[] {
    return initializeDatabase().prepare(`
      SELECT p.id, p.description, p.status, p.created_at AS createdAt, m.full_name AS patientName,
        (SELECT COUNT(*) FROM dental_sessions s WHERE s.plan_id = p.id) AS sessions
      FROM dental_treatment_plans p JOIN medical_patients m ON m.id = p.patient_id
      ORDER BY p.id DESC
    `).all()
  }

  export function completeDentalSession(input: {
    planId: number
    serviceId: number
    branchId: number
    warehouseId: number
    productId?: number
    quantity?: number
    paid?: number
    notes?: string
  }): number {
    const db = initializeDatabase()
    return db.transaction(() => {
      const plan = db.prepare('SELECT patient_id AS patientId FROM dental_treatment_plans WHERE id = ? AND status = \'active\'')
        .get(input.planId) as { patientId: number } | undefined
      const service = db.prepare('SELECT id FROM medical_services WHERE id = ? AND active = 1').get(input.serviceId)
      if (!plan || !service) throw new Error('الخطة أو الخدمة غير متاحة')
      const patients = db.prepare('SELECT party_id AS partyId FROM medical_patients WHERE id = ?')
        .get(plan.patientId) as { partyId: number | null }
      const warehouse = db.prepare('SELECT id FROM warehouses WHERE id = ? AND branch_id = ? AND active = 1')
        .get(input.warehouseId, input.branchId)
      if (!warehouse) throw new Error('المخزن لا يتبع الفرع المحدد')
      const medicalService = db.prepare('SELECT name, price, account_id AS accountId FROM medical_services WHERE id = ?')
        .get(input.serviceId) as { name: string; price: number; accountId: number }
      const items: Array<{ productId: number; quantity: number; unitPrice: number }> = []
      if (input.productId) {
        const quantity = input.quantity ?? 1
        if (!Number.isFinite(quantity) || quantity <= 0) throw new Error('كمية المستلزم غير صالحة')
        const product = db.prepare('SELECT sale_price AS salePrice FROM products WHERE id = ? AND active = 1')
          .get(input.productId) as { salePrice: number } | undefined
        if (!product) throw new Error('المستلزم غير موجود')
        items.push({ productId: input.productId, quantity, unitPrice: product.salePrice })
      }
      const invoiceId = postOperationalSale({
        branchId: input.branchId, warehouseId: input.warehouseId, currencyCode: 'YER',
        invoiceDate: new Date().toISOString().slice(0, 10), partyId: patients.partyId ?? undefined,
        description: `جلسة أسنان: ${medicalService.name}`, serviceAmount: medicalService.price,
        serviceAccountId: medicalService.accountId, items, paid: input.paid ?? 0
      })
      db.prepare(`
        INSERT INTO dental_sessions(plan_id, service_id, performed_at, invoice_id, notes)
        VALUES (?, ?, datetime('now'), ?, ?)
      `).run(input.planId, input.serviceId, invoiceId, input.notes ?? '')
      return invoiceId
    })()
  }
