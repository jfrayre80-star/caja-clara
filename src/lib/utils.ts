export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

/** Local date as YYYY-MM-DD (never shifts with timezone). */
export function isoDate(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

export function daysAgo(n: number): Date {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() - n)
  return d
}

const moneyFmt = (currency: string) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: currency || 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

export function money(n: number, currency = 'MXN'): string {
  if (!Number.isFinite(n)) return moneyFmt(currency).format(0)
  return moneyFmt(currency).format(n)
}

export function compactMoney(n: number, currency = 'MXN'): string {
  const abs = Math.abs(n)
  if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (abs >= 10_000) return `$${Math.round(n / 1000)}k`
  return money(n, currency)
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export function pct(n: number): string {
  return `${(n * 100).toFixed(n % 1 === 0 ? 0 : 1)}%`
}

export function longDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

export function shortDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
  })
}

export function relativeDay(iso: string): string {
  const today = isoDate()
  if (iso === today) return 'Hoy'
  const y = new Date()
  y.setDate(y.getDate() - 1)
  if (iso === isoDate(y)) return 'Ayer'
  return longDate(iso)
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Parse amounts written in es-MX style: 1,850.50 · 1.850,50 · 1850 · $1,850 */
export function parseAmount(raw: string): number {
  let s = raw.replace(/[^\d.,-]/g, '').trim()
  if (!s) return 0
  const hasDot = s.includes('.')
  const hasComma = s.includes(',')
  if (hasDot && hasComma) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.')
    } else {
      s = s.replace(/,/g, '')
    }
  } else if (hasComma) {
    const parts = s.split(',')
    const last = parts[parts.length - 1]
    if (last.length === 2) s = parts.slice(0, -1).join('') + '.' + last
    else s = s.replace(/,/g, '')
  } else if (hasDot) {
    const parts = s.split('.')
    const last = parts[parts.length - 1]
    if (last.length === 3 && parts.length > 1) s = s.replace(/\./g, '')
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
