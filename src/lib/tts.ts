import type { SummaryLanguage } from './types'
import { money } from './utils'

const LOCALE_TAG: Record<SummaryLanguage, string> = {
  es: 'es-MX',
  en: 'en-US',
  pt: 'pt-BR',
}

const LOCALE_FALLBACKS: Record<SummaryLanguage, string[]> = {
  es: ['es-MX', 'es-ES', 'es-US', 'es-419', 'es'],
  en: ['en-US', 'en-GB', 'en'],
  pt: ['pt-BR', 'pt-PT', 'pt'],
}

const VOICE_PREFIX: Record<SummaryLanguage, RegExp> = {
  es: /^es([_-]|$)/i,
  en: /^en([_-]|$)/i,
  pt: /^pt([_-]|$)/i,
}

const VOICE_NAME: Record<SummaryLanguage, RegExp> = {
  es: /spanish|español|espanol|mexico|méxico|sabina|helena|paulina/i,
  en: /english|united states|david|zira|mark|jenny/i,
  pt: /portugu|brazil|brasil|portugal|francisca|antonio|antônio/i,
}

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function getVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return []
  return window.speechSynthesis.getVoices()
}

function normalizeLang(lang: string): string {
  return lang.replace('_', '-').toLowerCase()
}

function scoreVoice(voice: SpeechSynthesisVoice, language: SummaryLanguage): number {
  const lang = normalizeLang(voice.lang || '')
  const name = voice.name || ''
  const fallbacks = LOCALE_FALLBACKS[language].map((l) => l.toLowerCase())
  let score = 0
  if (lang === normalizeLang(LOCALE_TAG[language])) score += 100
  const idx = fallbacks.findIndex((l) => lang === l || lang.startsWith(l + '-'))
  if (idx >= 0) score += 80 - idx * 5
  if (VOICE_PREFIX[language].test(voice.lang || '')) score += 50
  if (VOICE_NAME[language].test(name)) score += 25
  if (voice.localService) score += 5
  if (voice.default) score += 1
  return score
}

function pickVoice(language: SummaryLanguage): SpeechSynthesisVoice | null {
  if (!speechSupported()) return null
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null
  let best: SpeechSynthesisVoice | null = null
  let bestScore = 0
  for (const voice of voices) {
    const score = scoreVoice(voice, language)
    if (score > bestScore) {
      best = voice
      bestScore = score
    }
  }
  // Only use a voice that actually matches the requested language.
  // Otherwise return null and let the browser/OS try utter.lang.
  return bestScore >= 50 ? best : null
}

export function diagnoseVoice(language: SummaryLanguage): { voice: SpeechSynthesisVoice | null; hasMatchingLang: boolean; voices: SpeechSynthesisVoice[] } {
  const voices = getVoices()
  const voice = pickVoice(language)
  const hasMatchingLang = voices.some((v) => VOICE_PREFIX[language].test(v.lang || ''))
  return { voice, hasMatchingLang, voices }
}

function speakNow(text: string, opts: { rate?: number; pitch?: number; language?: SummaryLanguage } = {}): boolean {
  if (!speechSupported() || !text.trim()) return false
  try {
    window.speechSynthesis.cancel()
    const language = opts.language ?? 'es'
    const utter = new SpeechSynthesisUtterance(text.trim())
    utter.lang = LOCALE_TAG[language]
    utter.rate = opts.rate ?? 1.02
    utter.pitch = opts.pitch ?? 1
    const voice = pickVoice(language)
    if (voice) {
      utter.voice = voice
      // Keep utter.lang aligned with the chosen voice for better engine matching.
      if (voice.lang) utter.lang = voice.lang
    }
    window.speechSynthesis.speak(utter)
    return true
  } catch {
    return false
  }
}

export function speak(
  text: string,
  opts: { rate?: number; pitch?: number; language?: SummaryLanguage } = {},
): boolean {
  if (!speechSupported() || !text.trim()) return false
  const voices = window.speechSynthesis.getVoices()
  if (voices.length > 0) return speakNow(text, opts)

  // Some browsers load voices async; wait once so we can pick the right Spanish/English/Portuguese voice.
  let done = false
  const handler = () => {
    if (done) return
    done = true
    window.speechSynthesis.removeEventListener?.('voiceschanged', handler)
    speakNow(text, opts)
  }
  try {
    window.speechSynthesis.addEventListener?.('voiceschanged', handler)
    // Trigger voice loading.
    window.speechSynthesis.getVoices()
  } catch {
    // ignore
  }
  setTimeout(() => {
    if (done) return
    done = true
    window.speechSynthesis.removeEventListener?.('voiceschanged', handler)
    speakNow(text, opts)
  }, 700)
  return true
}

export function stopSpeaking() {
  if (!speechSupported()) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    // ignore
  }
}

export function pauseSpeaking() {
  if (!speechSupported()) return
  try {
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause()
    }
  } catch {
    // ignore
  }
}

export function resumeSpeaking() {
  if (!speechSupported()) return
  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume()
    }
  } catch {
    // ignore
  }
}

export function togglePauseSpeaking(): 'paused' | 'resumed' | 'idle' {
  if (!speechSupported()) return 'idle'
  if (window.speechSynthesis.paused) {
    resumeSpeaking()
    return 'resumed'
  }
  if (window.speechSynthesis.speaking) {
    pauseSpeaking()
    return 'paused'
  }
  return 'idle'
}

export function speechStatus(): 'idle' | 'speaking' | 'paused' {
  if (!speechSupported()) return 'idle'
  if (window.speechSynthesis.paused) return 'paused'
  if (window.speechSynthesis.speaking) return 'speaking'
  return 'idle'
}

export function dailySpeech(opts: {
  business: string
  income: number
  expense: number
  net: number
  expectedCash: number
  movementCount: number
  language?: SummaryLanguage
  currency?: string
}): string {
  const language = opts.language ?? 'es'
  const f = (n: number) => money(n, opts.currency)

  if (language === 'en') {
    const parts = [
      `Summary for ${opts.business}.`,
      opts.movementCount === 0
        ? 'There are no movements registered today yet.'
        : `Today you recorded ${opts.movementCount} movements: ${f(opts.income)} in sales and ${f(opts.expense)} in expenses.`,
      `Today's profit is ${f(opts.net)}.`,
      `The cash that should be in the register is ${f(opts.expectedCash)}.`,
    ]
    if (opts.net < 0) parts.push('Heads up: today expenses were higher than sales.')
    return parts.join(' ')
  }

  if (language === 'pt') {
    const parts = [
      `Resumo de ${opts.business}.`,
      opts.movementCount === 0
        ? 'Ainda não há movimentos registrados hoje.'
        : `Hoje você registrou ${opts.movementCount} movimentos: ${f(opts.income)} em vendas e ${f(opts.expense)} em gastos.`,
      `O lucro do dia é de ${f(opts.net)}.`,
      `O dinheiro que deveria estar no caixa é de ${f(opts.expectedCash)}.`,
    ]
    if (opts.net < 0) parts.push('Atenção: hoje os gastos superaram as vendas.')
    return parts.join(' ')
  }

  const parts = [
    `Resumen de ${opts.business}.`,
    opts.movementCount === 0
      ? 'Todavía no hay movimientos registrados hoy.'
      : `Hoy registraste ${opts.movementCount} movimientos: ${f(opts.income)} de ventas y ${f(opts.expense)} de gastos.`,
    `La utilidad del día es de ${f(opts.net)}.`,
    `El efectivo que debería haber en caja es de ${f(opts.expectedCash)}.`,
  ]
  if (opts.net < 0) parts.push('Atención: hoy los gastos superaron las ventas.')
  return parts.join(' ')
}

export function closeSpeech(opts: {
  expected: number
  counted: number
  difference: number
  language?: SummaryLanguage
  currency?: string
}): string {
  const language = opts.language ?? 'es'
  const f = (n: number) => money(Math.abs(n), opts.currency)

  if (Math.abs(opts.difference) < 0.01) {
    if (language === 'en') {
      return `Close saved. The register balances exactly: ${f(opts.counted)} counted. Good job.`
    }
    if (language === 'pt') {
      return `Fechamento salvo. O caixa fecha exatamente: ${f(opts.counted)} contados. Bom trabalho.`
    }
    return `Corte cerrado. La caja cuadra exactamente: ${f(opts.counted)} contados. Buen trabajo.`
  }

  if (language === 'en') {
    if (opts.difference > 0) {
      return `Close saved. You counted ${f(opts.counted)} and there is ${f(opts.difference)} more than expected. Check whether a sale was left unrecorded.`
    }
    return `Close saved. You counted ${f(opts.counted)} and ${f(opts.difference)} is missing to balance. Check expenses or change.`
  }

  if (language === 'pt') {
    if (opts.difference > 0) {
      return `Fechamento salvo. Você contou ${f(opts.counted)} e sobraram ${f(opts.difference)} em relação ao esperado. Verifique se faltou registrar uma venda.`
    }
    return `Fechamento salvo. Você contou ${f(opts.counted)} e faltam ${f(opts.difference)} para fechar. Verifique gastos ou troco.`
  }

  if (opts.difference > 0) {
    return `Corte cerrado. Contaste ${f(opts.counted)} y sobraron ${f(opts.difference)} respecto a lo esperado. Revisa si faltó registrar una venta.`
  }
  return `Corte cerrado. Contaste ${f(opts.counted)} y faltan ${f(opts.difference)} para cuadrar. Revisa gastos o cambio.`
}
