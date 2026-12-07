import type { ParsedTxn, PayMethod, Profile, SummaryLanguage, TxnType } from './types'
import { money, parseAmount, round2 } from './utils'

export interface OllamaStatus {
  ok: boolean
  version?: string
  models: string[]
  error?: string
}

export async function getOllamaStatus(): Promise<OllamaStatus> {
  try {
    const [tagsRes, versionRes] = await Promise.all([
      fetch('/ollama/api/tags', { signal: AbortSignal.timeout(4000) }),
      fetch('/ollama/api/version', { signal: AbortSignal.timeout(4000) }).catch(() => null),
    ])
    if (!tagsRes.ok) throw new Error(`HTTP ${tagsRes.status}`)
    const tags = await tagsRes.json()
    const models: string[] = (tags.models ?? []).map((m: { name: string }) => m.name)
    let version: string | undefined
    if (versionRes?.ok) {
      const v = await versionRes.json().catch(() => null)
      version = v?.version
    }
    return { ok: true, models, version }
  } catch (e) {
    return {
      ok: false,
      models: [],
      error: e instanceof Error ? e.message : 'No se pudo conectar con Ollama',
    }
  }
}

function pickDefaultModel(models: string[], preferVision = false): string {
  if (!models.length) return ''
  const vision = /(llava|vision|qwen2?\.?5?-?vl|minicpm-v|moondream|bakllava|gemma3)/i
  const preferred = preferVision
    ? [/qwen2?\.?5?-?vl/i, /llava/i, /gemma3/i, /vision/i, /minicpm-v/i]
    : [/llama3\.2/i, /qwen2?\.5/i, /gemma3/i, /gemma2/i, /llama3/i, /mistral/i, /phi/i]
  for (const re of preferred) {
    const found = models.find((m) => re.test(m))
    if (found) return found
  }
  if (preferVision) {
    const found = models.find((m) => vision.test(m))
    if (found) return found
  }
  return models[0]
}

export function isVisionModel(model: string): boolean {
  return /(llava|vision|qwen2?\.?5?-?vl|qwen2-vl|minicpm-v|moondream|bakllava|gemma3)/i.test(model)
}

export { pickDefaultModel }

async function chat(
  model: string,
  messages: { role: 'system' | 'user' | 'assistant'; content: string; images?: string[] }[],
  opts: { json?: boolean; timeoutMs?: number } = {},
): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 90_000)
  try {
    const res = await fetch('/ollama/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        ...(opts.json ? { format: 'json' } : {}),
        options: { temperature: 0.15, num_predict: 900 },
      }),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Ollama respondió ${res.status}. ${text.slice(0, 160)}`)
    }
    const data = await res.json()
    return (data.message?.content ?? '').trim()
  } finally {
    clearTimeout(timer)
  }
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function guessType(text: string): TxnType {
  const t = norm(text)
  if (/(venta|cobro|ingreso|recibi|recibo|cliente|pedido|servicio prestado|anticipo|abono)/.test(t)) return 'income'
  if (/(compra|gasto|pago|proveedor|insumo|mercancia|renta|luz|agua|gasolina|transporte)/.test(t)) return 'expense'
  return 'expense'
}

function guessMethod(text: string): PayMethod {
  const t = norm(text)
  if (/tarjeta|credito|debito|visa|mastercard|terminal/.test(t)) return 'card'
  if (/transferencia|spei|deposito|bbva|banorte|santander|banamex/.test(t)) return 'transfer'
  return 'cash'
}

function guessCategory(text: string, profile: Profile, type: TxnType): string {
  const list = type === 'income' ? profile.incomeCats : profile.expenseCats
  const t = norm(text)
  const direct = list.find((c) => t.includes(norm(c)))
  if (direct) return direct
  const keywords: Record<string, string[]> = {
    insumo: ['insumo', 'materia prima', 'verdura', 'carne', 'jitomate', 'cebolla', 'tortilla'],
    mercancia: ['mercancia', 'abarrote', 'refresco', 'sabritas', 'producto', 'proveedor'],
    renta: ['renta', 'arrendamiento', 'local'],
    luz: ['luz', 'cfe', 'electricidad'],
    agua: ['agua', 'sacmex', 'simas'],
    gas: ['gas', 'gasolina', 'combustible'],
    sueldo: ['sueldo', 'salario', 'nomina', 'empleado'],
    venta: ['venta', 'mostrador', 'cliente'],
    servicio: ['servicio', 'corte', 'consulta', 'reparacion'],
    transporte: ['transporte', 'flete', 'envio', 'taxi', 'uber'],
    publicidad: ['publicidad', 'anuncio', 'facebook', 'volante'],
  }
  for (const [catKey, words] of Object.entries(keywords)) {
    if (!words.some((w) => t.includes(w))) continue
    const match = list.find((c) => norm(c).includes(catKey))
    if (match) return match
  }
  return list[0] ?? (type === 'income' ? 'Otros ingresos' : 'Otros gastos')
}

function cleanConcept(line: string, amountRaw: string): string {
  const withoutAmount = line.replace(amountRaw, ' ')
  return withoutAmount
    .replace(/[.$:·•…\-–—]{2,}/g, ' ')
    .replace(/^[\s.$:·•\-–—]+|[\s.$:·•…\-–—]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 70)
}

const GENERIC_CONCEPT = /^(total|importe|suma|monto|gran total|subtotal)$/i

function hasLetters(s: string): boolean {
  return /[a-zA-ZÁÉÍÓÚáéíóúÑñ]{2,}/.test(s)
}

function bestConcept(lines: string[], preferred: string, raw: string, type: TxnType = 'expense'): string {
  const cleaned = cleanConcept(preferred, raw)
  if (hasLetters(cleaned) && !GENERIC_CONCEPT.test(cleaned)) return cleaned
  const header = lines.find(
    (l) => /(nota|ticket|recibo|factura|cuaderno|venta|compra)/i.test(l) && !/\d{2,}/.test(l),
  )
  if (header) {
    const h = cleanConcept(header, '')
    if (hasLetters(h)) return h
  }
  const firstText = lines.find((l) => /[a-zA-ZÁÉÍÓÚáéíóúÑñ]{3,}/.test(l) && !/\d/.test(l))
  if (firstText) {
    const c = cleanConcept(firstText, '')
    if (hasLetters(c)) return c
  }
  return type === 'income' ? 'Venta registrada' : 'Compra registrada'
}

/** Cheap offline parser used when Ollama is not available or the model fails. */
export function heuristicParse(text: string, profile: Profile): ParsedTxn[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1)
  const type = guessType(text)
  const method = guessMethod(text)
  const amountRe = /(\$?\s?\d{1,3}(?:[.,\s]\d{3})*(?:[.,]\d{1,2})?|\$?\s?\d+(?:[.,]\d{1,2})?)/g

  const amountLines: { line: string; raw: string; amount: number }[] = []
  for (const line of lines) {
    const matches = [...line.matchAll(amountRe)]
      .map((m) => ({ raw: m[0], value: parseAmount(m[0]) }))
      .filter((m) => m.value > 0.4 && m.value < 1_000_000)
    if (!matches.length) continue
    const best = matches[matches.length - 1]
    amountLines.push({ line, raw: best.raw, amount: best.value })
  }

  if (!amountLines.length) {
    return [
      {
        type,
        amount: 0,
        concept: cleanConcept(lines[0] ?? 'Ticket escaneado', '') || 'Ticket escaneado',
        category: guessCategory(text, profile, type),
        method,
      },
    ]
  }

  const totalLine = amountLines.find((l) => /total|importe|suma|monto/i.test(l.line))
  if (totalLine) {
    return [
      {
        type,
        amount: round2(totalLine.amount),
        concept: bestConcept(lines, totalLine.line, totalLine.raw, type),
        category: guessCategory(text, profile, type),
        method,
      },
    ]
  }

  if (amountLines.length > 1) {
    return amountLines.slice(0, 8).map((l) => {
      const lineType = /(venta|ingreso|cobro|cliente|pedido)/i.test(l.line) ? 'income' : type
      return {
        type: lineType,
        amount: round2(l.amount),
        concept: cleanConcept(l.line, l.raw) || 'Movimiento',
        category: guessCategory(l.line, profile, lineType),
        method: guessMethod(l.line) === 'cash' ? method : guessMethod(l.line),
      }
    })
  }

  return [
    {
      type,
      amount: round2(amountLines[0].amount),
      concept: bestConcept(lines, amountLines[0].line, amountLines[0].raw, type),
      category: guessCategory(text, profile, type),
      method,
    },
  ]
}

function coerceParsed(raw: unknown, profile: Profile): ParsedTxn[] {
  const obj = raw as Record<string, unknown>
  const list = Array.isArray(obj?.transactions)
    ? obj.transactions
    : Array.isArray(obj?.movimientos)
      ? obj.movimientos
      : []
  const out: ParsedTxn[] = []
  for (const item of list as Record<string, unknown>[]) {
    if (!item) continue
    const type: TxnType = String(item.type ?? item.tipo).toLowerCase().startsWith('i') ? 'income' : 'expense'
    const amount = round2(Number(item.amount ?? item.monto ?? 0))
    if (!Number.isFinite(amount)) continue
    const concept = String(item.concept ?? item.concepto ?? 'Ticket escaneado').slice(0, 90)
    const categoryRaw = String(item.category ?? item.categoria ?? '').trim()
    const catList = type === 'income' ? profile.incomeCats : profile.expenseCats
    const category =
      catList.find((c) => norm(c) === norm(categoryRaw)) ??
      catList.find((c) => norm(c).includes(norm(categoryRaw)) || norm(categoryRaw).includes(norm(c))) ??
      (catList[0] ?? 'Otros')
    const m = String(item.method ?? item.metodo ?? '').toLowerCase()
    const method: PayMethod = /tarj|card/.test(m) ? 'card' : /transf|spei|depos/.test(m) ? 'transfer' : 'cash'
    out.push({ type, amount, concept: concept || 'Ticket escaneado', category, method })
  }
  return out
}

/** Uses the local LLM to structure OCR text into movements. Falls back to heuristics. */
export async function parseReceipt(
  text: string,
  profile: Profile,
  model: string,
  aiEnabled: boolean,
): Promise<{ txns: ParsedTxn[]; usedAI: boolean; warning?: string }> {
  const clean = text.trim()
  if (!clean) return { txns: [], usedAI: false, warning: 'No se detectó texto en la imagen.' }

  if (aiEnabled && model) {
    try {
      const content = await chat(
        model,
        [
          {
            role: 'system',
            content:
              'Eres un asistente contable para pequeños negocios en México. Extraes movimientos de tickets, notas o libretas. Respondes únicamente JSON válido, sin explicaciones ni markdown.',
          },
          {
            role: 'user',
            content: `Analiza este texto escaneado de un negocio llamado "${profile.name}" (giro: ${profile.type}).

Texto:
"""
${clean.slice(0, 4000)}
"""

Devuelve exactamente este JSON:
{"transactions":[{"type":"income"|"expense","amount":number,"concept":"texto corto","category":"una de las categorías","method":"cash"|"card"|"transfer"}]}

Reglas:
- Si es un ticket con TOTAL, devuelve UN solo movimiento con el total (no los artículos).
- Si es una libreta o resumen con varias ventas/gastos separados, devuelve un movimiento por cada renglón con monto.
- "income" = ventas, cobros, ingresos, anticipos. "expense" = compras, insumos, pagos, gastos.
- No inventes montos. Si no hay monto, usa 0.
- Elige la categoría EXACTA de esta lista:
  Ingresos: ${profile.incomeCats.join(', ')}
  Gastos: ${profile.expenseCats.join(', ')}
- method: "cash" si dice efectivo o no especifica, "card" si dice tarjeta, "transfer" si dice transferencia/SPEI.
- concept: máximo 8 palabras, claro para el dueño.`,
          },
        ],
        { json: true, timeoutMs: 90_000 },
      )
      const parsed = JSON.parse(content)
      const txns = coerceParsed(parsed, profile)
      if (txns.length) return { txns, usedAI: true }
      return { txns: heuristicParse(clean, profile), usedAI: false, warning: 'La IA no devolvió movimientos; usamos lectura local.' }
    } catch (e) {
      return {
        txns: heuristicParse(clean, profile),
        usedAI: false,
        warning: `La IA no respondió (${e instanceof Error ? e.message : 'error'}). Usamos lectura local.`,
      }
    }
  }

  return { txns: heuristicParse(clean, profile), usedAI: false }
}

export async function pingModel(model: string): Promise<string> {
  const content = await chat(
    model,
    [{ role: 'user', content: 'Responde únicamente con la palabra: listo' }],
    { timeoutMs: 45_000 },
  )
  return content
}

/** Vision models can transcribe handwriting directly from the image. */
export async function visionRead(imageDataUrl: string, model: string): Promise<string> {
  const base64 = imageDataUrl.split(',')[1] ?? ''
  if (!base64) throw new Error('Imagen inválida')
  const content = await chat(
    model,
    [
      {
        role: 'user',
        content:
          'Transcribe TODO el texto visible en esta imagen, respetando los renglones y los montos tal como aparecen. No expliques nada, solo devuelve el texto.',
        images: [base64],
      },
    ],
    { timeoutMs: 120_000 },
  )
  return content
}

export interface InsightData {
  periodLabel: string
  income: number
  expense: number
  net: number
  topExpense?: { category: string; total: number }
  topIncome?: { category: string; total: number }
  differences: number
  closeCount: number
  growth: number | null
  currency?: string
}

const PERIOD_LABELS: Record<SummaryLanguage, Record<string, string>> = {
  es: {},
  en: {
    hoy: 'today',
    ayer: 'yesterday',
    'esta semana': 'this week',
    'este mes': 'this month',
    'los últimos 7 días': 'the last 7 days',
    'los últimos 30 días': 'the last 30 days',
  },
  pt: {
    hoy: 'hoje',
    ayer: 'ontem',
    'esta semana': 'esta semana',
    'este mes': 'este mês',
    'los últimos 7 días': 'os últimos 7 dias',
    'los últimos 30 días': 'os últimos 30 dias',
  },
}

function periodLabel(label: string, lang: SummaryLanguage): string {
  return PERIOD_LABELS[lang][label] ?? label
}

export function fallbackInsight(d: InsightData, lang: SummaryLanguage = 'es'): string {
  const f = (n: number) => money(n, d.currency)
  const period = periodLabel(d.periodLabel, lang)
  const parts: string[] = []
  const growthPct = d.growth === null ? 0 : Math.round(d.growth * 100)

  if (lang === 'en') {
    if (d.net >= 0) {
      parts.push(`In ${period} you kept ${f(d.net)} in profit on ${f(d.income)} in sales.`)
    } else {
      parts.push(`In ${period} you spent ${f(Math.abs(d.net))} more than you sold. Check your variable costs.`)
    }
    if (d.topExpense && d.topExpense.total > 0) {
      parts.push(`Your biggest expense was ${d.topExpense.category} at ${f(d.topExpense.total)}.`)
    }
    if (d.differences > 0) {
      parts.push(`Heads up: cash closes add up to ${f(d.differences)} in differences; it is worth checking the cash.`)
    } else if (d.growth !== null && d.growth > 0.1) {
      parts.push(`Your sales grew ${growthPct}% compared with the previous period.`)
    }
    return parts.join(' ')
  }

  if (lang === 'pt') {
    if (d.net >= 0) {
      parts.push(`Em ${period} sobraram ${f(d.net)} de lucro sobre ${f(d.income)} em vendas.`)
    } else {
      parts.push(`Em ${period} você gastou ${f(Math.abs(d.net))} a mais do que vendeu. Revise os gastos variáveis.`)
    }
    if (d.topExpense && d.topExpense.total > 0) {
      parts.push(`Seu maior gasto foi ${d.topExpense.category}, com ${f(d.topExpense.total)}.`)
    }
    if (d.differences > 0) {
      parts.push(`Atenção: os fechamentos somam ${f(d.differences)} de diferenças; vale a pena conferir o dinheiro.`)
    } else if (d.growth !== null && d.growth > 0.1) {
      parts.push(`Suas vendas cresceram ${growthPct}% em relação ao período anterior.`)
    }
    return parts.join(' ')
  }

  if (d.net >= 0) {
    parts.push(`En ${period} te quedaron ${f(d.net)} de utilidad sobre ${f(d.income)} de ventas.`)
  } else {
    parts.push(`En ${period} gastaste ${f(Math.abs(d.net))} más de lo que vendiste. Revisa los gastos variables.`)
  }
  if (d.topExpense && d.topExpense.total > 0) {
    parts.push(`Tu mayor gasto fue ${d.topExpense.category} con ${f(d.topExpense.total)}.`)
  }
  if (d.differences > 0) {
    parts.push(`Ojo: los cortes acumulan ${f(d.differences)} de diferencias; conviene revisar el efectivo.`)
  } else if (d.growth !== null && d.growth > 0.1) {
    parts.push(`Tus ventas crecieron ${growthPct}% contra el periodo anterior.`)
  }
  return parts.join(' ')
}

function insightPrompt(d: InsightData, lang: SummaryLanguage): { system: string; user: string } {
  const period = periodLabel(d.periodLabel, lang)
  const cur = d.currency ?? 'MXN'
  const topExpense = d.topExpense
    ? `${d.topExpense.category} (${money(d.topExpense.total, cur)})`
    : lang === 'en'
      ? 'no data'
      : lang === 'pt'
        ? 'sem dados'
        : 'sin datos'
  const topIncome = d.topIncome
    ? `${d.topIncome.category} (${money(d.topIncome.total, cur)})`
    : lang === 'en'
      ? 'no data'
      : lang === 'pt'
        ? 'sem dados'
        : 'sin datos'
  const growth = d.growth === null ? (lang === 'en' ? 'no comparison' : lang === 'pt' ? 'sem comparação' : 'sin comparación') : `${Math.round(d.growth * 100)}%`

  if (lang === 'en') {
    return {
      system:
        'You are the trusted accountant for a small business. You speak clearly, directly, and without jargon. You give actionable observations in at most 3 sentences. You do not use markdown.',
      user: `These are the business numbers (${period}):
- Currency: ${cur}
- Sales: ${money(d.income, cur)}
- Expenses: ${money(d.expense, cur)}
- Profit: ${money(d.net, cur)}
- Biggest expense: ${topExpense}
- Biggest income: ${topIncome}
- Cash closes completed: ${d.closeCount}
- Accumulated cash differences: ${money(d.differences, cur)}
- Growth vs previous period: ${growth}

Write 2 or 3 sentences in English: what is going well, what to review, and one concrete action. Do not invent figures.`,
    }
  }

  if (lang === 'pt') {
    return {
      system:
        'Você é o contador de confiança de um pequeno negócio. Fala de forma clara, direta e sem jargão. Dá observações práticas em no máximo 3 frases. Não usa markdown.',
      user: `Estes são os números do negócio (${period}):
- Moeda: ${cur}
- Vendas: ${money(d.income, cur)}
- Gastos: ${money(d.expense, cur)}
- Lucro: ${money(d.net, cur)}
- Maior gasto: ${topExpense}
- Maior receita: ${topIncome}
- Fechamentos de caixa realizados: ${d.closeCount}
- Diferenças acumuladas nos fechamentos: ${money(d.differences, cur)}
- Crescimento vs período anterior: ${growth}

Escreva 2 ou 3 frases em português: o que vai bem, o que revisar e uma ação concreta. Não invente números.`,
    }
  }

  return {
    system:
      'Eres el contador de confianza de un pequeño negocio. Hablas claro, directo y sin tecnicismos. Das observaciones accionables en máximo 3 oraciones. No usas markdown.',
    user: `Estos son los números del negocio (${period}):
- Moneda: ${cur}
- Ventas: ${money(d.income, cur)}
- Gastos: ${money(d.expense, cur)}
- Utilidad: ${money(d.net, cur)}
- Mayor gasto: ${topExpense}
- Mayor ingreso: ${topIncome}
- Cortes de caja realizados: ${d.closeCount}
- Diferencias acumuladas en cortes: ${money(d.differences, cur)}
- Crecimiento vs periodo anterior: ${growth}

Escribe 2 o 3 oraciones en español: qué va bien, qué revisar y una acción concreta. No inventes cifras.`,
  }
}

export async function generateInsight(
  d: InsightData,
  model: string,
  aiEnabled: boolean,
  lang: SummaryLanguage = 'es',
): Promise<{ text: string; usedAI: boolean }> {
  if (!aiEnabled || !model) return { text: fallbackInsight(d, lang), usedAI: false }
  const prompt = insightPrompt(d, lang)
  try {
    const content = await chat(
      model,
      [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ],
      { timeoutMs: 60_000 },
    )
    const text = content.replace(/\*\*/g, '').trim()
    return { text: text || fallbackInsight(d, lang), usedAI: Boolean(text) }
  } catch {
    return { text: fallbackInsight(d, lang), usedAI: false }
  }
}
