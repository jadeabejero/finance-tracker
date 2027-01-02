// Run: node test.mjs (all numbers are examples)
import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const FinanceExport = require('./export.js')
const code = readFileSync(new URL('index.html', import.meta.url), 'utf8').match(/<script id="logic">([\s\S]*?)<\/script>/)[1]
const { defaults, pending, balanceOf, safeToSpend, forecast, dueDate, amountOf, validState, cashOf, gotymeOf, setAside, merge, deriveKey, seal, unseal, newSalt, upgrade, spentBy, averageDaily, detach, payLoan, toCsv, CURRENCIES, LANGUAGES, THEMES, MODES, normalizeMode, GOAL_ICONS, currencyOf, walletLabels, detectRegion, isEncryptedBox, goalStats, monthHealth, quickTemplates, demoState } =
  new Function(code + ';return { defaults, pending, balanceOf, safeToSpend, forecast, dueDate, amountOf, validState, cashOf, gotymeOf, setAside, merge, deriveKey, seal, unseal, newSalt, upgrade, spentBy, averageDaily, detach, payLoan, toCsv, CURRENCIES, LANGUAGES, THEMES, MODES, normalizeMode, GOAL_ICONS, currencyOf, walletLabels, detectRegion, isEncryptedBox, goalStats, monthHealth, quickTemplates, demoState }')()
const today = '2030-01-01'
const sample = () => ({
  ...defaults(today), startBalance: 1000,
  items: [
    { id: 'pay', name: 'Pay', kind: 'in', cat: 'Salary', every: '14', first: '2030-01-11', usd: { rate: 1, hours: 10, fx: 50 } },
    { id: 'loan', name: 'Loan', kind: 'out', cat: 'Loan', every: '14', first: '2030-01-11', amount: 300, left: null },
    { id: 'rent', name: 'Rent', kind: 'out', cat: 'Rent', every: 'm', first: '2030-01-05', amount: 400, left: null },
  ],
})
const s = sample()
assert(validState(s)); assert(validState(defaults(today))); assert(!validState({})); assert(!validState(null))
assert.equal(amountOf(s.items[0]), 1000)
assert.deepEqual(pending(s, '2030-01-25').map(p => p.key), ['rent|2030-01-05', 'pay|2030-01-11', 'loan|2030-01-11', 'pay|2030-01-25', 'loan|2030-01-25'])
assert.equal(safeToSpend(s, today).amount, 600); assert.equal(safeToSpend(s, today).days, 10)
assert.equal(forecast(s, today, 10).points.at(-1).balance, 1300)
s.daily = 10
assert.equal(forecast(s, today, 3).points.at(-1).balance, 970)
const m = { every: 'm', first: '2030-01-31' }
assert.deepEqual([0, 1, 2, 12].map(n => dueDate(m, n)), ['2030-01-31', '2030-02-28', '2030-03-31', '2031-01-31'])
s.items[1].left = 350
assert.deepEqual(pending(s, '2030-06-01').filter(p => p.item.id === 'loan').map(p => p.amount), [-300, -50])
// wallets: a move changes both wallets but not the total
s.tx.push({ id: 'a', date: today, amount: 0, move: 200 }, { id: 'b', date: today, acct: 'cash', amount: -50.5 })
assert.deepEqual([gotymeOf(s), cashOf(s), balanceOf(s)], [800, 149.5, 949.5])

// merge: entries from both devices stay, deletes hold, and a bill paid twice counts once
const base = sample(); base.tx = [{ id: 'old', date: today, amount: -1 }, { id: 'keep', date: today, amount: -2 }]
const local = structuredClone(base), remote = structuredClone(base)
local.tx.shift(); local.tx.push({ id: 'l', date: today, amount: -3 }, { id: 'l2', key: 'rent|2030-01-05', date: today, amount: -400 })
remote.tx.push({ id: 'r', date: today, amount: -4 }, { id: 'r2', key: 'rent|2030-01-05', date: today, amount: -400 })
local.daily = 5; remote.items[2].amount = 450; remote.items.push({ ...base.items[2], id: 'new' }); local.skipped.push('x')
const both = merge(base, local, remote)
assert.deepEqual(both.tx.map(t => t.id).sort(), ['keep', 'l', 'r', 'r2'])
assert.equal(both.daily, 5); assert.equal(both.items[2].amount, 450); assert.equal(both.items.length, 4); assert.deepEqual(both.skipped, ['x'])
assert.deepEqual(merge(base, base, remote), remote)
assert.deepEqual(merge(base, local, base).tx.map(t => t.id).sort(), ['keep', 'l', 'l2'])

// encryption: round trip, wrong password, changed data
const salt = newSalt(), key = await deriveKey('correct horse battery', salt), box = await seal(both, key, salt)
assert(isEncryptedBox(box)); assert(!isEncryptedBox(both))
assert.deepEqual(await unseal(box, key), both)
assert(!JSON.stringify(box).includes('Rent')); assert.notEqual((await seal(both, key, salt)).data, box.data)
await assert.rejects(async () => unseal(box, await deriveKey('wrong horse battery', salt)))
await assert.rejects(() => unseal({ ...box, data: 'AAAA' + box.data.slice(4) }, key))

// data from earlier versions: opens, and syncs with the new fields
const old = sample(); for (const k of ['budgets', 'goals', 'debts', 'currency', 'wallets']) delete old[k]
assert(validState(old)); assert.deepEqual(upgrade(old), sample())
const A = upgrade(old), B = upgrade(old), O = upgrade(old)
A.budgets.Food = 100; B.budgets.Fun = 50; A.goals.push({ id: 'g', name: 'Fund', target: 500, saved: 150, by: null })
B.debts.push({ id: 'd', name: 'Sam', amount: 80, dir: 'in' })
A.currency = 'USD'; B.wallets = { primary: 'Checking', secondary: 'Pocket' }
const AB = merge(O, A, B)
assert.deepEqual(AB.budgets, { Food: 100, Fun: 50 }); assert.equal(AB.goals.length + AB.debts.length, 2); assert(validState(AB))
assert.equal(AB.currency, 'USD'); assert.deepEqual(AB.wallets, { primary: 'Checking', secondary: 'Pocket' })
const gone = structuredClone(AB); delete gone.budgets.Food
assert.deepEqual(merge(AB, gone, AB).budgets, { Fun: 50 })
assert.equal(safeToSpend(AB, today).amount, 600 - 150)

// deleting a payment puts the loan or debt back
const p = sample(); p.items[1].left = 350
const t1 = { id: 'x', itemId: 'loan', amount: -300, date: today, off: payLoan(p, 'loan', 300) }
assert.equal(p.items[1].left, 50); detach(p, t1); assert.equal(p.items[1].left, 350); assert.equal(payLoan(p, 'rent', 5), 0)
detach(p, { amount: 80, debt: { id: 'd', name: 'Sam', amount: 80, dir: 'in' } }); assert.equal(p.debts[0].amount, 80)
detach(p, { amount: 20, debt: { id: 'd' } }); assert.equal(p.debts[0].amount, 100)

// spending totals ignore corrections; the average ignores bills
p.tx = [{ date: today, cat: 'Food', amount: -70 }, { date: today, cat: 'Balance correction', amount: -9 }, { date: today, cat: 'Rent', key: 'k', amount: -400 }, { date: today, cat: 'Food', amount: 5 }]
assert.deepEqual(spentBy(p, '2030-01'), { Food: 70, Rent: 400 })
assert.equal(averageDaily(p, '2030-01-06'), null); assert.equal(averageDaily(p, '2030-01-07'), 10)
assert(toCsv([{ date: today, name: '=1+1 "a" b', cat: 'Food', amount: -5 }]).endsWith(`"'=1+1 ""a"" b","Food","GoTyme","-5","0"`))
assert(toCsv([{ date: today, name: 'Coffee', cat: 'Food', amount: -5 }], { primary: 'Checking', secondary: 'Wallet' }).includes('"Checking"'))

// themes, currencies, goals milestones, monthly health, templates, and demo state
assert.equal(THEMES.length, 6)
assert.equal(new Set(THEMES.map(t => t.id)).size, 6)
assert(THEMES.every(t => t.id && t.name && t.hero && t.accent && t.page))
assert(GOAL_ICONS.length >= 6)
assert.equal(currencyOf({ currency: 'USD' }).symbol, '$')
assert.equal(currencyOf({}).symbol, '₱')
assert.deepEqual(walletLabels({}), { primary: 'GoTyme', secondary: 'Cash' })

const g1 = goalStats({ target: 1000, saved: 750, by: '2030-06-01' }, today)
assert.equal(g1.pct, 75); assert.equal(g1.done, false); assert.equal(g1.milestone, '75% Almost there'); assert(g1.perMonthNeeded > 0)
const g2 = goalStats({ target: 1000, saved: 1000, by: null }, today)
assert.equal(g2.done, true); assert.equal(g2.milestone, 'Goal reached')

const demo = demoState('2030-02-15', 'PHP')
assert(validState(demo))
assert.equal(demo.demo, true)
assert(demo.goals.length === 3 && demo.items.length === 4)
const health = monthHealth(demo, '2030-02-15')
assert(health.income > 0 && health.expenses > 0 && health.streak >= 3)
const tpls = quickTemplates(demo)
assert(tpls.length >= 3 && tpls[0].name === 'Iced Coffee' && tpls[0].count === 2)

// internationalization: 22 currencies, 8 languages, region detection, scaled zero-decimal demo
assert.equal(Object.keys(CURRENCIES).length, 22)
assert.equal(LANGUAGES.length, 8)
assert.deepEqual(detectRegion('ja-JP', 'Asia/Tokyo'), { lang: 'ja', currency: 'JPY', wallets: { primary: 'Bank', secondary: 'Cash' } })
assert.deepEqual(detectRegion('es-MX', 'America/Mexico_City'), { lang: 'es', currency: 'MXN', wallets: { primary: 'Bank', secondary: 'Cash' } })
assert.deepEqual(detectRegion('en-PH', 'Asia/Manila'), { lang: 'en', currency: 'PHP', wallets: { primary: 'GoTyme', secondary: 'Cash' } })
assert.deepEqual(detectRegion('de-DE', 'Europe/Berlin'), { lang: 'de', currency: 'EUR', wallets: { primary: 'Bank', secondary: 'Cash' } })
const demoJpy = demoState('2030-02-15', 'JPY')
assert(validState(demoJpy) && demoJpy.currency === 'JPY' && demoJpy.wallets.primary === 'Bank' && Number.isInteger(demoJpy.startBalance))
assert.deepEqual(MODES, ['simple', 'advanced'])
assert.equal(normalizeMode('simple'), 'simple')
assert.equal(normalizeMode('unknown'), 'advanced')

// excel (.xlsx with donut chart) and full-data csv exporter
const expHelpers = {
  today: '2030-02-15',
  wallets: demo.wallets,
  currency: currencyOf(demo),
  primaryBalance: gotymeOf(demo),
  secondaryBalance: cashOf(demo),
  goalsTotal: setAside(demo),
  totalBalance: balanceOf(demo),
  spentThisMonth: spentBy(demo, '2030-02'),
  amountOf,
}
const fullCsv = FinanceExport.buildFullCsv(demo, { format: 'csv', range: 'all', summary: true, transactions: true, budgets: true, goals: true, items: true, debts: true }, expHelpers)
for (const section of ['FINANCE TRACKER SUMMARY', 'SPENDING BY CATEGORY', 'TRANSACTIONS', 'MONTHLY BUDGETS', 'SAVINGS GOALS', 'RECURRING PAY AND BILLS', 'MONEY OWED']) {
  assert(fullCsv.includes(section), `Missing CSV section: ${section}`)
}
const partialCsv = FinanceExport.buildFullCsv(demo, { format: 'csv', range: 'month', summary: false, transactions: true, budgets: false, goals: true, items: false, debts: false }, expHelpers)
assert(partialCsv.includes('TRANSACTIONS') && partialCsv.includes('SAVINGS GOALS') && !partialCsv.includes('MONEY OWED'))

const xlsxBytes = FinanceExport.buildXlsx(demo, { format: 'xlsx', range: 'all', summary: true, transactions: true, budgets: true, goals: true, items: true, debts: true }, expHelpers)
assert(xlsxBytes instanceof Uint8Array && xlsxBytes.length > 2000)
assert.equal(xlsxBytes[0], 0x50); assert.equal(xlsxBytes[1], 0x4b) // PK zip header
const xlsxStr = Buffer.from(xlsxBytes).toString('utf8')
assert(xlsxStr.includes('c:doughnutChart') && xlsxStr.includes('xl/charts/chart1.xml') && xlsxStr.includes('xl/drawings/drawing1.xml'))
console.log('ok')
