import { useEffect, useMemo, useState } from './react-lite.js'

const CATEGORIES = ['Food', 'Groceries', 'Transportation', 'Entertainment', 'Electronics', 'Rent', 'Bills', 'Other']
const FREQUENCIES = ['Monthly', 'Yearly', 'Weekly', 'One-time']
const TAX_TYPES = ['Monthly amount', 'Yearly amount', 'Percentage']
const PERIODS = ['Daily', 'Weekly', 'Monthly', 'Yearly', 'All Time']
const STORAGE_KEYS = {
  transactions: 'spendwise.transactions',
  creditCards: 'spendwise.creditCards',
  incomeSources: 'spendwise.incomeSources',
  fixedBills: 'spendwise.fixedBills',
  subscriptions: 'spendwise.subscriptions',
  savingsGoals: 'spendwise.savingsGoals',
  emergencyFundGoals: 'spendwise.emergencyFundGoals',
  otherDeductions: 'spendwise.otherDeductions',
  taxSettings: 'spendwise.taxSettings',
  setupExpanded: 'spendwise.setupExpanded',
}

const ITEM_SECTIONS = [
  { key: 'incomeSources', title: 'Income Sources', button: '+ Add Income Source', empty: 'No income sources yet.' },
  { key: 'fixedBills', title: 'Fixed Bills', button: '+ Add Fixed Bill', empty: 'No fixed bills yet.' },
  { key: 'subscriptions', title: 'Subscriptions', button: '+ Add Subscription', empty: 'No subscriptions yet.' },
  { key: 'savingsGoals', title: 'Savings Goals', button: '+ Add Savings Goal', empty: 'No savings goals yet.' },
  { key: 'emergencyFundGoals', title: 'Emergency Fund Goals', button: '+ Add Emergency Fund Goal', empty: 'No emergency fund goals yet.' },
  { key: 'otherDeductions', title: 'Other Deductions', button: '+ Add Other Deduction', empty: 'No other deductions yet.' },
]

const todayString = () => new Date().toISOString().slice(0, 10)
const timeString = () => new Date().toTimeString().slice(0, 5)
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
const currency = (value) => Number(value || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD' })
const percent = (value) => `${Number(value || 0).toFixed(1)}%`
const numeric = (value) => Number.parseFloat(value) || 0

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function useLocalStorageState(key, fallback) {
  const [value, setValue] = useState(() => readStorage(key, fallback))
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  return [value, setValue]
}

function inferCategory(description) {
  const text = description.toLowerCase()
  const rules = [
    ['Food', ['coffee', 'lunch', 'dinner', 'burger', 'restaurant']],
    ['Groceries', ['milk', 'eggs', 'bread', 'supermarket', 'fruit', 'vegetables']],
    ['Transportation', ['bus', 'train', 'taxi', 'uber', 'gas', 'parking']],
    ['Entertainment', ['movie', 'game', 'netflix', 'concert']],
    ['Electronics', ['laptop', 'phone', 'charger', 'headphones']],
    ['Rent', ['rent', 'apartment']],
    ['Bills', ['electricity', 'water', 'internet', 'phone bill']],
  ]
  return rules.find(([, words]) => words.some((word) => text.includes(word)))?.[0] || 'Other'
}

function normalizedTransaction(tx) {
  return {
    ...tx,
    amount: numeric(tx.amount),
    paymentMethod: tx.paymentMethod || 'Cash',
    creditCardId: tx.creditCardId || '',
    category: tx.category || inferCategory(tx.description || ''),
    date: tx.date || todayString(),
    time: tx.time || '12:00',
  }
}

function isSameMonth(dateString, now = new Date()) {
  if (!dateString) return false
  const date = new Date(`${dateString}T12:00:00`)
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
}

function isToday(dateString, now = new Date()) {
  return dateString === now.toISOString().slice(0, 10)
}

function isInPeriod(dateString, period) {
  if (period === 'All Time') return true
  const now = new Date()
  const date = new Date(`${dateString}T12:00:00`)
  if (period === 'Daily') return isToday(dateString, now)
  if (period === 'Monthly') return isSameMonth(dateString, now)
  if (period === 'Yearly') return date.getFullYear() === now.getFullYear()
  if (period === 'Weekly') {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    start.setDate(now.getDate() - now.getDay())
    const end = new Date(start)
    end.setDate(start.getDate() + 6)
    end.setHours(23, 59, 59, 999)
    return date >= start && date <= end
  }
  return true
}

function monthlyEquivalent(item, now = new Date()) {
  const amount = numeric(item.amount)
  if (item.frequency === 'Yearly') return amount / 12
  if (item.frequency === 'Weekly') return (amount * 52) / 12
  if (item.frequency === 'One-time') return isSameMonth(item.date, now) ? amount : 0
  return amount
}

function sectionMonthlyTotal(items) {
  return items.reduce((sum, item) => sum + monthlyEquivalent(item), 0)
}

function calculateTax(taxSettings, monthlyIncome) {
  const amount = numeric(taxSettings.amount)
  if (taxSettings.type === 'Yearly amount') return amount / 12
  if (taxSettings.type === 'Percentage') return monthlyIncome * (amount / 100)
  return amount
}

function cardMetrics(card, transactions) {
  const limit = numeric(card.limit)
  const balance = numeric(card.balance)
  const spentThisMonth = transactions
    .filter((tx) => tx.paymentMethod === 'Credit Card' && tx.creditCardId === card.id && isSameMonth(tx.date))
    .reduce((sum, tx) => sum + numeric(tx.amount), 0)
  const used = balance + spentThisMonth
  const left = limit - used
  const utilization = limit > 0 ? (used / limit) * 100 : 0
  return { limit, balance, spentThisMonth, used, left, utilization }
}

const inputClass = 'w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm outline-none transition focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100'
const labelClass = 'text-xs font-semibold uppercase tracking-wide text-slate-500'
const primaryButton = 'rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700'
const ghostButton = 'rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50'
const dangerButton = 'rounded-2xl bg-rose-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-rose-700'

function MetricCard({ title, value, helper, tone = 'white' }) {
  const tones = {
    white: 'bg-white border-slate-100',
    green: 'bg-emerald-600 text-white border-emerald-500',
    amber: 'bg-amber-50 border-amber-200',
    blue: 'bg-sky-50 border-sky-200',
  }
  return (
    <div className={`rounded-3xl border p-5 shadow-soft ${tones[tone]}`}>
      <p className={`text-sm font-semibold ${tone === 'green' ? 'text-emerald-50' : 'text-slate-500'}`}>{title}</p>
      <p className="mt-2 text-2xl font-black tracking-tight">{value}</p>
      {helper && <p className={`mt-2 text-xs leading-5 ${tone === 'green' ? 'text-emerald-50' : 'text-slate-500'}`}>{helper}</p>}
    </div>
  )
}

function WarningCard({ children }) {
  return <div className="rounded-3xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">⚠️ {children}</div>
}

function AddTransactionForm({ onAdd, creditCards }) {
  const [form, setForm] = useState({ amount: '', description: '', category: 'Other', date: todayString(), time: timeString(), onCredit: false, creditCardId: '' })
  const [categoryTouched, setCategoryTouched] = useState(false)
  const suggestedCategory = useMemo(() => inferCategory(form.description), [form.description])

  useEffect(() => {
    if (!categoryTouched) setForm((current) => ({ ...current, category: suggestedCategory }))
  }, [suggestedCategory, categoryTouched])

  const submit = (event) => {
    event.preventDefault()
    if (!numeric(form.amount) || !form.description.trim()) return
    onAdd({
      id: uid(),
      amount: numeric(form.amount),
      description: form.description.trim(),
      category: form.category,
      date: form.date,
      time: form.time,
      createdAt: new Date().toISOString(),
      paymentMethod: form.onCredit ? 'Credit Card' : 'Cash',
      creditCardId: form.onCredit ? form.creditCardId : '',
    })
    setForm({ amount: '', description: '', category: 'Other', date: todayString(), time: timeString(), onCredit: false, creditCardId: '' })
    setCategoryTouched(false)
  }

  return (
    <form onSubmit={submit} className="rounded-[2rem] border border-white/70 bg-white/95 p-5 shadow-soft sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-emerald-600">Quick add</p>
          <h2 className="mt-1 text-2xl font-black text-slate-950">What did you buy?</h2>
        </div>
        <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">Preview: {form.category}</div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <label className="space-y-2">
          <span className={labelClass}>Amount</span>
          <input className={inputClass} type="number" min="0" step="0.01" placeholder="24.50" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
        </label>
        <label className="space-y-2">
          <span className={labelClass}>Description</span>
          <input className={inputClass} placeholder="coffee, rent, gas..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
        </label>
        <label className="space-y-2">
          <span className={labelClass}>Date</span>
          <input className={inputClass} type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
        </label>
        <label className="space-y-2">
          <span className={labelClass}>Time</span>
          <input className={inputClass} type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} required />
        </label>
        <label className="space-y-2">
          <span className={labelClass}>Category</span>
          <select className={inputClass} value={form.category} onChange={(e) => { setCategoryTouched(true); setForm({ ...form, category: e.target.value }) }}>
            {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
          <label className="flex items-center gap-3 text-sm font-bold text-slate-700">
            <input type="checkbox" className="h-5 w-5 rounded border-slate-300 text-emerald-600" checked={form.onCredit} onChange={(e) => setForm({ ...form, onCredit: e.target.checked })} />
            Spent on Credit Card
          </label>
          {form.onCredit && (
            <div className="mt-3 space-y-2">
              <select className={inputClass} value={form.creditCardId} onChange={(e) => setForm({ ...form, creditCardId: e.target.value })}>
                <option value="">General credit card spending</option>
                {creditCards.map((card) => <option key={card.id} value={card.id}>{card.name}</option>)}
              </select>
              {creditCards.length === 0 && <p className="text-xs text-slate-500">No credit cards have been added yet. You can still save this as general credit card spending.</p>}
            </div>
          )}
        </div>
      </div>
      <button className={`${primaryButton} mt-5 w-full sm:w-auto`} type="submit">Save transaction</button>
    </form>
  )
}

function Summary({ transactions }) {
  const [period, setPeriod] = useState('Monthly')
  const filtered = useMemo(() => transactions.filter((tx) => isInPeriod(tx.date, period)), [transactions, period])
  const total = filtered.reduce((sum, tx) => sum + numeric(tx.amount), 0)
  const byCategory = CATEGORIES.map((category) => ({ category, total: filtered.filter((tx) => tx.category === category).reduce((sum, tx) => sum + numeric(tx.amount), 0) })).filter((row) => row.total > 0)

  return (
    <section className="rounded-[2rem] bg-slate-950 p-5 text-white shadow-soft sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-emerald-300">Summary</p>
          <h2 className="mt-1 text-2xl font-black">Spending snapshot</h2>
        </div>
        <select className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-bold text-white outline-none" value={period} onChange={(e) => setPeriod(e.target.value)}>
          {PERIODS.map((option) => <option className="text-slate-900" key={option}>{option}</option>)}
        </select>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl bg-white/10 p-5"><p className="text-sm text-slate-300">Total spent</p><p className="mt-2 text-3xl font-black">{currency(total)}</p></div>
        <div className="rounded-3xl bg-white/10 p-5"><p className="text-sm text-slate-300">Transactions</p><p className="mt-2 text-3xl font-black">{filtered.length}</p></div>
      </div>
      <div className="mt-5 space-y-3">
        <p className="text-sm font-bold text-slate-300">Spending by category</p>
        {byCategory.length === 0 ? <p className="text-sm text-slate-400">No spending in this period yet.</p> : byCategory.map((row) => (
          <div key={row.category} className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3"><span>{row.category}</span><strong>{currency(row.total)}</strong></div>
        ))}
      </div>
    </section>
  )
}

function TransactionCard({ tx, creditCards, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [draft, setDraft] = useState(tx)
  useEffect(() => setDraft(tx), [tx])
  const cardName = creditCards.find((card) => card.id === tx.creditCardId)?.name
  const isCredit = (draft.paymentMethod || 'Cash') === 'Credit Card'

  const save = () => {
    onUpdate(tx.id, { ...draft, amount: numeric(draft.amount), paymentMethod: isCredit ? 'Credit Card' : 'Cash', creditCardId: isCredit ? draft.creditCardId : '' })
    setEditing(false)
    setConfirming(false)
  }

  if (editing) {
    return (
      <article className="rounded-3xl border border-emerald-200 bg-white p-5 shadow-soft">
        <div className="grid gap-3 md:grid-cols-2">
          <input className={inputClass} type="number" min="0" step="0.01" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} />
          <input className={inputClass} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          <select className={inputClass} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select>
          <input className={inputClass} type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          <input className={inputClass} type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold"><input type="checkbox" checked={isCredit} onChange={(e) => setDraft({ ...draft, paymentMethod: e.target.checked ? 'Credit Card' : 'Cash' })} />Spent on Credit Card</label>
          {isCredit && <select className={`${inputClass} md:col-span-2`} value={draft.creditCardId || ''} onChange={(e) => setDraft({ ...draft, creditCardId: e.target.value })}><option value="">General credit card spending</option>{creditCards.map((card) => <option key={card.id} value={card.id}>{card.name}</option>)}</select>}
        </div>
        {confirming && <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"><p className="font-bold">Are you sure you want to delete this transaction?</p><div className="mt-3 flex flex-wrap gap-2"><button className={dangerButton} onClick={() => onDelete(tx.id)}>Confirm Delete</button><button className={ghostButton} onClick={() => setConfirming(false)}>Cancel</button></div></div>}
        <div className="mt-4 flex flex-wrap gap-2"><button className={primaryButton} onClick={save}>Save Changes</button><button className={ghostButton} onClick={() => { setDraft(tx); setEditing(false); setConfirming(false) }}>Cancel</button><button className={dangerButton} onClick={() => setConfirming(true)}>Delete</button></div>
      </article>
    )
  }

  return (
    <article className="rounded-3xl border border-white bg-white p-5 shadow-soft">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-2xl font-black text-slate-950">{currency(tx.amount)}</p>
          <p className="mt-1 font-semibold text-slate-700">{tx.description}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-slate-500"><span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">{tx.category}</span><span>{tx.date} at {tx.time}</span><span>Payment: {tx.paymentMethod || 'Cash'}{cardName ? ` · ${cardName}` : ''}</span></div>
        </div>
        <button className={ghostButton} onClick={() => setEditing(true)}>Edit</button>
      </div>
    </article>
  )
}

function TransactionList({ transactions, setTransactions, creditCards }) {
  const [sortOrder, setSortOrder] = useState('newest')
  const sorted = useMemo(() => [...transactions].sort((a, b) => {
    const diff = new Date(`${a.date}T${a.time || '00:00'}`) - new Date(`${b.date}T${b.time || '00:00'}`)
    return sortOrder === 'newest' ? -diff : diff
  }), [transactions, sortOrder])

  const update = (id, updated) => setTransactions((items) => items.map((item) => item.id === id ? normalizedTransaction({ ...item, ...updated }) : item))
  const remove = (id) => setTransactions((items) => items.filter((item) => item.id !== id))

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h2 className="text-2xl font-black text-slate-950">Transactions</h2><select className={inputClass} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></div>
      {sorted.length === 0 ? <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-8 text-center text-slate-500">No transactions yet. Add your first purchase above.</div> : sorted.map((tx) => <TransactionCard key={tx.id} tx={tx} creditCards={creditCards} onUpdate={update} onDelete={remove} />)}
    </section>
  )
}

function ItemManager({ config, items, setItems }) {
  const blank = { name: '', amount: '', frequency: 'Monthly', date: todayString() }
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(blank)
  const [editingId, setEditingId] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const [draft, setDraft] = useState(blank)
  const saveNew = () => {
    if (!form.name.trim() || !numeric(form.amount)) return
    setItems((existing) => [...existing, { ...form, id: uid(), name: form.name.trim(), amount: numeric(form.amount) }])
    setForm(blank)
    setShowForm(false)
  }
  const saveEdit = (id) => {
    setItems((existing) => existing.map((item) => item.id === id ? { ...item, ...draft, amount: numeric(draft.amount), name: draft.name.trim() } : item))
    setEditingId('')
    setConfirmId('')
  }
  const remove = (id) => setItems((existing) => existing.filter((item) => item.id !== id))
  const FormFields = ({ value, onChange }) => <div className="grid gap-3 md:grid-cols-4"><input className={inputClass} placeholder="Name" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} /><input className={inputClass} type="number" min="0" step="0.01" placeholder="Amount" value={value.amount} onChange={(e) => onChange({ ...value, amount: e.target.value })} /><select className={inputClass} value={value.frequency} onChange={(e) => onChange({ ...value, frequency: e.target.value })}>{FREQUENCIES.map((frequency) => <option key={frequency}>{frequency}</option>)}</select>{value.frequency === 'One-time' && <input className={inputClass} type="date" value={value.date} onChange={(e) => onChange({ ...value, date: e.target.value })} />}</div>

  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-xl font-black">{config.title}</h3><p className="text-sm text-slate-500">Monthly total: {currency(sectionMonthlyTotal(items))}</p></div><button className={ghostButton} onClick={() => setShowForm(!showForm)}>{config.button}</button></div>
      {showForm && <div className="mt-4 rounded-3xl bg-slate-50 p-4"><FormFields value={form} onChange={setForm} /><div className="mt-3 flex gap-2"><button className={primaryButton} onClick={saveNew}>Save</button><button className={ghostButton} onClick={() => { setShowForm(false); setForm(blank) }}>Cancel</button></div></div>}
      <div className="mt-4 space-y-3">{items.length === 0 ? <p className="text-sm text-slate-500">{config.empty}</p> : items.map((item) => editingId === item.id ? <div key={item.id} className="rounded-3xl border border-emerald-200 p-4"><FormFields value={draft} onChange={setDraft} />{confirmId === item.id && <div className="mt-3 rounded-2xl bg-rose-50 p-3 text-sm font-bold text-rose-900">Delete this item?<div className="mt-2 flex gap-2"><button className={dangerButton} onClick={() => remove(item.id)}>Confirm Delete</button><button className={ghostButton} onClick={() => setConfirmId('')}>Cancel</button></div></div>}<div className="mt-3 flex flex-wrap gap-2"><button className={primaryButton} onClick={() => saveEdit(item.id)}>Save Changes</button><button className={ghostButton} onClick={() => setEditingId('')}>Cancel</button><button className={dangerButton} onClick={() => setConfirmId(item.id)}>Delete</button></div></div> : <div key={item.id} className="flex flex-col gap-3 rounded-3xl bg-slate-50 p-4 md:flex-row md:items-center md:justify-between"><div><p className="font-black">{item.name}</p><p className="text-sm text-slate-500">{currency(item.amount)} · {item.frequency}{item.frequency === 'One-time' ? ` · ${item.date}` : ''} · Monthly equivalent {currency(monthlyEquivalent(item))}</p></div><div className="flex gap-2"><button className={ghostButton} onClick={() => { setDraft(item); setEditingId(item.id) }}>Edit</button></div></div>)}</div>
    </section>
  )
}

function TaxSettings({ taxSettings, setTaxSettings, monthlyIncome }) {
  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-5">
      <h3 className="text-xl font-black">Taxes</h3>
      <p className="mt-1 text-sm text-slate-500">Estimated monthly tax: {currency(calculateTax(taxSettings, monthlyIncome))}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2"><input className={inputClass} type="number" min="0" step="0.01" value={taxSettings.amount} onChange={(e) => setTaxSettings({ ...taxSettings, amount: e.target.value })} placeholder="Tax amount" /><select className={inputClass} value={taxSettings.type} onChange={(e) => setTaxSettings({ ...taxSettings, type: e.target.value })}>{TAX_TYPES.map((type) => <option key={type}>{type}</option>)}</select></div>
    </section>
  )
}

function CreditCardTracker({ creditCards, setCreditCards, transactions, moneyLeftThisMonth }) {
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', limit: '', balance: '', dueDay: 1 })
  const [editingId, setEditingId] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const [draft, setDraft] = useState(form)
  const metrics = creditCards.map((card) => ({ card, ...cardMetrics(card, transactions) }))
  const totals = metrics.reduce((acc, row) => ({ limit: acc.limit + row.limit, used: acc.used + row.used, left: acc.left + row.left, spent: acc.spent + row.spentThisMonth }), { limit: 0, used: 0, left: 0, spent: 0 })
  const averageUtilization = totals.limit > 0 ? (totals.used / totals.limit) * 100 : 0
  const saveCard = () => { if (!form.name.trim()) return; setCreditCards((cards) => [...cards, { id: uid(), name: form.name.trim(), limit: numeric(form.limit), balance: numeric(form.balance), dueDay: Math.min(31, Math.max(1, Number(form.dueDay) || 1)) }]); setForm({ name: '', limit: '', balance: '', dueDay: 1 }); setShowForm(false) }
  const saveEdit = (id) => { setCreditCards((cards) => cards.map((card) => card.id === id ? { ...card, ...draft, limit: numeric(draft.limit), balance: numeric(draft.balance), dueDay: Math.min(31, Math.max(1, Number(draft.dueDay) || 1)) } : card)); setEditingId(''); setConfirmId('') }
  const remove = (id) => setCreditCards((cards) => cards.filter((card) => card.id !== id))
  const Fields = ({ value, onChange }) => <div className="grid gap-3 md:grid-cols-4"><input className={inputClass} placeholder="Card name" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} /><input className={inputClass} type="number" min="0" step="0.01" placeholder="Credit limit" value={value.limit} onChange={(e) => onChange({ ...value, limit: e.target.value })} /><input className={inputClass} type="number" min="0" step="0.01" placeholder="Current/previous balance" value={value.balance} onChange={(e) => onChange({ ...value, balance: e.target.value })} /><input className={inputClass} type="number" min="1" max="31" placeholder="Due day" value={value.dueDay} onChange={(e) => onChange({ ...value, dueDay: e.target.value })} /></div>
  return (
    <section className="space-y-5 rounded-[2rem] border border-slate-100 bg-white p-5 shadow-soft sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.25em] text-emerald-600">Credit cards</p><h2 className="mt-1 text-2xl font-black">Credit Card Tracker</h2></div><button className={ghostButton} onClick={() => setShowForm(!showForm)}>+ Add Credit Card</button></div>
      <div className="grid gap-4 md:grid-cols-5"><MetricCard title="Total Credit Limit" value={currency(totals.limit)} /><MetricCard title="Total Credit Used" value={currency(totals.used)} /><MetricCard title="Total Credit Left" value={currency(totals.left)} /><MetricCard title="Average Utilization" value={percent(averageUtilization)} /><MetricCard title="Credit Spent This Month" value={currency(totals.spent)} /></div>
      {showForm && <div className="rounded-3xl bg-slate-50 p-4"><Fields value={form} onChange={setForm} /><div className="mt-3 flex gap-2"><button className={primaryButton} onClick={saveCard}>Save Card</button><button className={ghostButton} onClick={() => setShowForm(false)}>Cancel</button></div></div>}
      <div className="space-y-3">{metrics.length === 0 ? <p className="text-sm text-slate-500">No credit cards yet.</p> : metrics.map(({ card, ...m }) => editingId === card.id ? <div key={card.id} className="rounded-3xl border border-emerald-200 p-4"><Fields value={draft} onChange={setDraft} />{confirmId === card.id && <div className="mt-3 rounded-2xl bg-rose-50 p-3 text-sm font-bold text-rose-900">Delete this credit card?<div className="mt-2 flex gap-2"><button className={dangerButton} onClick={() => remove(card.id)}>Confirm Delete</button><button className={ghostButton} onClick={() => setConfirmId('')}>Cancel</button></div></div>}<div className="mt-3 flex gap-2"><button className={primaryButton} onClick={() => saveEdit(card.id)}>Save Changes</button><button className={ghostButton} onClick={() => setEditingId('')}>Cancel</button><button className={dangerButton} onClick={() => setConfirmId(card.id)}>Delete</button></div></div> : <div key={card.id} className="rounded-3xl bg-slate-50 p-4"><div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"><div><p className="text-lg font-black">{card.name}</p><p className="text-sm text-slate-500">Limit {currency(m.limit)} · Balance {currency(m.balance)} · Due day {card.dueDay}</p></div><div className="flex gap-2"><button className={ghostButton} onClick={() => { setDraft(card); setEditingId(card.id) }}>Edit</button><button className={dangerButton} onClick={() => { setDraft(card); setEditingId(card.id); setConfirmId(card.id) }}>Delete</button></div></div><div className="mt-4 grid gap-3 md:grid-cols-4"><MetricCard title="Spent This Month" value={currency(m.spentThisMonth)} /><MetricCard title="Total Used" value={currency(m.used)} /><MetricCard title="Credit Left" value={currency(m.left)} /><MetricCard title="Utilization" value={percent(m.utilization)} /></div></div>)}</div>
      <div className="space-y-3">{metrics.filter((row) => row.utilization > 70).map((row) => <WarningCard key={`${row.card.id}-util`}>High utilization on {row.card.name}. Consider keeping credit utilization below 70%.</WarningCard>)}{metrics.filter((row) => row.left < 0).map((row) => <WarningCard key={`${row.card.id}-limit`}>{row.card.name} exceeded its credit limit.</WarningCard>)}{totals.spent > moneyLeftThisMonth && totals.spent > 0 && <WarningCard>Credit card spending is higher than the remaining monthly budget.</WarningCard>}</div>
    </section>
  )
}

function AdvancedMode(props) {
  const { transactions, creditCards, setCreditCards, taxSettings, setTaxSettings, setupExpanded, setSetupExpanded, onBack, itemState } = props
  const monthlyIncome = sectionMonthlyTotal(itemState.incomeSources.items)
  const taxMonthly = calculateTax(taxSettings, monthlyIncome)
  const deductions = ITEM_SECTIONS.filter((section) => section.key !== 'incomeSources').reduce((sum, section) => sum + sectionMonthlyTotal(itemState[section.key].items), 0)
  const plannedMonthlyBudget = monthlyIncome - taxMonthly - deductions
  const spentThisMonth = transactions.filter((tx) => isSameMonth(tx.date)).reduce((sum, tx) => sum + numeric(tx.amount), 0)
  const moneyLeftThisMonth = plannedMonthlyBudget - spentThisMonth
  const today = new Date()
  const daysLeft = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - today.getDate() + 1
  const plannedDailyBudget = daysLeft > 0 ? moneyLeftThisMonth / daysLeft : 0
  const spentToday = transactions.filter((tx) => isToday(tx.date)).reduce((sum, tx) => sum + numeric(tx.amount), 0)
  const moneyLeftToday = plannedDailyBudget - spentToday
  const savedToday = Math.max(0, moneyLeftToday)
  const creditMetrics = creditCards.map((card) => cardMetrics(card, transactions))
  const totalCreditLimit = creditMetrics.reduce((sum, row) => sum + row.limit, 0)
  const totalCreditUsed = creditMetrics.reduce((sum, row) => sum + row.used, 0)
  const totalCreditLeft = creditMetrics.reduce((sum, row) => sum + row.left, 0)
  const averageUtilization = totalCreditLimit > 0 ? (totalCreditUsed / totalCreditLimit) * 100 : 0

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-slate-50 to-sky-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 rounded-[2rem] bg-slate-950 p-6 text-white shadow-soft md:flex-row md:items-center md:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.3em] text-emerald-300">Advanced Mode</p><h1 className="mt-2 text-4xl font-black">Financial Dashboard</h1><p className="mt-2 max-w-2xl text-slate-300">Plan income, deductions, daily spending, and credit card usage without any backend or banking connection.</p></div><button className="rounded-2xl bg-white px-4 py-3 text-sm font-black text-slate-950" onClick={onBack}>Back to Simple Mode</button></header>
        <section className="space-y-5 rounded-[2rem] border border-white bg-white/90 p-5 shadow-soft sm:p-6">
          <div><p className="text-sm font-bold uppercase tracking-[0.25em] text-emerald-600">Overview</p><h2 className="mt-1 text-2xl font-black">Financial Overview</h2></div>
          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6"><MetricCard title="Monthly Income" value={currency(monthlyIncome)} helper="Monthly equivalent of all active income sources." /><MetricCard title="Planned Monthly Budget" value={currency(plannedMonthlyBudget)} helper="Income minus taxes, bills, goals, and deductions." /><MetricCard title="Spent This Month" value={currency(spentThisMonth)} /><MetricCard title="Money Left This Month" value={currency(moneyLeftThisMonth)} tone={moneyLeftThisMonth < 0 ? 'amber' : 'green'} helper="Planned budget minus current-month transactions." /><MetricCard title="Planned Daily Budget" value={currency(plannedDailyBudget)} helper="Money left divided by days left in the month, including today." /><MetricCard title="Credit Summary" value={currency(totalCreditUsed)} helper={`Left ${currency(totalCreditLeft)} · Avg utilization ${percent(averageUtilization)}`} tone="blue" /></div>
          <div className="grid gap-4 md:grid-cols-4"><MetricCard title="Planned Daily Budget" value={currency(plannedDailyBudget)} /><MetricCard title="Spent Today" value={currency(spentToday)} /><MetricCard title="Money Left Today" value={currency(moneyLeftToday)} tone={moneyLeftToday < 0 ? 'amber' : 'white'} /><MetricCard title="Money Not Spent / Saved" value={currency(savedToday)} helper="Only positive daily money left counts as saved." /></div>
          <div className="space-y-3">{moneyLeftThisMonth < 0 && <WarningCard>You are over your planned monthly budget.</WarningCard>}{moneyLeftToday < 0 && <WarningCard>You spent more than today’s planned budget.</WarningCard>}</div>
        </section>
        <section className="rounded-[2rem] border border-white bg-white/90 p-5 shadow-soft sm:p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"><div><h2 className="text-2xl font-black">Income, Taxes, Bills, and Goals Setup</h2><p className="mt-1 text-sm text-slate-500">Income {currency(monthlyIncome)} · Taxes {currency(taxMonthly)} · Deductions {currency(deductions)}. Values are used even while hidden.</p></div><button className={ghostButton} onClick={() => setSetupExpanded(!setupExpanded)}>{setupExpanded ? 'Hide Details' : 'Show Details'}</button></div>
          {setupExpanded && <div className="mt-5 space-y-5"><ItemManager config={ITEM_SECTIONS[0]} items={itemState.incomeSources.items} setItems={itemState.incomeSources.setItems} /><TaxSettings taxSettings={taxSettings} setTaxSettings={setTaxSettings} monthlyIncome={monthlyIncome} />{ITEM_SECTIONS.slice(1).map((section) => <ItemManager key={section.key} config={section} items={itemState[section.key].items} setItems={itemState[section.key].setItems} />)}</div>}
        </section>
        <CreditCardTracker creditCards={creditCards} setCreditCards={setCreditCards} transactions={transactions} moneyLeftThisMonth={moneyLeftThisMonth} />
        <section className="grid gap-4 md:grid-cols-3">{['Budget and Goals', 'Spending Warnings', 'Monthly Bills'].map((title) => <div key={title} className="rounded-3xl border border-slate-100 bg-white p-5 shadow-soft"><h3 className="text-xl font-black">{title}</h3><p className="mt-2 text-sm text-slate-500">A focused workflow for {title.toLowerCase()} will be added after the MVP foundation is validated.</p><button className={`${ghostButton} mt-4`}>{title === 'Budget and Goals' ? 'Set Up' : 'Coming Soon'}</button></div>)}</section>
      </div>
    </main>
  )
}

function SimpleMode({ transactions, setTransactions, creditCards, onAdvanced }) {
  const normalized = useMemo(() => transactions.map(normalizedTransaction), [transactions])
  const add = (tx) => setTransactions((items) => [tx, ...items])
  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-slate-50 to-sky-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.3em] text-emerald-600">SpendWise</p><h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">Simple spending tracker</h1><p className="mt-3 max-w-2xl text-slate-600">Add purchases fast, let SpendWise categorize them, and keep everything privately in your browser.</p></div><button className="rounded-2xl bg-slate-950 px-4 py-3 text-sm font-black text-white shadow-soft" onClick={onAdvanced}>Advanced Mode</button></header>
        <div className="grid gap-6 lg:grid-cols-[1.35fr_0.9fr]"><AddTransactionForm onAdd={add} creditCards={creditCards} /><Summary transactions={normalized} /></div>
        <TransactionList transactions={normalized} setTransactions={setTransactions} creditCards={creditCards} />
      </div>
    </main>
  )
}

export default function App() {
  const [isAdvancedMode, setIsAdvancedMode] = useState(false)
  const [transactions, setTransactions] = useLocalStorageState(STORAGE_KEYS.transactions, [])
  const [creditCards, setCreditCards] = useLocalStorageState(STORAGE_KEYS.creditCards, [])
  const [taxSettings, setTaxSettings] = useLocalStorageState(STORAGE_KEYS.taxSettings, { amount: '', type: 'Monthly amount' })
  const [setupExpanded, setSetupExpanded] = useLocalStorageState(STORAGE_KEYS.setupExpanded, false)
  const [incomeSources, setIncomeSources] = useLocalStorageState(STORAGE_KEYS.incomeSources, [])
  const [fixedBills, setFixedBills] = useLocalStorageState(STORAGE_KEYS.fixedBills, [])
  const [subscriptions, setSubscriptions] = useLocalStorageState(STORAGE_KEYS.subscriptions, [])
  const [savingsGoals, setSavingsGoals] = useLocalStorageState(STORAGE_KEYS.savingsGoals, [])
  const [emergencyFundGoals, setEmergencyFundGoals] = useLocalStorageState(STORAGE_KEYS.emergencyFundGoals, [])
  const [otherDeductions, setOtherDeductions] = useLocalStorageState(STORAGE_KEYS.otherDeductions, [])
  const normalizedTransactions = useMemo(() => transactions.map(normalizedTransaction), [transactions])
  const itemState = { incomeSources: { items: incomeSources, setItems: setIncomeSources }, fixedBills: { items: fixedBills, setItems: setFixedBills }, subscriptions: { items: subscriptions, setItems: setSubscriptions }, savingsGoals: { items: savingsGoals, setItems: setSavingsGoals }, emergencyFundGoals: { items: emergencyFundGoals, setItems: setEmergencyFundGoals }, otherDeductions: { items: otherDeductions, setItems: setOtherDeductions } }

  if (isAdvancedMode) return <AdvancedMode transactions={normalizedTransactions} creditCards={creditCards} setCreditCards={setCreditCards} taxSettings={taxSettings} setTaxSettings={setTaxSettings} setupExpanded={setupExpanded} setSetupExpanded={setSetupExpanded} itemState={itemState} onBack={() => setIsAdvancedMode(false)} />
  return <SimpleMode transactions={normalizedTransactions} setTransactions={setTransactions} creditCards={creditCards} onAdvanced={() => setIsAdvancedMode(true)} />
}
