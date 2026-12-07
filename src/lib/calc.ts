import type { Close, Profile, Txn, TxnType } from './types'
import { isoDate, parseISODate, round2, uid } from './utils'

export interface Totals {
  income: number
  expense: number
  net: number
  cashIn: number
  cashOut: number
  cashNet: number
  count: number
}

export function totals(txns: Txn[]): Totals {
  let income = 0
  let expense = 0
  let cashIn = 0
  let cashOut = 0
  for (const t of txns) {
    if (t.type === 'income') {
      income += t.amount
      if (t.method === 'cash') cashIn += t.amount
    } else {
      expense += t.amount
      if (t.method === 'cash') cashOut += t.amount
    }
  }
  return {
    income: round2(income),
    expense: round2(expense),
    net: round2(income - expense),
    cashIn: round2(cashIn),
    cashOut: round2(cashOut),
    cashNet: round2(cashIn - cashOut),
    count: txns.length,
  }
}

export interface CashStatus {
  base: number
  cashIn: number
  cashOut: number
  expected: number
  lastClose?: Close
  closedToday: boolean
  sinceLabel: string
}

/**
 * Cash expected in the drawer right now.
 * Starts from the last counted close (or the opening float) and adds every
 * cash movement registered after that moment.
 */
export function cashStatus(
  txns: Txn[],
  closes: Close[],
  openingFloat: number,
  today = isoDate(),
): CashStatus {
  const past = closes
    .filter((c) => c.date <= today)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
  const last = past[past.length - 1]
  const base = last ? last.counted : openingFloat

  const relevant = txns.filter((t) => {
    if (t.method !== 'cash') return false
    if (!last) return t.date <= today
    if (last.date === today) return t.createdAt > last.createdAt
    return t.date > last.date && t.date <= today
  })

  const t = totals(relevant)
  return {
    base: round2(base),
    cashIn: t.cashIn,
    cashOut: t.cashOut,
    expected: round2(base + t.cashIn - t.cashOut),
    lastClose: last,
    closedToday: last?.date === today,
    sinceLabel: last ? `desde el corte del ${last.date}` : 'desde el fondo inicial',
  }
}

export function txnsOn(txns: Txn[], date: string): Txn[] {
  return txns.filter((t) => t.date === date)
}

export function txnsBetween(txns: Txn[], from: string, to: string): Txn[] {
  return txns.filter((t) => t.date >= from && t.date <= to)
}

export function lastNDays(n: number, from: Date = new Date()): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(from)
    d.setDate(d.getDate() - i)
    out.push(isoDate(d))
  }
  return out
}

export interface CategoryTotal {
  category: string
  total: number
  count: number
}

export function byCategory(txns: Txn[], type: TxnType): CategoryTotal[] {
  const map = new Map<string, CategoryTotal>()
  for (const t of txns) {
    if (t.type !== type) continue
    const key = t.category || 'Sin categoría'
    const prev = map.get(key) ?? { category: key, total: 0, count: 0 }
    prev.total = round2(prev.total + t.amount)
    prev.count += 1
    map.set(key, prev)
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
}

export function dailySeries(txns: Txn[], days: string[]): { date: string; income: number; expense: number; net: number }[] {
  return days.map((date) => {
    const t = totals(txns.filter((x) => x.date === date))
    return { date, income: t.income, expense: t.expense, net: t.net }
  })
}

export function topConcepts(txns: Txn[], type: TxnType, limit = 5): CategoryTotal[] {
  const map = new Map<string, CategoryTotal>()
  for (const t of txns) {
    if (t.type !== type) continue
    const key = t.concept.trim() || 'Sin concepto'
    const prev = map.get(key) ?? { category: key, total: 0, count: 0 }
    prev.total = round2(prev.total + t.amount)
    prev.count += 1
    map.set(key, prev)
  }
  return [...map.values()].sort((a, b) => b.total - a.total).slice(0, limit)
}

export function growth(current: number, previous: number): number | null {
  if (previous <= 0) return null
  return (current - previous) / previous
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** Concepts that make sense for each category, so demo data looks real. */
function conceptForCategory(category: string, type: 'income' | 'expense'): string {
  const c = norm(category)
  if (type === 'income') {
    if (c.includes('venta')) return 'Venta del día'
    if (c.includes('pedido') || c.includes('domicilio')) return 'Pedido a domicilio'
    if (c.includes('evento')) return 'Evento'
    if (c.includes('recarga')) return 'Recarga'
    if (c.includes('propina')) return 'Propina'
    if (c.includes('servicio')) return 'Servicio prestado'
    if (c.includes('producto')) return 'Venta de producto'
    if (c.includes('anticipo')) return 'Anticipo de cliente'
    if (c.includes('material')) return 'Venta de material'
    if (c.includes('otro')) return 'Otro ingreso'
    return `Ingreso: ${category}`
  }
  if (c.includes('mercancia')) return 'Compra de mercancía'
  if (c.includes('insumo')) return 'Compra de insumos'
  if (c.includes('renta')) return 'Renta del local'
  if (c.includes('luz')) return 'Pago de luz'
  if (c.includes('agua')) return 'Pago de agua'
  if (c.includes('gas')) return 'Gas'
  if (c.includes('sueldo') || c.includes('nomina')) return 'Pago de sueldos'
  if (c.includes('transporte')) return 'Transporte'
  if (c.includes('publicidad')) return 'Publicidad'
  if (c.includes('herramienta')) return 'Compra de herramienta'
  if (c.includes('material')) return 'Compra de materiales'
  if (c.includes('empaque')) return 'Empaques'
  if (c.includes('papel') || c.includes('tinta')) return 'Papel y tinta'
  if (c.includes('cafe') || c.includes('leche') || c.includes('pan')) return `Compra de ${category.toLowerCase()}`
  if (c.includes('servicio')) return 'Pago de servicio'
  if (c.includes('otro')) return 'Otro gasto'
  return `Gasto: ${category}`
}

const DEMO_INCOME_RANGE: Record<string, [number, number]> = {
  abarrotes: [80, 900],
  fonda: [60, 450],
  cafeteria: [45, 280],
  barberia: [120, 450],
  ferreteria: [90, 1200],
  papeleria: [30, 400],
  ropa: [150, 1400],
  servicios: [200, 1800],
  otro: [100, 900],
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function randomBetween(min: number, max: number): number {
  return Math.round((min + Math.random() * (max - min)) * 100) / 100
}

/** Demo data for the last `days` days, with consistent daily closes. */
export function buildDemo(profile: Profile, days = 12): { txns: Txn[]; closes: Close[] } {
  const txns: Txn[] = []
  const closes: Close[] = []
  const [min, max] = DEMO_INCOME_RANGE[profile.type] ?? DEMO_INCOME_RANGE.otro
  const fixedExpense = /renta|sueldo|luz|agua|gas/i
  const fixedCats = profile.expenseCats.filter((c) => fixedExpense.test(norm(c)))
  const variableCats = profile.expenseCats.filter((c) => !fixedExpense.test(norm(c)))
  let base = profile.openingFloat

  for (let i = days; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const date = isoDate(d)
    const isToday = i === 0
    const movementCount = isToday ? 4 : 3 + Math.floor(Math.random() * 3)
    let cashIn = 0
    let cashOut = 0

    for (let j = 0; j < movementCount; j++) {
      const isIncome = j === 0 || Math.random() > 0.32
      const method = Math.random() > 0.3 ? 'cash' : Math.random() > 0.5 ? 'card' : 'transfer'
      const useFixed = !isIncome && fixedCats.length > 0 && i % 6 === 0 && j === movementCount - 1
      const category = isIncome
        ? pick(profile.incomeCats)
        : useFixed
          ? pick(fixedCats)
          : pick(variableCats.length ? variableCats : profile.expenseCats)
      const amount = isIncome
        ? randomBetween(min, max)
        : useFixed
          ? randomBetween(min * 4, min * 9)
          : randomBetween(40, Math.max(120, min * 1.2))
      const concept = conceptForCategory(category, isIncome ? 'income' : 'expense')
      txns.push({
        id: uid(),
        date,
        type: isIncome ? 'income' : 'expense',
        amount,
        concept,
        category,
        method,
        source: 'demo',
        createdAt: `${date}T${String(9 + j).padStart(2, '0')}:${String(Math.floor(Math.random() * 59)).padStart(2, '0')}:00`,
      })
      if (method === 'cash') {
        if (isIncome) cashIn += amount
        else cashOut += amount
      }
    }

    if (!isToday) {
      const expected = round2(base + cashIn - cashOut)
      const diff = Math.random() > 0.55 ? randomBetween(-18, 18) : 0
      const counted = round2(expected + diff)
      closes.push({
        id: uid(),
        date,
        openingBase: round2(base),
        cashIn: round2(cashIn),
        cashOut: round2(cashOut),
        expected,
        counted,
        difference: round2(counted - expected),
        note: diff === 0 ? 'Cierre sin diferencias' : diff > 0 ? 'Sobrante menor' : 'Faltante menor',
        createdAt: `${date}T21:30:00`,
      })
      base = counted
    }
  }

  return { txns, closes }
}

export const SAMPLE_TEXTS = {
  sale: `NOTA DE VENTA
Folio 0182
Cliente: mostrador
2 piezas ........ $240.00
1 servicio ...... $150.00
TOTAL ........... $390.00
Pago: efectivo
¡Gracias por su compra!`,
  expense: `TICKET DE COMPRA
Proveedor: Distribuidora del Centro
Folio A-4471
Insumos ......... $185.50
Mercancía ....... $320.00
IVA incluido
TOTAL ........... $505.50
Pago: efectivo`,
  handwritten: `Cuaderno de ventas
Lunes
Venta mostrador 250
Cliente Juan - 180
Pedido Sra. Mary 320
Total del dia 750
Gasto: insumos 120
`,
}
