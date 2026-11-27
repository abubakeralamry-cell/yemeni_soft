import { useEffect, useState } from 'react'

type Section = 'dashboard' | 'accounts' | 'inventory' | 'sales' | 'cash' | 'reports' | 'users' | 'backup'

declare global {
  interface Window {
    desktop: {
      getInfo: () => Promise<{ name: string; version: string; platform: string }>
      getDashboardData: () => Promise<{
        branchCount: number
        warehouseCount: number
        partyCount: number
        productCount: number
        salesTotal: number
        purchaseTotal: number
        salesByDay: Array<{ date: string; total: number }>
        purchaseByDay: Array<{ date: string; total: number }>
        lowStock: Array<{ sku: string; name: string; reorderLevel: number; quantity: number }>
      }>
      accountsList: () => Promise<unknown[]>
      accountsSave: (input: unknown) => Promise<number>
      partiesList: () => Promise<unknown[]>
      partiesSave: (input: unknown) => Promise<number>
      productsList: () => Promise<unknown[]>
      productsSave: (input: unknown) => Promise<number>
      inventoryAdjust: (input: unknown) => Promise<number>
      inventoryMovements: () => Promise<unknown[]>
      warehousesList: () => Promise<unknown[]>
      invoicesList: () => Promise<unknown[]>
      invoicesSave: (input: unknown) => Promise<number>
      cashList: () => Promise<unknown[]>
      cashSave: (input: unknown) => Promise<number>
      cashTransactions: () => Promise<unknown[]>
      banksList: () => Promise<unknown[]>
      bankTransactions: () => Promise<unknown[]>
      banksSave: (input: unknown) => Promise<number>
      bankTransactionSave: (input: unknown) => Promise<number>
      fundsList: () => Promise<unknown[]>
      fundTransferSave: (input: unknown) => Promise<number>
      fundTransfersList: () => Promise<unknown[]>
      journalSave: (input: unknown) => Promise<number>
      usersList: () => Promise<unknown[]>
      usersSave: (input: unknown) => Promise<number>
      rolesList: () => Promise<unknown[]>
      rolesSave: (input: unknown) => Promise<number>
      rolePermissionsList: () => Promise<unknown[]>
      rolePermissionsSave: (input: unknown) => Promise<void>
      reportsGet: () => Promise<unknown>
      purchaseImportsList: () => Promise<unknown[]>
      purchaseImportPdf: () => Promise<PurchasePdfImportResult | null>
      purchaseImportApprove: (input: unknown) => Promise<number>
      searchGlobal: (query: string) => Promise<unknown>
      backupCreate: (destination?: string) => Promise<string>
    }
  }
}

const sections: Array<{ id: Section; label: string; icon: string }> = [
  { id: 'dashboard', label: 'لوحة التحكم', icon: '▦' },
  { id: 'accounts', label: 'الحسابات والأطراف', icon: '◎' },
  { id: 'inventory', label: 'المخزون والأصناف', icon: '▤' },
  { id: 'sales', label: 'المبيعات والمشتريات', icon: '⇄' },
  { id: 'cash', label: 'الصناديق والمحاسبة', icon: '◫' },
  { id: 'reports', label: 'التقارير', icon: '▥' },
  { id: 'users', label: 'المستخدمون والصلاحيات', icon: '♙' },
  { id: 'backup', label: 'النسخ والبحث', icon: '⌕' }
]

export default function App() {
  const [active, setActive] = useState<Section>('dashboard')
  const [appInfo, setAppInfo] = useState({ name: 'يمن سوفت', version: '0.1.0', platform: '' })

  useEffect(() => {
    window.desktop.getInfo().then(setAppInfo).catch(() => undefined)
  }, [])

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">YS</div>
          <div>
            <strong>يمن سوفت</strong>
            <span>نظام إدارة متكامل</span>
          </div>
        </div>
        <nav>
          {sections.map((section) => (
            <button
              key={section.id}
              className={active === section.id ? 'nav-item active' : 'nav-item'}
              onClick={() => setActive(section.id)}
            >
              <span className="nav-icon">{section.icon}</span>
              <span>{section.label}</span>
            </button>
          ))}
        </nav>
        <div className="branch-card">
          <span>الفرع الحالي</span>
          <strong>المقر الرئيسي</strong>
          <small>مخزن رئيسي</small>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div>
            <span className="eyebrow">التشغيل المحلي</span>
            <h1>{sections.find((item) => item.id === active)?.label}</h1>
          </div>
          <div className="topbar-actions">
            <button className="search-button" aria-label="بحث سريع" onClick={() => setActive('backup')}>⌕ <span>بحث سريع</span><kbd>Ctrl+K</kbd></button>
            <button className="avatar" aria-label="المدير">م</button>
          </div>
        </header>

        {active === 'dashboard' && <Dashboard />}
        {active === 'accounts' && <AccountsAndParties />}
        {active === 'inventory' && <Inventory />}
        {active === 'sales' && <Invoices />}
        {active === 'cash' && <CashAndAccounting />}
        {active === 'reports' && <Reports />}
        {active === 'users' && <UsersAndPermissions />}
        {active === 'backup' && <BackupAndSearch />}
      </main>

      <footer className="statusbar">
        <span>متصل بقاعدة البيانات المحلية</span>
        <span>{appInfo.platform || 'سطح المكتب'} · الإصدار {appInfo.version}</span>
      </footer>
    </div>
  )
}

function Dashboard() {
  const [data, setData] = useState({
    branchCount: 0,
    warehouseCount: 0,
    partyCount: 0,
    productCount: 0,
    salesTotal: 0,
    purchaseTotal: 0,
    salesByDay: [] as Array<{ date: string; total: number }>,
    purchaseByDay: [] as Array<{ date: string; total: number }>,
    lowStock: [] as Array<{ sku: string; name: string; reorderLevel: number; quantity: number }>
  })

  useEffect(() => {
    window.desktop.getDashboardData().then(setData).catch(() => undefined)
  }, [])

  return (
    <section className="content dashboard">
      <div className="metric-grid">
        <Metric title="إجمالي المبيعات" value={data.salesTotal.toLocaleString('ar-YE')} unit="YER" tone="blue" />
        <Metric title="إجمالي المشتريات" value={data.purchaseTotal.toLocaleString('ar-YE')} unit="YER" tone="amber" />
        <Metric title="الفروع والمخازن" value={`${data.branchCount} / ${data.warehouseCount}`} unit="نشط" tone="green" />
        <Metric title="الأطراف والأصناف" value={`${data.partyCount} / ${data.productCount}`} unit="سجل" tone="purple" />
      </div>

      <div className="dashboard-grid">
        <article className="panel wide">
          <div className="panel-header">
            <div>
              <span className="eyebrow">نظرة مالية</span>
              <h2>حركة المبيعات والمشتريات</h2>
            </div>
            <span className="chart-legend"><i className="sales-key" />مبيعات <i className="purchase-key" />مشتريات</span>
          </div>
          <MovementChart sales={data.salesByDay} purchases={data.purchaseByDay} />
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">تنبيهات المخزون</span>
              <h2>حالة الأصناف</h2>
            </div>
          </div>
          {data.lowStock.length === 0 ? (
            <div className="empty-state compact">
              <strong>لا توجد تنبيهات حالياً</strong>
              <span>جميع الأصناف فوق حد إعادة الطلب</span>
            </div>
          ) : (
            <div className="low-stock-list">
              {data.lowStock.slice(0, 8).map((item) => (
                <div key={item.sku}>
                  <span><strong>{item.name}</strong><small>{item.sku}</small></span>
                  <b>{Number(item.quantity).toLocaleString('ar-YE')} / {Number(item.reorderLevel).toLocaleString('ar-YE')}</b>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>
    </section>
  )
}

function Metric({ title, value, unit, tone }: { title: string; value: string; unit: string; tone: string }) {
  return (
    <article className={`metric-card ${tone}`}>
      <span>{title}</span>
      <strong>{value}</strong>
      <small>{unit}</small>
    </article>
  )
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function MovementChart({
  sales,
  purchases
}: {
  sales: Array<{ date: string; total: number }>
  purchases: Array<{ date: string; total: number }>
}) {
  const dateMap = new Map<string, { sales: number; purchases: number }>()
  sales.forEach((row) => dateMap.set(row.date, { sales: Number(row.total), purchases: dateMap.get(row.date)?.purchases ?? 0 }))
  purchases.forEach((row) => dateMap.set(row.date, {
    sales: dateMap.get(row.date)?.sales ?? 0,
    purchases: Number(row.total)
  }))
  const rows = [...dateMap.entries()].sort(([a], [b]) => b.localeCompare(a)).slice(0, 12).reverse()
  const max = Math.max(1, ...rows.flatMap(([, values]) => [values.sales, values.purchases]))

  if (rows.length === 0) {
    return (
      <div className="empty-state chart-empty">
        <strong>لا توجد حركة مالية مسجلة</strong>
        <span>ستظهر المبيعات والمشتريات عند حفظ الفواتير وترحيلها</span>
      </div>
    )
  }

  return (
    <div className="movement-chart">
      {rows.map(([date, values]) => (
        <div className="movement-column" key={date}>
          <div className="movement-bars">
            <span className="sales-bar" style={{ height: `${Math.max(3, values.sales / max * 100)}%` }} title={`${values.sales.toLocaleString('ar-YE')} مبيعات`} />
            <span className="purchase-bar" style={{ height: `${Math.max(3, values.purchases / max * 100)}%` }} title={`${values.purchases.toLocaleString('ar-YE')} مشتريات`} />
          </div>
          <small>{date.slice(5)}</small>
        </div>
      ))}
    </div>
  )
}

type AccountRow = { id: number; code: string; name: string; accountType: string; parentId: number | null }
type PartyRow = { id: number; partyType: string; name: string; phone: string; address: string; taxNumber: string; openingBalance: number }
type ProductRow = { id: number; sku: string; name: string; category: string; unit: string; purchasePrice: number; salePrice: number; reorderLevel: number; quantity: number }
type InvoiceRow = { id: number; invoiceNumber: string; invoiceType: string; invoiceDate: string; total: number; paid: number; status: string; currencyCode: string; partyName: string }
type PurchasePdfImportData = {
  supplierName: string
  invoiceNumber: string
  invoiceDate: string
  currencyCode: string
  total: number
  lines: Array<{ description: string; quantity: number; unitPrice: number }>
}
type PurchasePdfImportResult = { importId: number; fileName: string; extractedData: PurchasePdfImportData; extractedText: string }

function AccountsAndParties() {
  const [tab, setTab] = useState<'accounts' | 'parties'>('accounts')
  const [accounts, setAccounts] = useState<AccountRow[]>([])
  const [parties, setParties] = useState<PartyRow[]>([])
  const [accountForm, setAccountForm] = useState({ code: '', name: '', accountType: 'asset', parentId: '' })
  const [partyForm, setPartyForm] = useState({ partyType: 'customer', name: '', phone: '', address: '', taxNumber: '', openingBalance: '0' })

  const refresh = () => {
    window.desktop.accountsList().then((rows) => setAccounts(rows as AccountRow[])).catch(() => undefined)
    window.desktop.partiesList().then((rows) => setParties(rows as PartyRow[])).catch(() => undefined)
  }

  useEffect(() => { void refresh() }, [])

  const saveAccount = async (event: React.FormEvent) => {
    event.preventDefault()
    await window.desktop.accountsSave({
      code: accountForm.code,
      name: accountForm.name,
      accountType: accountForm.accountType,
      parentId: accountForm.parentId ? Number(accountForm.parentId) : undefined
    })
    setAccountForm({ code: '', name: '', accountType: 'asset', parentId: '' })
    refresh()
  }

  return (
    <section className="content module-page">
      <div className="module-tabs">
        <button className={tab === 'accounts' ? 'active' : ''} onClick={() => setTab('accounts')}>شجرة الحسابات</button>
        <button className={tab === 'parties' ? 'active' : ''} onClick={() => setTab('parties')}>العملاء والموردون</button>
      </div>

      {tab === 'accounts' ? (
        <div className="split-layout">
          <article className="panel form-panel">
            <div className="panel-header"><h2>حساب جديد</h2></div>
            <form onSubmit={saveAccount} className="form-grid">
              <label>رمز الحساب<input value={accountForm.code} onChange={(e) => setAccountForm({ ...accountForm, code: e.target.value })} required /></label>
              <label>اسم الحساب<input value={accountForm.name} onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })} required /></label>
              <label>نوع الحساب<select value={accountForm.accountType} onChange={(e) => setAccountForm({ ...accountForm, accountType: e.target.value })}><option value="asset">أصل</option><option value="liability">خصم</option><option value="equity">حقوق ملكية</option><option value="revenue">إيراد</option><option value="expense">مصروف</option></select></label>
              <label>حساب رئيسي<select value={accountForm.parentId} onChange={(e) => setAccountForm({ ...accountForm, parentId: e.target.value })}><option value="">بدون حساب رئيسي</option>{accounts.filter((a) => a.parentId === null).map((a) => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}</select></label>
              <button className="primary-button" type="submit">حفظ الحساب</button>
            </form>
          </article>
          <DataTable rows={accounts} columns={[
            ['code', 'الرمز'], ['name', 'اسم الحساب'], ['accountType', 'النوع']
          ]} />
        </div>
      ) : (
        <div className="split-layout">
          <article className="panel form-panel">
            <div className="panel-header"><h2>طرف جديد</h2></div>
            <form onSubmit={async (event) => { event.preventDefault(); await window.desktop.partiesSave({ partyType: partyForm.partyType, name: partyForm.name, phone: partyForm.phone, address: partyForm.address, taxNumber: partyForm.taxNumber, openingBalance: Number(partyForm.openingBalance) }); setPartyForm({ partyType: 'customer', name: '', phone: '', address: '', taxNumber: '', openingBalance: '0' }); refresh() }} className="form-grid">
              <label>النوع<select value={partyForm.partyType} onChange={(e) => setPartyForm({ ...partyForm, partyType: e.target.value })}><option value="customer">عميل</option><option value="supplier">مورد</option><option value="both">عميل ومورد</option></select></label>
              <label>الاسم<input value={partyForm.name} onChange={(e) => setPartyForm({ ...partyForm, name: e.target.value })} required /></label>
              <label>الهاتف<input value={partyForm.phone} onChange={(e) => setPartyForm({ ...partyForm, phone: e.target.value })} /></label>
              <label>العنوان<input value={partyForm.address} onChange={(e) => setPartyForm({ ...partyForm, address: e.target.value })} /></label>
              <label>الرقم الضريبي<input value={partyForm.taxNumber} onChange={(e) => setPartyForm({ ...partyForm, taxNumber: e.target.value })} /></label>
              <label>الرصيد الافتتاحي<input type="number" value={partyForm.openingBalance} onChange={(e) => setPartyForm({ ...partyForm, openingBalance: e.target.value })} /></label>
              <button className="primary-button" type="submit">حفظ الطرف</button>
            </form>
          </article>
          <DataTable rows={parties} columns={[['name', 'الاسم'], ['partyType', 'النوع'], ['phone', 'الهاتف'], ['openingBalance', 'الرصيد']]} />
        </div>
      )}
    </section>
  )
}

function DataTable({ rows, columns }: { rows: unknown[]; columns: Array<[string, string]> }) {
  return (
    <article className="panel table-panel">
      <div className="table-wrap">
        <table>
          <thead><tr>{columns.map(([, label]) => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={columns.length} className="table-empty">لا توجد سجلات بعد</td></tr>
            ) : rows.map((row, index) => (
              <tr key={index}>{columns.map(([key]) => <td key={key}>{String((row as Record<string, unknown>)[key] ?? '')}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  )
}

function Inventory() {
  const [products, setProducts] = useState<ProductRow[]>([])
  const [warehouses, setWarehouses] = useState<Array<{ id: number; name: string; branchName: string }>>([])
  const [form, setForm] = useState({ sku: '', name: '', category: '', unit: 'قطعة', purchasePrice: '0', salePrice: '0', reorderLevel: '0' })
  const [adjustment, setAdjustment] = useState({ productId: '', warehouseId: '', direction: 'in', quantity: '1', unitCost: '0', notes: '' })
  const [movements, setMovements] = useState<Array<Record<string, unknown>>>([])
  const [error, setError] = useState('')

  const refresh = () => {
    window.desktop.productsList().then((rows) => setProducts(rows as ProductRow[])).catch(() => undefined)
    window.desktop.warehousesList().then((rows) => setWarehouses(rows as Array<{ id: number; name: string; branchName: string }>)).catch(() => undefined)
    window.desktop.inventoryMovements().then((rows) => setMovements(rows as Array<Record<string, unknown>>)).catch(() => undefined)
  }
  useEffect(() => { void refresh() }, [])

  const saveAdjustment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!adjustment.productId || !adjustment.warehouseId) return
    setError('')
    try {
      await window.desktop.inventoryAdjust({
        productId: Number(adjustment.productId),
        warehouseId: Number(adjustment.warehouseId),
        direction: adjustment.direction,
        quantity: Number(adjustment.quantity),
        unitCost: Number(adjustment.unitCost),
        notes: adjustment.notes
      })
      setAdjustment({ ...adjustment, quantity: '1', notes: '' })
      refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  return (
    <section className="content module-page">
      <div className="warehouse-strip">
        {warehouses.map((warehouse) => <div key={warehouse.id}><span>{warehouse.branchName}</span><strong>{warehouse.name}</strong></div>)}
      </div>
      <div className="split-layout inventory-layout">
        <article className="panel form-panel">
          <div className="panel-header"><h2>صنف جديد</h2></div>
          <form onSubmit={async (event) => { event.preventDefault(); await window.desktop.productsSave({ sku: form.sku, name: form.name, category: form.category, unit: form.unit, purchasePrice: Number(form.purchasePrice), salePrice: Number(form.salePrice), reorderLevel: Number(form.reorderLevel) }); setForm({ sku: '', name: '', category: '', unit: 'قطعة', purchasePrice: '0', salePrice: '0', reorderLevel: '0' }); refresh() }} className="form-grid">
            <label>رمز الصنف<input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required /></label>
            <label>اسم الصنف<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
            <label>الفئة<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label>
            <label>الوحدة<select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}><option>قطعة</option><option>كرتون</option><option>علبة</option><option>كيلو</option><option>لتر</option></select></label>
            <label>سعر الشراء<input type="number" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} /></label>
            <label>سعر البيع<input type="number" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} /></label>
            <label>حد إعادة الطلب<input type="number" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} /></label>
            <button className="primary-button" type="submit">حفظ الصنف</button>
          </form>
        </article>
        <DataTable rows={products} columns={[['sku', 'رمز الصنف'], ['name', 'اسم الصنف'], ['quantity', 'الرصيد'], ['salePrice', 'سعر البيع'], ['reorderLevel', 'حد الطلب']]} />
      </div>
      <div className="split-layout inventory-layout inventory-adjustment">
        <article className="panel form-panel">
          <div className="panel-header"><h2>تسوية مخزون</h2></div>
          <form onSubmit={saveAdjustment} className="form-grid">
            <label>الصنف<select required value={adjustment.productId} onChange={(e) => setAdjustment({ ...adjustment, productId: e.target.value })}><option value="">اختر الصنف</option>{products.map((product) => <option key={product.id} value={product.id}>{product.sku} - {product.name}</option>)}</select></label>
            <label>المخزن<select required value={adjustment.warehouseId} onChange={(e) => setAdjustment({ ...adjustment, warehouseId: e.target.value })}><option value="">اختر المخزن</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label>
            <label>الحركة<select value={adjustment.direction} onChange={(e) => setAdjustment({ ...adjustment, direction: e.target.value })}><option value="in">إضافة رصيد</option><option value="out">صرف رصيد</option></select></label>
            <label>الكمية<input type="number" min="0.01" step="0.01" required value={adjustment.quantity} onChange={(e) => setAdjustment({ ...adjustment, quantity: e.target.value })} /></label>
            {adjustment.direction === 'in' && <label>تكلفة الوحدة<input type="number" min="0" step="0.01" value={adjustment.unitCost} onChange={(e) => setAdjustment({ ...adjustment, unitCost: e.target.value })} /></label>}
            <label>السبب<input value={adjustment.notes} onChange={(e) => setAdjustment({ ...adjustment, notes: e.target.value })} /></label>
            <button className="primary-button" type="submit">حفظ الحركة</button>
            {error && <p className="error-message" role="alert">{error}</p>}
          </form>
        </article>
        <DataTable rows={movements} columns={[
          ['createdAt', 'التاريخ'], ['productName', 'الصنف'], ['warehouseName', 'المخزن'],
          ['movementType', 'الحركة'], ['quantity', 'الكمية'], ['unitCost', 'التكلفة'], ['notes', 'السبب']
        ]} />
      </div>
    </section>
  )
}

function Invoices() {
  const [tab, setTab] = useState<'pos' | 'pdf'>('pos')
  const [invoices, setInvoices] = useState<InvoiceRow[]>([])
  const [products, setProducts] = useState<ProductRow[]>([])
  const [parties, setParties] = useState<PartyRow[]>([])
  const [cart, setCart] = useState<Array<{ productId: number; productName: string; quantity: number; unitPrice: number }>>([])
  const [form, setForm] = useState({ invoiceType: 'sales', partyId: '', productId: '', quantity: '1', unitPrice: '0', paid: '0', invoiceDate: new Date().toISOString().slice(0, 10), notes: '' })
  const [error, setError] = useState('')

  const refresh = () => {
    window.desktop.invoicesList().then((rows) => setInvoices(rows as InvoiceRow[])).catch(() => undefined)
    window.desktop.productsList().then((rows) => setProducts(rows as ProductRow[])).catch(() => undefined)
    window.desktop.partiesList().then((rows) => setParties(rows as PartyRow[])).catch(() => undefined)
  }
  useEffect(() => { void refresh() }, [])

  const saveInvoice = async (event: React.FormEvent) => {
    event.preventDefault()
    if (cart.length === 0) return
    setError('')
    try {
      await window.desktop.invoicesSave({
        invoiceType: form.invoiceType,
        partyId: form.partyId ? Number(form.partyId) : undefined,
        invoiceDate: form.invoiceDate,
        paid: Number(form.paid),
        notes: form.notes,
        items: cart.map(({ productId, quantity, unitPrice }) => ({ productId, quantity, unitPrice }))
      })
      setForm({ ...form, productId: '', quantity: '1', unitPrice: '0', paid: '0', notes: '' })
      setCart([])
      refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  const addItem = () => {
    const product = products.find((item) => item.id === Number(form.productId))
    const quantity = Number(form.quantity)
    const unitPrice = Number(form.unitPrice)
    if (!product || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) return
    setCart((items) => [...items, { productId: product.id, productName: product.name, quantity, unitPrice }])
    setForm({ ...form, productId: '', quantity: '1', unitPrice: '0' })
  }

  const total = cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)

  return (
    <section className="content module-page">
      <div className="module-tabs">
        <button className={tab === 'pos' ? 'active' : ''} onClick={() => setTab('pos')}>فاتورة / نقطة بيع</button>
        <button className={tab === 'pdf' ? 'active' : ''} onClick={() => setTab('pdf')}>استيراد مشتريات PDF</button>
      </div>
      {tab === 'pdf' ? <PurchasePdfImport products={products} parties={parties} /> : <div className="split-layout invoice-layout">
        <article className="panel form-panel">
          <div className="panel-header"><h2>فاتورة جديدة</h2></div>
          <form onSubmit={saveInvoice} className="form-grid">
            <label>نوع الفاتورة<select value={form.invoiceType} onChange={(e) => setForm({ ...form, invoiceType: e.target.value })}><option value="sales">مبيعات</option><option value="purchase">مشتريات</option><option value="sales_return">مرتجع مبيعات</option><option value="purchase_return">مرتجع مشتريات</option></select></label>
            <label>التاريخ<input type="date" value={form.invoiceDate} onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })} /></label>
            <label>الطرف<select value={form.partyId} onChange={(e) => setForm({ ...form, partyId: e.target.value })}><option value="">نقدي</option>{parties.map((party) => <option key={party.id} value={party.id}>{party.name}</option>)}</select></label>
            <label>الصنف<select value={form.productId} onChange={(e) => { const product = products.find((item) => item.id === Number(e.target.value)); const buying = form.invoiceType === 'purchase' || form.invoiceType === 'purchase_return'; setForm({ ...form, productId: e.target.value, unitPrice: String(buying ? product?.purchasePrice ?? 0 : product?.salePrice ?? 0) }) }}><option value="">اختر الصنف</option>{products.map((product) => <option key={product.id} value={product.id}>{product.sku} - {product.name}</option>)}</select></label>
            <label>الكمية<input type="number" min="0.01" step="0.01" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></label>
            <label>سعر الوحدة<input type="number" min="0" step="0.01" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} /></label>
            <button className="secondary-button" type="button" onClick={addItem}>إضافة الصنف للسلة</button>
            <div className="cart-list">
              {cart.length === 0 ? <span>السلة فارغة</span> : cart.map((item, index) => (
                <div key={`${item.productId}-${index}`}>
                  <span>{item.productName} · {item.quantity} × {item.unitPrice.toLocaleString('ar-YE')}</span>
                  <button type="button" aria-label="حذف الصنف" onClick={() => setCart((items) => items.filter((_, itemIndex) => itemIndex !== index))}>×</button>
                </div>
              ))}
              <strong>الإجمالي: {total.toLocaleString('ar-YE')}</strong>
            </div>
            <label>المدفوع<input type="number" min="0" max={total} step="0.01" value={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.value })} /></label>
            <label>ملاحظات<input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            <button className="primary-button" type="submit" disabled={cart.length === 0}>حفظ وترحيل الفاتورة</button>
            {error && <p className="error-message" role="alert">{error}</p>}
          </form>
        </article>
        <DataTable rows={invoices} columns={[['invoiceNumber', 'رقم الفاتورة'], ['invoiceType', 'النوع'], ['partyName', 'الطرف'], ['invoiceDate', 'التاريخ'], ['total', 'الإجمالي'], ['status', 'الحالة']]} />
      </div>}
    </section>
  )
}

function PurchasePdfImport({ products, parties }: { products: ProductRow[]; parties: PartyRow[] }) {
  const [imports, setImports] = useState<Array<{
    id: number
    fileName: string
    extractedText: string
    extractedDataJson: string
    status: string
    invoiceId: number | null
    createdAt: string
  }>>([])
  const [selected, setSelected] = useState<PurchasePdfImportResult | null>(null)
  const [extractedText, setExtractedText] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [lines, setLines] = useState<Array<{
    description: string
    productId: string
    quantity: string
    unitPrice: string
  }>>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const refresh = () => window.desktop.purchaseImportsList()
    .then((rows) => setImports(rows as typeof imports))
    .catch((reason) => setError(getErrorMessage(reason)))
  useEffect(() => { void refresh() }, [])

  const loadDraft = (draft: typeof imports[number]) => {
    const data = JSON.parse(draft.extractedDataJson) as PurchasePdfImportData
    setSelected({ importId: draft.id, fileName: draft.fileName, extractedData: data, extractedText: draft.extractedText })
    setExtractedText(draft.extractedText)
    const matchedParty = parties.find((party) => party.name.trim() === data.supplierName.trim())
    setSupplierId(matchedParty ? String(matchedParty.id) : '')
    setLines(data.lines.map((line) => ({
      description: line.description,
      productId: '',
      quantity: String(line.quantity),
      unitPrice: String(line.unitPrice)
    })))
    setError('')
    setMessage('')
  }

  const openPdf = async () => {
    setError('')
    setMessage('')
    try {
      const imported = await window.desktop.purchaseImportPdf()
      if (!imported) return
      setSelected(imported)
      setExtractedText(imported.extractedText)
      setLines(imported.extractedData.lines.map((line) => ({
        description: line.description,
        productId: '',
        quantity: String(line.quantity),
        unitPrice: String(line.unitPrice)
      })))
      const matchedParty = parties.find((party) => party.name.trim() === imported.extractedData.supplierName.trim())
      setSupplierId(matchedParty ? String(matchedParty.id) : '')
      setMessage(`تم استخراج المسودة من ${imported.fileName}. راجع البيانات واربط كل بند بصنف قبل الاعتماد.`)
      await refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  const approve = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selected || lines.length === 0 || lines.some((line) => !line.productId)) {
      setError('أكمل ربط كل بند بصنف من المخزون قبل الاعتماد')
      return
    }
    setError('')
    try {
      const invoiceId = await window.desktop.purchaseImportApprove({
        importId: selected.importId,
        invoice: {
          invoiceType: 'purchase',
          partyId: supplierId ? Number(supplierId) : undefined,
          invoiceDate: selected.extractedData.invoiceDate,
          currencyCode: selected.extractedData.currencyCode,
          paid: 0,
          notes: `مستورد من ${selected.fileName}${selected.extractedData.invoiceNumber ? ` · رقم المورد ${selected.extractedData.invoiceNumber}` : ''}`,
          items: lines.map((line) => ({
            productId: Number(line.productId),
            quantity: Number(line.quantity),
            unitPrice: Number(line.unitPrice)
          }))
        }
      })
      setMessage(`تم اعتماد فاتورة المشتريات وترحيلها إلى المخزون والمحاسبة. رقمها الداخلي: ${invoiceId}`)
      setSelected(null)
      setLines([])
      await refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  return (
    <div className="purchase-import-layout">
      <article className="panel">
        <div className="panel-header">
          <div><span className="eyebrow">استخراج نصي ومراجعة يدوية</span><h2>فاتورة مشتريات PDF</h2></div>
          <button type="button" className="primary-button" onClick={() => void openPdf()}>رفع ملف PDF</button>
        </div>
        <div className="form-grid">
          <p className="helper-text">يُحفظ الملف كمسودة بعد استخراج النص. قد تحتاج ملفات PDF الممسوحة ضوئيًا إلى OCR؛ راجع الكميات والأسعار وربط الأصناف قبل الاعتماد.</p>
          {error && <p className="error-message" role="alert">{error}</p>}
          {message && <p className="success-message" role="status">{message}</p>}
        </div>
      </article>
      {imports.length > 0 && (
        <article className="panel">
          <div className="panel-header"><h2>مسودات وعمليات الاستيراد</h2></div>
          <div className="table-wrap"><table><thead><tr><th>الملف</th><th>التاريخ</th><th>الحالة</th><th>فاتورة</th><th /></tr></thead>
            <tbody>{imports.map((draft) => <tr key={draft.id}>
              <td>{draft.fileName}</td><td>{draft.createdAt}</td><td>{draft.status === 'review' ? 'بانتظار المراجعة' : 'معتمد'}</td>
              <td>{draft.invoiceId ?? ''}</td><td>{draft.status === 'review' && <button className="secondary-button" type="button" onClick={() => loadDraft(draft)}>فتح للمراجعة</button>}</td>
            </tr>)}</tbody>
          </table></div>
        </article>
      )}
      {selected && (
        <div className="split-layout invoice-layout">
          <article className="panel form-panel">
            <div className="panel-header"><h2>مراجعة قبل الاعتماد</h2></div>
            <form onSubmit={approve} className="form-grid">
              <label>اسم ملف PDF<input readOnly value={selected.fileName} /></label>
              <label>المورد<select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">عميل/مورد غير محدد</option>{parties.filter((party) => party.partyType !== 'customer').map((party) => <option key={party.id} value={party.id}>{party.name}</option>)}</select></label>
              <label>رقم فاتورة المورد<input readOnly value={selected.extractedData.invoiceNumber} /></label>
              <label>تاريخ الفاتورة<input type="date" readOnly value={selected.extractedData.invoiceDate} /></label>
              <label>العملة<input readOnly value={selected.extractedData.currencyCode} /></label>
              <label>الإجمالي المستخرج<input readOnly value={selected.extractedData.total.toLocaleString('ar-YE')} /></label>
              <div className="imported-lines">
                {lines.map((line, index) => (
                  <div className="imported-line" key={`${line.description}-${index}`}>
                    <strong>{line.description || `بند ${index + 1}`}</strong>
                    <label>الصنف<select required value={line.productId} onChange={(e) => setLines((current) => current.map((item, i) => i === index ? { ...item, productId: e.target.value } : item))}><option value="">اربطه بصنف</option>{products.map((product) => <option key={product.id} value={product.id}>{product.sku} - {product.name}</option>)}</select></label>
                    <label>الكمية<input type="number" min="0.01" step="0.01" required value={line.quantity} onChange={(e) => setLines((current) => current.map((item, i) => i === index ? { ...item, quantity: e.target.value } : item))} /></label>
                    <label>سعر الوحدة<input type="number" min="0" step="0.01" required value={line.unitPrice} onChange={(e) => setLines((current) => current.map((item, i) => i === index ? { ...item, unitPrice: e.target.value } : item))} /></label>
                    <button className="secondary-button" type="button" onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>حذف البند</button>
                  </div>
                ))}
                {lines.length === 0 && <span className="helper-text">لم تُستخرج بنود آليًا؛ أضفها يدويًا قبل الاعتماد.</span>}
              </div>
              <button type="button" className="secondary-button" onClick={() => setLines((current) => [...current, { description: '', productId: '', quantity: '1', unitPrice: '0' }])}>إضافة بند يدوي</button>
              <button className="primary-button" type="submit" disabled={lines.length === 0}>اعتماد وترحيل الفاتورة</button>
            </form>
          </article>
          <article className="panel">
            <div className="panel-header"><h2>النص المستخرج للمراجعة</h2></div>
            <pre className="extracted-pdf-text">{extractedText || selected.extractedData.lines.map((line) => line.description).join('\n') || 'لا يتوفر نص مستخرج.'}</pre>
          </article>
        </div>
      )}
    </div>
  )
}

function SimplePanel({ title, text }: { title: string; text: string }) {
  return (
    <section className="content">
      <article className="panel module-placeholder">
        <div className="module-symbol">✓</div>
        <h2>{title}</h2>
        <p>{text}</p>
      </article>
    </section>
  )
}

function CashAndAccounting() {
  const [cashAccounts, setCashAccounts] = useState<Array<{ id: number; name: string; currencyCode: string; balance: number }>>([])
  const [banks, setBanks] = useState<Array<{ id: number; name: string; bankName: string; accountNumber: string; currencyCode: string; balance: number }>>([])
  const [bankTransactions, setBankTransactions] = useState<Array<Record<string, unknown>>>([])
  const [funds, setFunds] = useState<Array<{ key: string; type: 'cash' | 'bank'; id: number; name: string; currencyCode: string; balance: number }>>([])
  const [transfers, setTransfers] = useState<Array<Record<string, unknown>>>([])
  const [accounts, setAccounts] = useState<AccountRow[]>([])
  const [transactions, setTransactions] = useState<Array<Record<string, unknown>>>([])
  const [tab, setTab] = useState<'cash' | 'bank' | 'transfer' | 'journal'>('cash')
  const [form, setForm] = useState({ cashAccountId: '', accountId: '', transactionType: 'receipt', amount: '', transactionDate: new Date().toISOString().slice(0, 10), notes: '' })
  const [bankForm, setBankForm] = useState({ name: '', bankName: '', accountNumber: '', currencyCode: 'YER', openingBalance: '0' })
  const [bankTransaction, setBankTransaction] = useState({ bankAccountId: '', accountId: '', transactionType: 'receipt', amount: '', transactionDate: new Date().toISOString().slice(0, 10), notes: '' })
  const [transferForm, setTransferForm] = useState({ source: '', destination: '', amount: '', fee: '0', transactionDate: new Date().toISOString().slice(0, 10), notes: '' })
  const [journal, setJournal] = useState({ debitAccountId: '', creditAccountId: '', amount: '', entryDate: new Date().toISOString().slice(0, 10), description: '' })
  const [error, setError] = useState('')
  const refresh = () => {
    window.desktop.cashList().then((rows) => setCashAccounts(rows as typeof cashAccounts)).catch(() => undefined)
    window.desktop.banksList().then((rows) => setBanks(rows as typeof banks)).catch(() => undefined)
    window.desktop.bankTransactions().then((rows) => setBankTransactions(rows as Array<Record<string, unknown>>)).catch(() => undefined)
    window.desktop.fundsList().then((rows) => setFunds(rows as typeof funds)).catch(() => undefined)
    window.desktop.fundTransfersList().then((rows) => setTransfers(rows as Array<Record<string, unknown>>)).catch(() => undefined)
    window.desktop.accountsList().then((rows) => setAccounts(rows as AccountRow[])).catch(() => undefined)
    window.desktop.cashTransactions().then((rows) => setTransactions(rows as Array<Record<string, unknown>>)).catch(() => undefined)
  }
  useEffect(() => { void refresh() }, [])

  const saveCash = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.cashAccountId || !form.accountId) return
    setError('')
    try {
      await window.desktop.cashSave({
        cashAccountId: Number(form.cashAccountId),
        accountId: Number(form.accountId),
        transactionType: form.transactionType,
        amount: Number(form.amount),
        transactionDate: form.transactionDate,
        notes: form.notes
      })
      setForm({ ...form, amount: '', notes: '' })
      refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  const saveBank = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      await window.desktop.banksSave({
        ...bankForm,
        openingBalance: Number(bankForm.openingBalance)
      })
      setBankForm({ name: '', bankName: '', accountNumber: '', currencyCode: 'YER', openingBalance: '0' })
      refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  const saveBankTransaction = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!bankTransaction.bankAccountId || !bankTransaction.accountId) return
    setError('')
    try {
      await window.desktop.bankTransactionSave({
        ...bankTransaction,
        bankAccountId: Number(bankTransaction.bankAccountId),
        accountId: Number(bankTransaction.accountId),
        amount: Number(bankTransaction.amount)
      })
      setBankTransaction({ ...bankTransaction, amount: '', notes: '' })
      refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  const saveTransfer = async (event: React.FormEvent) => {
    event.preventDefault()
    const [sourceType, sourceId] = transferForm.source.split(':')
    const [destinationType, destinationId] = transferForm.destination.split(':')
    if (!sourceType || !sourceId || !destinationType || !destinationId) return
    setError('')
    try {
      await window.desktop.fundTransferSave({
        sourceType,
        sourceId: Number(sourceId),
        destinationType,
        destinationId: Number(destinationId),
        amount: Number(transferForm.amount),
        fee: Number(transferForm.fee),
        transactionDate: transferForm.transactionDate,
        notes: transferForm.notes
      })
      setTransferForm({ ...transferForm, amount: '', fee: '0', notes: '' })
      refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  const saveJournal = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!journal.debitAccountId || !journal.creditAccountId) return
    setError('')
    try {
      await window.desktop.journalSave({
        debitAccountId: Number(journal.debitAccountId),
        creditAccountId: Number(journal.creditAccountId),
        amount: Number(journal.amount),
        entryDate: journal.entryDate,
        description: journal.description
      })
      setJournal({ ...journal, amount: '', description: '' })
      refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  return (
    <section className="content module-page">
      <div className="metric-grid cash-metrics">{cashAccounts.map((account) => <Metric key={account.id} title={account.name} value={Number(account.balance).toLocaleString('ar-YE')} unit={account.currencyCode} tone="green" />)}</div>
      <div className="module-tabs">
        <button className={tab === 'cash' ? 'active' : ''} onClick={() => setTab('cash')}>سندات الصندوق</button>
        <button className={tab === 'bank' ? 'active' : ''} onClick={() => setTab('bank')}>الحسابات البنكية</button>
        <button className={tab === 'transfer' ? 'active' : ''} onClick={() => setTab('transfer')}>الحوالات</button>
        <button className={tab === 'journal' ? 'active' : ''} onClick={() => setTab('journal')}>قيود اليومية</button>
      </div>
      {tab === 'cash' ? (
        <div className="split-layout">
          <article className="panel form-panel">
            <div className="panel-header"><h2>سند صندوق</h2></div>
            <form onSubmit={saveCash} className="form-grid">
              <label>الصندوق<select required value={form.cashAccountId} onChange={(e) => setForm({ ...form, cashAccountId: e.target.value })}><option value="">اختر الصندوق</option>{cashAccounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
              <label>نوع السند<select value={form.transactionType} onChange={(e) => setForm({ ...form, transactionType: e.target.value })}><option value="receipt">قبض</option><option value="payment">صرف</option></select></label>
              <label>الحساب المقابل<select required value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}><option value="">اختر الحساب</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.code} - {account.name}</option>)}</select></label>
              <label>التاريخ<input type="date" value={form.transactionDate} onChange={(e) => setForm({ ...form, transactionDate: e.target.value })} /></label>
              <label>المبلغ<input type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></label>
              <label>ملاحظات<input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
              <button className="primary-button" type="submit">حفظ وترحيل السند</button>
              {error && <p className="error-message" role="alert">{error}</p>}
            </form>
          </article>
          <DataTable rows={transactions} columns={[
            ['transactionDate', 'التاريخ'], ['transactionType', 'النوع'], ['cashAccountName', 'الصندوق'],
            ['accountName', 'الحساب المقابل'], ['partyName', 'الطرف'], ['amount', 'المبلغ'], ['notes', 'ملاحظات']
          ]} />
        </div>
      ) : tab === 'bank' ? (
        <div className="bank-layout">
          <div className="metric-grid cash-metrics">{banks.map((bank) => <Metric key={bank.id} title={`${bank.bankName} · ${bank.name}`} value={Number(bank.balance).toLocaleString('ar-YE')} unit={bank.currencyCode} tone="blue" />)}</div>
          <div className="split-layout">
            <article className="panel form-panel">
              <div className="panel-header"><h2>إضافة حساب بنكي</h2></div>
              <form onSubmit={saveBank} className="form-grid">
                <label>اسم الحساب<input required value={bankForm.name} onChange={(e) => setBankForm({ ...bankForm, name: e.target.value })} /></label>
                <label>اسم البنك<input required value={bankForm.bankName} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} /></label>
                <label>رقم الحساب<input value={bankForm.accountNumber} onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })} /></label>
                <label>العملة<select value={bankForm.currencyCode} onChange={(e) => setBankForm({ ...bankForm, currencyCode: e.target.value })}><option value="YER">YER - ريال يمني</option><option value="SAR">SAR - ريال سعودي</option></select></label>
                <label>الرصيد الافتتاحي<input type="number" min="0" step="0.01" value={bankForm.openingBalance} onChange={(e) => setBankForm({ ...bankForm, openingBalance: e.target.value })} /></label>
                <button className="primary-button" type="submit">حفظ الحساب البنكي</button>
                {error && <p className="error-message" role="alert">{error}</p>}
              </form>
            </article>
            <article className="panel form-panel">
              <div className="panel-header"><h2>حركة بنكية</h2></div>
              <form onSubmit={saveBankTransaction} className="form-grid">
                <label>الحساب البنكي<select required value={bankTransaction.bankAccountId} onChange={(e) => setBankTransaction({ ...bankTransaction, bankAccountId: e.target.value })}><option value="">اختر البنك</option>{banks.map((bank) => <option key={bank.id} value={bank.id}>{bank.bankName} - {bank.name}</option>)}</select></label>
                <label>النوع<select value={bankTransaction.transactionType} onChange={(e) => setBankTransaction({ ...bankTransaction, transactionType: e.target.value })}><option value="receipt">إيداع</option><option value="payment">سحب</option></select></label>
                <label>الحساب المقابل<select required value={bankTransaction.accountId} onChange={(e) => setBankTransaction({ ...bankTransaction, accountId: e.target.value })}><option value="">اختر الحساب</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.code} - {account.name}</option>)}</select></label>
                <label>التاريخ<input type="date" value={bankTransaction.transactionDate} onChange={(e) => setBankTransaction({ ...bankTransaction, transactionDate: e.target.value })} /></label>
                <label>المبلغ<input type="number" min="0.01" step="0.01" required value={bankTransaction.amount} onChange={(e) => setBankTransaction({ ...bankTransaction, amount: e.target.value })} /></label>
                <label>البيان<input value={bankTransaction.notes} onChange={(e) => setBankTransaction({ ...bankTransaction, notes: e.target.value })} /></label>
                <button className="primary-button" type="submit">ترحيل الحركة</button>
                {error && <p className="error-message" role="alert">{error}</p>}
              </form>
            </article>
          </div>
          <DataTable rows={banks} columns={[['bankName', 'البنك'], ['name', 'الحساب'], ['accountNumber', 'رقم الحساب'], ['currencyCode', 'العملة'], ['balance', 'الرصيد']]} />
          <DataTable rows={bankTransactions} columns={[['transactionDate', 'التاريخ'], ['bankName', 'البنك'], ['bankAccountName', 'الحساب'], ['transactionType', 'نوع الحركة'], ['amount', 'المبلغ'], ['currencyCode', 'العملة'], ['accountName', 'الحساب المقابل'], ['notes', 'البيان']]} />
        </div>
      ) : tab === 'transfer' ? (
        <div className="transfer-layout">
          <article className="panel form-panel">
            <div className="panel-header"><h2>تحويل بين الصناديق والبنوك</h2></div>
            <form onSubmit={saveTransfer} className="form-grid transfer-form">
              <label>من الحساب<select required value={transferForm.source} onChange={(e) => setTransferForm({ ...transferForm, source: e.target.value })}><option value="">اختر المصدر</option>{funds.map((fund) => <option key={fund.key} value={fund.key}>{fund.type === 'cash' ? 'صندوق' : 'بنك'} · {fund.name} · {fund.balance} {fund.currencyCode}</option>)}</select></label>
              <label>إلى الحساب<select required value={transferForm.destination} onChange={(e) => setTransferForm({ ...transferForm, destination: e.target.value })}><option value="">اختر الوجهة</option>{funds.filter((fund) => fund.key !== transferForm.source).map((fund) => <option key={fund.key} value={fund.key}>{fund.type === 'cash' ? 'صندوق' : 'بنك'} · {fund.name} · {fund.balance} {fund.currencyCode}</option>)}</select></label>
              <label>المبلغ<input type="number" min="0.01" step="0.01" required value={transferForm.amount} onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })} /></label>
              <label>العمولة<input type="number" min="0" step="0.01" value={transferForm.fee} onChange={(e) => setTransferForm({ ...transferForm, fee: e.target.value })} /></label>
              <label>التاريخ<input type="date" value={transferForm.transactionDate} onChange={(e) => setTransferForm({ ...transferForm, transactionDate: e.target.value })} /></label>
              <label>البيان<input value={transferForm.notes} onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })} /></label>
              <p className="helper-text">العمولة تُخصم من المصدر وتُرحّل إلى حساب مصروف العمولات. الدفعة الحالية تشترط تطابق العملة والفرع.</p>
              <button className="primary-button" type="submit">تنفيذ وترحيل الحوالة</button>
              {error && <p className="error-message" role="alert">{error}</p>}
            </form>
          </article>
          <DataTable rows={transfers} columns={[
            ['transactionDate', 'التاريخ'], ['sourceName', 'من'], ['destinationName', 'إلى'],
            ['amount', 'المبلغ'], ['fee', 'العمولة'], ['currencyCode', 'العملة'], ['notes', 'البيان']
          ]} />
        </div>
      ) : (
        <div className="split-layout">
          <article className="panel form-panel">
            <div className="panel-header"><h2>قيد يومية متوازن</h2></div>
            <form onSubmit={saveJournal} className="form-grid">
              <label>التاريخ<input type="date" value={journal.entryDate} onChange={(e) => setJournal({ ...journal, entryDate: e.target.value })} /></label>
              <label>مدين<select required value={journal.debitAccountId} onChange={(e) => setJournal({ ...journal, debitAccountId: e.target.value })}><option value="">اختر الحساب</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.code} - {account.name}</option>)}</select></label>
              <label>دائن<select required value={journal.creditAccountId} onChange={(e) => setJournal({ ...journal, creditAccountId: e.target.value })}><option value="">اختر الحساب</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.code} - {account.name}</option>)}</select></label>
              <label>المبلغ<input type="number" min="0.01" step="0.01" required value={journal.amount} onChange={(e) => setJournal({ ...journal, amount: e.target.value })} /></label>
              <label>البيان<input required value={journal.description} onChange={(e) => setJournal({ ...journal, description: e.target.value })} /></label>
              <button className="primary-button" type="submit">ترحيل القيد</button>
              {error && <p className="error-message" role="alert">{error}</p>}
            </form>
          </article>
          <DataTable rows={accounts} columns={[['code', 'الرمز'], ['name', 'الحساب'], ['accountType', 'النوع']]} />
        </div>
      )}
    </section>
  )
}

function Reports() {
  const [data, setData] = useState<{ salesByDay: unknown[]; purchaseByDay: unknown[]; balances: unknown[]; lowStock: unknown[]; accountBalances: unknown[] } | null>(null)
  useEffect(() => { window.desktop.reportsGet().then((value) => setData(value as typeof data)).catch(() => undefined) }, [])
  return (
    <section className="content module-page">
      <div className="dashboard-grid report-layout">
        <article className="panel"><div className="panel-header"><h2>مبيعات يومية</h2></div><DataTable rows={data?.salesByDay ?? []} columns={[['date', 'التاريخ'], ['total', 'الإجمالي']]} /></article>
        <article className="panel"><div className="panel-header"><h2>مشتريات يومية</h2></div><DataTable rows={data?.purchaseByDay ?? []} columns={[['date', 'التاريخ'], ['total', 'الإجمالي']]} /></article>
        <article className="panel"><div className="panel-header"><h2>أصناف منخفضة</h2></div><DataTable rows={data?.lowStock ?? []} columns={[['sku', 'الرمز'], ['name', 'الصنف'], ['quantity', 'الرصيد'], ['reorderLevel', 'حد الطلب']]} /></article>
        <article className="panel"><div className="panel-header"><h2>أرصدة الفواتير المستحقة</h2></div><DataTable rows={data?.balances ?? []} columns={[['invoiceType', 'نوع الفاتورة'], ['balance', 'المتبقي']]} /></article>
        <article className="panel account-balance-panel"><div className="panel-header"><h2>ميزان مراجعة الحسابات</h2></div><DataTable rows={data?.accountBalances ?? []} columns={[['code', 'الرمز'], ['name', 'الحساب'], ['currencyCode', 'العملة'], ['debit', 'مدين'], ['credit', 'دائن'], ['balance', 'الصافي']]} /></article>
      </div>
    </section>
  )
}

function UsersAndPermissions() {
  const [users, setUsers] = useState<Array<{ id: number; username: string; displayName: string; roleName: string; branchName: string }>>([])
  const [roles, setRoles] = useState<Array<{ id: number; name: string; description: string }>>([])
  const [rolePermissions, setRolePermissions] = useState<Array<{ roleId: number; resource: string; action: string }>>([])
  const [form, setForm] = useState({ username: '', displayName: '', roleId: '' })
  const [roleForm, setRoleForm] = useState({ name: '', description: '' })
  const [selectedRoleId, setSelectedRoleId] = useState('')
  const [selectedPermissions, setSelectedPermissions] = useState<Array<{ resource: string; action: string }>>([])
  const [error, setError] = useState('')
  const resources: Array<[string, string]> = [
    ['dashboard', 'لوحة التحكم'], ['accounts', 'الحسابات'], ['parties', 'الأطراف'],
    ['inventory', 'المخزون'], ['invoices', 'الفواتير'], ['cash', 'الصناديق والمحاسبة'],
    ['reports', 'التقارير'], ['users', 'المستخدمون والأدوار'], ['backup', 'النسخ والبحث']
  ]
  const refresh = () => {
    window.desktop.usersList().then((rows) => setUsers(rows as typeof users)).catch(() => undefined)
    window.desktop.rolesList().then((rows) => {
      const loaded = rows as typeof roles
      setRoles(loaded)
      setSelectedRoleId((current) => current || String(loaded[0]?.id ?? ''))
    }).catch(() => undefined)
    window.desktop.rolePermissionsList().then((rows) => setRolePermissions(rows as typeof rolePermissions)).catch(() => undefined)
  }
  useEffect(() => { void refresh() }, [])

  useEffect(() => {
    setSelectedPermissions(rolePermissions
      .filter((permission) => permission.roleId === Number(selectedRoleId))
      .map(({ resource, action }) => ({ resource, action })))
  }, [selectedRoleId, rolePermissions])

  const savePermissions = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selectedRoleId) return
    setError('')
    try {
      await window.desktop.rolePermissionsSave({ roleId: Number(selectedRoleId), permissions: selectedPermissions })
      refresh()
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  return (
    <section className="content module-page">
      <div className="split-layout">
        <article className="panel form-panel">
          <div className="panel-header"><h2>مستخدم جديد</h2></div>
          <form onSubmit={async (event) => { event.preventDefault(); await window.desktop.usersSave({ username: form.username, displayName: form.displayName, roleId: form.roleId ? Number(form.roleId) : undefined }); setForm({ username: '', displayName: '', roleId: '' }); refresh() }} className="form-grid">
            <label>اسم الدخول<input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required /></label>
            <label>الاسم الظاهر<input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required /></label>
            <label>الدور<select value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}><option value="">مدير النظام افتراضياً</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
            <button className="primary-button" type="submit">حفظ المستخدم</button>
          </form>
        </article>
        <DataTable rows={users} columns={[['username', 'اسم الدخول'], ['displayName', 'الاسم'], ['roleName', 'الدور'], ['branchName', 'الفرع']]} />
      </div>
      <div className="split-layout role-layout">
        <article className="panel form-panel">
          <div className="panel-header"><h2>إنشاء دور</h2></div>
          <form onSubmit={async (event) => {
            event.preventDefault()
            setError('')
            try {
              await window.desktop.rolesSave(roleForm)
              setRoleForm({ name: '', description: '' })
              refresh()
            } catch (reason) {
              setError(getErrorMessage(reason))
            }
          }} className="form-grid">
            <label>اسم الدور<input required value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} /></label>
            <label>الوصف<input value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} /></label>
            <button className="primary-button" type="submit">حفظ الدور</button>
            {error && <p className="error-message" role="alert">{error}</p>}
          </form>
        </article>
        <article className="panel form-panel">
          <div className="panel-header"><h2>صلاحيات الدور</h2></div>
          <form onSubmit={savePermissions} className="form-grid">
            <label>الدور<select required value={selectedRoleId} onChange={(e) => setSelectedRoleId(e.target.value)}><option value="">اختر الدور</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
            <div className="permission-grid">
              {resources.map(([resource, label]) => (
                <div key={resource}>
                  <strong>{label}</strong>
                  {(['read', 'write'] as const).map((action) => {
                    const checked = selectedPermissions.some((permission) => permission.resource === resource && permission.action === action)
                    return <label key={action}><input type="checkbox" checked={checked} onChange={(event) => {
                      setSelectedPermissions((current) => event.target.checked
                        ? [...current, { resource, action }]
                        : current.filter((permission) => permission.resource !== resource || permission.action !== action))
                    }} />{action === 'read' ? 'عرض' : 'إضافة/تعديل'}</label>
                  })}
                </div>
              ))}
            </div>
            <button className="primary-button" type="submit" disabled={!selectedRoleId}>حفظ الصلاحيات</button>
            {error && <p className="error-message" role="alert">{error}</p>}
            <p className="helper-text">تُحفظ الأذونات حسب الدور. يتطلب تطبيقها على المستخدمين تفعيل تسجيل دخول وهوية مستخدم أولاً.</p>
          </form>
        </article>
      </div>
    </section>
  )
}

function BackupAndSearch() {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<{ parties: unknown[]; products: unknown[]; invoices: unknown[] } | null>(null)
  const [message, setMessage] = useState('')
  const search = async () => {
    if (!query.trim()) return
    setResult(await window.desktop.searchGlobal(query) as typeof result)
  }
  return (
    <section className="content module-page">
      <article className="panel">
        <div className="panel-header"><h2>البحث السريع والنسخ الاحتياطي</h2></div>
        <div className="form-grid backup-grid">
          <div className="search-inline"><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث باسم عميل، صنف، رقم فاتورة..." onKeyDown={(e) => { if (e.key === 'Enter') void search() }} /><button className="primary-button" type="button" onClick={() => void search()}>بحث</button></div>
          <button className="secondary-button wide-button" type="button" onClick={async () => { const path = await window.desktop.backupCreate(); setMessage(`تم إنشاء النسخة: ${path}`) }}>إنشاء نسخة احتياطية SQLite</button>
          {message && <p className="success-message">{message}</p>}
        </div>
      </article>
      {result && <div className="dashboard-grid report-layout search-results">
        <article className="panel"><div className="panel-header"><h2>العملاء والموردون</h2></div><DataTable rows={result.parties} columns={[['name', 'الاسم'], ['phone', 'الهاتف'], ['partyType', 'النوع']]} /></article>
        <article className="panel"><div className="panel-header"><h2>الأصناف</h2></div><DataTable rows={result.products} columns={[['sku', 'الرمز'], ['name', 'الصنف'], ['salePrice', 'سعر البيع']]} /></article>
        <article className="panel"><div className="panel-header"><h2>الفواتير</h2></div><DataTable rows={result.invoices} columns={[['invoiceNumber', 'الرقم'], ['invoiceType', 'النوع'], ['total', 'الإجمالي']]} /></article>
      </div>}
    </section>
  )
}
