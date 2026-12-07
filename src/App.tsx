import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeftRight,
  LayoutDashboard,
  PieChart,
  Scale,
  Settings as SettingsIcon,
  Sparkles,
  Wallet,
} from 'lucide-react'
import type { TabId, Txn, TxnType } from './lib/types'
import { cashStatus } from './lib/calc'
import { getOllamaStatus, pickDefaultModel } from './lib/ollama'
import { presetById } from './lib/presets'
import { money } from './lib/utils'
import { StoreProvider, useStore } from './store'
import { ToastProvider } from './components/ui'
import { Onboarding } from './components/Onboarding'
import { Dashboard } from './components/Dashboard'
import { Movements } from './components/Movements'
import { CashClose } from './components/CashClose'
import { Reports } from './components/Reports'
import { SettingsPage } from './components/Settings'
import { ScanModal } from './components/ScanModal'
import { EntryModal } from './components/EntryModal'

const NAV: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'hoy', label: 'Hoy', icon: LayoutDashboard },
  { id: 'movimientos', label: 'Movimientos', icon: ArrowLeftRight },
  { id: 'corte', label: 'Corte', icon: Scale },
  { id: 'reportes', label: 'Reportes', icon: PieChart },
  { id: 'ajustes', label: 'Ajustes', icon: SettingsIcon },
]

function Shell() {
  const { data, profile, settings, updateSettings } = useStore()
  const [tab, setTab] = useState<TabId>('hoy')
  const [scanOpen, setScanOpen] = useState(false)
  const [entryOpen, setEntryOpen] = useState(false)
  const [entryType, setEntryType] = useState<TxnType>('income')
  const [editing, setEditing] = useState<Txn | null>(null)

  useEffect(() => {
    if (settings.model) return
    let alive = true
    getOllamaStatus().then((s) => {
      if (alive && s.ok && s.models.length) {
        updateSettings({ model: pickDefaultModel(s.models) })
      }
    })
    return () => {
      alive = false
    }
    // Only auto-detect once on start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const cash = useMemo(
    () => cashStatus(data.txns, data.closes, profile?.openingFloat ?? 0),
    [data.txns, data.closes, profile],
  )

  const openAdd = (type: TxnType) => {
    setEditing(null)
    setEntryType(type)
    setEntryOpen(true)
  }

  const openEdit = (txn: Txn) => {
    setEditing(txn)
    setEntryType(txn.type)
    setEntryOpen(true)
  }

  if (!profile) {
    return <Onboarding />
  }

  const preset = presetById(profile.type)

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand brand-light">
          <span className="brand-mark">C</span>
          <span className="brand-name">Caja Clara</span>
        </div>

        <div className="business-pill">
          <span className="business-emoji">{preset.emoji}</span>
          <span className="business-text">
            <strong>{profile.name}</strong>
            <small>{preset.label}</small>
          </span>
        </div>

        <nav className="side-nav">
          {NAV.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                className={`nav-item ${tab === item.id ? 'nav-active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.id === 'corte' && !cash.closedToday && <i className="nav-dot" />}
              </button>
            )
          })}
        </nav>

        <div className="side-foot">
          <div className="side-cash">
            <span className="side-cash-label">
              <Wallet size={14} /> Efectivo en caja
            </span>
            <strong>{money(cash.expected, profile.currency)}</strong>
            <span className="side-cash-sub">
              {cash.closedToday ? 'Corte de hoy hecho' : 'Pendiente de corte'}
            </span>
          </div>
          <div className="side-status">
            <span className={`status-dot ${settings.model ? 'status-live' : 'status-idle'}`} />
            <span>
              {settings.model ? `IA local · ${settings.model.split(':')[0]}` : 'IA sin modelo'}
            </span>
            <Sparkles size={13} />
          </div>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="mobile-head">
          <div className="brand">
            <span className="brand-mark small">C</span>
            <span className="brand-name">Caja Clara</span>
          </div>
          <span className="mobile-cash">{money(cash.expected, profile.currency)}</span>
        </header>

        <main className="main">
          <div className="view" key={tab}>
            {tab === 'hoy' && (
              <Dashboard
                onScan={() => setScanOpen(true)}
                onAdd={openAdd}
                onEdit={openEdit}
                goTo={setTab}
                onCloseDay={() => setTab('corte')}
              />
            )}
            {tab === 'movimientos' && (
              <Movements
                onScan={() => setScanOpen(true)}
                onAdd={openAdd}
                onEdit={openEdit}
              />
            )}
            {tab === 'corte' && <CashClose />}
            {tab === 'reportes' && <Reports />}
            {tab === 'ajustes' && <SettingsPage />}
          </div>
        </main>

        <nav className="mobile-nav">
          {NAV.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                className={tab === item.id ? 'mnav-active' : ''}
                onClick={() => setTab(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      <ScanModal open={scanOpen} onClose={() => setScanOpen(false)} />
      <EntryModal
        open={entryOpen}
        onClose={() => {
          setEntryOpen(false)
          setEditing(null)
        }}
        initialType={entryType}
        editing={editing}
      />
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </StoreProvider>
  )
}
