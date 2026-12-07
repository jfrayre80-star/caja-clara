export type TxnType = 'income' | 'expense'
export type PayMethod = 'cash' | 'card' | 'transfer'
export type TxnSource = 'manual' | 'ocr' | 'demo'
export type SummaryLanguage = 'es' | 'en' | 'pt'

export interface Txn {
  id: string
  date: string // YYYY-MM-DD (local)
  type: TxnType
  amount: number
  concept: string
  category: string
  method: PayMethod
  source: TxnSource
  createdAt: string
}

export interface Close {
  id: string
  date: string
  openingBase: number
  cashIn: number
  cashOut: number
  expected: number
  counted: number
  difference: number
  note?: string
  createdAt: string
}

export interface Profile {
  name: string
  type: string
  currency: string
  openingFloat: number
  incomeCats: string[]
  expenseCats: string[]
  createdAt: string
}

export interface Settings {
  model: string
  aiEnabled: boolean
  voiceEnabled: boolean
  useVision: boolean
  summaryLanguage: SummaryLanguage
}

export interface AppData {
  profile: Profile | null
  txns: Txn[]
  closes: Close[]
  settings: Settings
}

export type TabId = 'hoy' | 'movimientos' | 'corte' | 'reportes' | 'ajustes'

export interface ParsedTxn {
  type: TxnType
  amount: number
  concept: string
  category: string
  method: PayMethod
}
