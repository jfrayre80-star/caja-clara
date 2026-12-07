import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppData, Close, Profile, Settings, Txn, TxnSource } from './lib/types'
import { buildDemo } from './lib/calc'
import { presetById } from './lib/presets'
import { isoDate, uid } from './lib/utils'

const STORAGE_KEY = 'caja-clara-v1'

export const DEFAULT_SETTINGS: Settings = {
  model: '',
  aiEnabled: true,
  voiceEnabled: true,
  useVision: false,
  summaryLanguage: 'es',
}

export const DEFAULT_DATA: AppData = {
  profile: null,
  txns: [],
  closes: [],
  settings: DEFAULT_SETTINGS,
}

function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_DATA
    const parsed = JSON.parse(raw) as Partial<AppData>
    return {
      profile: parsed.profile ?? null,
      txns: Array.isArray(parsed.txns) ? parsed.txns : [],
      closes: Array.isArray(parsed.closes) ? parsed.closes : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    }
  } catch {
    return DEFAULT_DATA
  }
}

export type NewTxn = Omit<Txn, 'id' | 'createdAt' | 'source'> & { source?: TxnSource }

interface StoreValue {
  data: AppData
  profile: Profile | null
  settings: Settings
  setProfile: (p: Profile) => void
  updateProfile: (patch: Partial<Profile>) => void
  addTxn: (t: NewTxn) => void
  addTxns: (list: NewTxn[]) => void
  updateTxn: (id: string, patch: Partial<Txn>) => void
  deleteTxn: (id: string) => void
  addClose: (c: Close) => void
  updateSettings: (patch: Partial<Settings>) => void
  addCategory: (kind: 'income' | 'expense', name: string) => void
  removeCategory: (kind: 'income' | 'expense', name: string) => void
  loadDemoData: () => void
  startDemo: () => void
  replaceAll: (d: AppData) => void
  resetAll: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData())

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Storage full or unavailable: the app keeps working in memory.
    }
  }, [data])

  const setProfile = useCallback((p: Profile) => {
    setData((d) => ({ ...d, profile: p }))
  }, [])

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setData((d) => (d.profile ? { ...d, profile: { ...d.profile, ...patch } } : d))
  }, [])

  const addTxn = useCallback((t: NewTxn) => {
    setData((d) => ({
      ...d,
      txns: [
        ...d.txns,
        {
          ...t,
          id: uid(),
          createdAt: new Date().toISOString(),
          source: t.source ?? 'manual',
        },
      ],
    }))
  }, [])

  const addTxns = useCallback((list: NewTxn[]) => {
    const now = new Date().toISOString()
    const created: Txn[] = list.map((t) => ({
      ...t,
      id: uid(),
      createdAt: now,
      source: t.source ?? 'manual',
    }))
    setData((d) => ({ ...d, txns: [...d.txns, ...created] }))
  }, [])

  const updateTxn = useCallback((id: string, patch: Partial<Txn>) => {
    setData((d) => ({
      ...d,
      txns: d.txns.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }))
  }, [])

  const deleteTxn = useCallback((id: string) => {
    setData((d) => ({ ...d, txns: d.txns.filter((t) => t.id !== id) }))
  }, [])

  const addClose = useCallback((c: Close) => {
    setData((d) => ({
      ...d,
      closes: [...d.closes.filter((x) => x.date !== c.date), c],
    }))
  }, [])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }))
  }, [])

  const addCategory = useCallback((kind: 'income' | 'expense', name: string) => {
    const clean = name.trim()
    if (!clean) return
    setData((d) => {
      if (!d.profile) return d
      const key = kind === 'income' ? 'incomeCats' : 'expenseCats'
      const list = d.profile[key]
      if (list.some((c) => c.toLowerCase() === clean.toLowerCase())) return d
      return { ...d, profile: { ...d.profile, [key]: [...list, clean] } }
    })
  }, [])

  const removeCategory = useCallback((kind: 'income' | 'expense', name: string) => {
    setData((d) => {
      if (!d.profile) return d
      const key = kind === 'income' ? 'incomeCats' : 'expenseCats'
      const list = d.profile[key]
      if (list.length <= 1) return d
      return { ...d, profile: { ...d.profile, [key]: list.filter((c) => c !== name) } }
    })
  }, [])

  const loadDemoData = useCallback(() => {
    setData((d) => {
      if (!d.profile) return d
      const demo = buildDemo(d.profile)
      return { ...d, txns: demo.txns, closes: demo.closes }
    })
  }, [])

  const startDemo = useCallback(() => {
    const preset = presetById('fonda')
    const profile: Profile = {
      name: 'Fonda La Esquina',
      type: 'fonda',
      currency: 'MXN',
      openingFloat: 800,
      incomeCats: preset.incomeCats,
      expenseCats: preset.expenseCats,
      createdAt: new Date().toISOString(),
    }
    const demo = buildDemo(profile)
    setData({
      profile,
      txns: demo.txns,
      closes: demo.closes,
      settings: { ...DEFAULT_SETTINGS, voiceEnabled: true },
    })
  }, [])

  const replaceAll = useCallback((d: AppData) => {
    setData({
      profile: d.profile ?? null,
      txns: Array.isArray(d.txns) ? d.txns : [],
      closes: Array.isArray(d.closes) ? d.closes : [],
      settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
    })
  }, [])

  const resetAll = useCallback(() => {
    setData({ ...DEFAULT_DATA, settings: { ...DEFAULT_SETTINGS } })
  }, [])

  const value = useMemo<StoreValue>(
    () => ({
      data,
      profile: data.profile,
      settings: data.settings,
      setProfile,
      updateProfile,
      addTxn,
      addTxns,
      updateTxn,
      deleteTxn,
      addClose,
      updateSettings,
      addCategory,
      removeCategory,
      loadDemoData,
      startDemo,
      replaceAll,
      resetAll,
    }),
    [
      data,
      setProfile,
      updateProfile,
      addTxn,
      addTxns,
      updateTxn,
      deleteTxn,
      addClose,
      updateSettings,
      addCategory,
      removeCategory,
      loadDemoData,
      startDemo,
      replaceAll,
      resetAll,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

export function buildProfile(input: {
  name: string
  type: string
  openingFloat: number
  currency: string
}): Profile {
  const preset = presetById(input.type)
  return {
    name: input.name.trim() || 'Mi negocio',
    type: input.type,
    currency: input.currency,
    openingFloat: input.openingFloat,
    incomeCats: preset.incomeCats,
    expenseCats: preset.expenseCats,
    createdAt: isoDate(),
  }
}
