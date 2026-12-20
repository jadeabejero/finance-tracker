// Run: node test.mjs (all numbers are examples)
import assert from 'node:assert'
import { readFileSync } from 'node:fs'
const code = readFileSync(new URL('index.html', import.meta.url), 'utf8').match(/<script id="logic">([\s\S]*?)<\/script>/)[1]
const { defaults, pending, balanceOf, safeToSpend, forecast, dueDate, amountOf, validState, cashOf, gotymeOf, merge, deriveKey, seal, unseal, newSalt } =
  new Function(code + ';return { defaults, pending, balanceOf, safeToSpend, forecast, dueDate, amountOf, validState, cashOf, gotymeOf, merge, deriveKey, seal, unseal, newSalt }')()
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
assert.deepEqual(await unseal(box, key), both)
assert(!JSON.stringify(box).includes('Rent')); assert.notEqual((await seal(both, key, salt)).data, box.data)
await assert.rejects(async () => unseal(box, await deriveKey('wrong horse battery', salt)))
await assert.rejects(() => unseal({ ...box, data: 'AAAA' + box.data.slice(4) }, key))
console.log('ok')
