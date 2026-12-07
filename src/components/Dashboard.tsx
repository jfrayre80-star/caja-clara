import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scale,
  ScanLine,
  Sparkles,
  Square,
  TrendingDown,
  TrendingUp,
  Volume2,
  Wallet,
} from 'lucide-react'
import type { TabId, Txn, TxnType } from '../lib/types'
import {
  byCategory,
  cashStatus,
  dailySeries,
  growth,
  lastNDays,
  totals,
  txnsOn,
} from '../lib/calc'
import { fallbackInsight, generateInsight } from '../lib/ollama'
import { speak, speechStatus, stopSpeaking, togglePauseSpeaking } from '../lib/tts'
import { capitalize, isoDate, longDate, money, relativeDay, shortDate } from '../lib/utils'
import { useStore } from '../store'
import { presetById } from '../lib/presets'
import { Badge, Button, Card, EmptyState, useToast } from './ui'
import { MermaidChart } from './MermaidChart'

interface Props {
  onScan: () => void
  onAdd: (type: TxnType) => void
  onEdit: (t: Txn) => void
  goTo: (tab: TabId) => void
  onCloseDay: () => void
}

export function Dashboard({ onScan, onAdd, onEdit, goTo, onCloseDay }: Props) {
  const { data, profile, settings } = useStore()
  const toast = useToast()
  const [aiText, setAiText] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [voiceState, setVoiceState] = useState<'idle' | 'speaking' | 'paused'>('idle')

  useEffect(() => {
    if (voiceState === 'idle') return
    const id = window.setInterval(() => {
      const s = speechStatus()
      setVoiceState((prev) => (prev === s ? prev : s))
    }, 400)
    return () => window.clearInterval(id)
  }, [voiceState])

  const today = isoDate()
  const todayTxns = useMemo(() => txnsOn(data.txns, today), [data.txns, today])
  const t = useMemo(() => totals(todayTxns), [todayTxns])
  const cash = useMemo(
    () => cashStatus(data.txns, data.closes, profile?.openingFloat ?? 0, today),
    [data.txns, data.closes, profile?.openingFloat, today],
  )

  const yesterday = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    return isoDate(d)
  }, [])
  const yTotals = useMemo(() => totals(txnsOn(data.txns, yesterday)), [data.txns, yesterday])
  const incomeGrowth = growth(t.income, yTotals.income)
  const expenseGrowth = growth(t.expense, yTotals.expense)

  const days = useMemo(() => lastNDays(7), [])
  const series = useMemo(() => dailySeries(data.txns, days), [data.txns, days])
  const maxBar = Math.max(1, ...series.map((s) => Math.max(s.income, s.expense)))

  const recent = useMemo(
    () =>
      [...data.txns]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.date.localeCompare(a.date))
        .slice(0, 5),
    [data.txns],
  )

  const expenseCats = useMemo(() => byCategory(todayTxns, 'expense'), [todayTxns])
  const incomeCats = useMemo(() => byCategory(todayTxns, 'income'), [todayTxns])

  const baseInsight = useMemo(
    () =>
      fallbackInsight({
        periodLabel: 'hoy',
        income: t.income,
        expense: t.expense,
        net: t.net,
        topExpense: expenseCats[0],
        topIncome: incomeCats[0],
        differences: 0,
        closeCount: data.closes.filter((c) => c.date === today).length,
        growth: incomeGrowth,
        currency: profile?.currency,
      }, settings.summaryLanguage),
    [t, expenseCats, incomeCats, data.closes, today, incomeGrowth, profile?.currency, settings.summaryLanguage],
  )

  const insight = aiText ?? baseInsight

  const analyze = async () => {
    setAnalyzing(true)
    const res = await generateInsight(
      {
        periodLabel: 'hoy',
        income: t.income,
        expense: t.expense,
        net: t.net,
        topExpense: expenseCats[0],
        topIncome: incomeCats[0],
        differences: 0,
        closeCount: data.closes.filter((c) => c.date === today).length,
        growth: incomeGrowth,
        currency: profile?.currency,
      },
      settings.model,
      settings.aiEnabled,
      settings.summaryLanguage,
    )
    setAiText(res.text)
    setAnalyzing(false)
    if (!res.usedAI) toast('Resumen generado sin IA (revisa Ajustes para conectarla).', 'info')
  }

  const listen = () => {
    if (!settings.voiceEnabled) {
      toast('La voz está desactivada en Ajustes.', 'info')
      return
    }
    stopSpeaking()
    const ok = speak(insight, { language: settings.summaryLanguage })
    setVoiceState(ok ? 'speaking' : 'idle')
    if (!ok) toast('Este navegador no tiene voz disponible.', 'info')
  }

  const togglePause = () => {
    const next = togglePauseSpeaking()
    if (next === 'idle') {
      // nothing playing; restart
      listen()
      return
    }
    setVoiceState(next === 'paused' ? 'paused' : 'speaking')
  }

  const stopVoice = () => {
    stopSpeaking()
    setVoiceState('idle')
  }

  const preset = profile ? presetById(profile.type) : null

  if (data.txns.length === 0) {
    return (
      <div className="page">
        <PageHead
          title="Hoy"
          subtitle={capitalize(longDate(today))}
          onScan={onScan}
          onAdd={() => onAdd('income')}
        />
        <Card className="first-run">
          <div className="first-run-art">
            <div className="receipt-demo">
              <span />
              <span />
              <span />
              <span className="receipt-total" />
            </div>
          </div>
          <div className="first-run-copy">
            <span className="eyebrow dark">Primer paso</span>
            <h2>Escanea tu primer ticket y mira la magia</h2>
            <p>
              Toma una foto de una nota de venta o un ticket de compra. Caja Clara lo lee, separa ventas de
              gastos y lo deja listo para que solo confirmes.
            </p>
            <div className="first-run-actions">
              <Button onClick={onScan}>
                <ScanLine size={17} /> Escanear ticket
              </Button>
              <Button variant="soft" onClick={() => onAdd('income')}>
                <Plus size={17} /> Registrar a mano
              </Button>
            </div>
            <button className="link-btn left" onClick={() => goTo('reportes')}>
              Ver cómo se verán tus reportes <ArrowRight size={14} />
            </button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHead
        title="Hoy"
        subtitle={capitalize(longDate(today))}
        onScan={onScan}
        onAdd={() => onAdd('income')}
      />

      <div className="stats-row">
        <Card className="cash-card">
          <div className="cash-card-top">
            <span className="cash-label">
              <Wallet size={15} /> Efectivo en caja
            </span>
            {cash.closedToday ? (
              <Badge tone="lime">Cerrado hoy</Badge>
            ) : (
              <Badge tone="lime-soft">Por cerrar</Badge>
            )}
          </div>
          <div className="cash-amount">{money(cash.expected, profile?.currency)}</div>
          <div className="cash-meta">
            <span>Base {money(cash.base, profile?.currency)}</span>
            <span className="cash-dot">·</span>
            <span>+{money(cash.cashIn, profile?.currency)}</span>
            <span className="cash-dot">·</span>
            <span>−{money(cash.cashOut, profile?.currency)}</span>
          </div>
          <button className="cash-cta" onClick={onCloseDay}>
            <Scale size={15} /> {cash.closedToday ? 'Ver corte de hoy' : 'Hacer corte de caja'}
            <ChevronRight size={15} />
          </button>
        </Card>

        <StatCard
          icon={<TrendingUp size={17} />}
          label="Ventas de hoy"
          value={money(t.income, profile?.currency)}
          foot={`${todayTxns.filter((x) => x.type === 'income').length} movimientos`}
          delta={incomeGrowth}
          tone="green"
        />
        <StatCard
          icon={<TrendingDown size={17} />}
          label="Gastos de hoy"
          value={money(t.expense, profile?.currency)}
          foot={`${todayTxns.filter((x) => x.type === 'expense').length} movimientos`}
          delta={expenseGrowth}
          tone="amber"
          invertDelta
        />
        <StatCard
          icon={<CircleDollarSign size={17} />}
          label="Utilidad del día"
          value={money(t.net, profile?.currency)}
          foot={t.net >= 0 ? 'Vas ganando' : 'Vas perdiendo'}
          tone={t.net >= 0 ? 'green' : 'red'}
        />
      </div>

      <div className="dash-grid">
        <div className="dash-main">
          <Card className="chart-card">
            <div className="card-head">
              <div>
                <h3>Últimos 7 días</h3>
                <p className="card-sub">Ventas y gastos por día</p>
              </div>
              <div className="legend">
                <span>
                  <i className="dot dot-green" /> Ventas
                </span>
                <span>
                  <i className="dot dot-amber" /> Gastos
                </span>
              </div>
            </div>
            <div className="bars">
              {series.map((s) => (
                <div className="bar-col" key={s.date} title={`${s.date} · ventas ${money(s.income)} · gastos ${money(s.expense)}`}>
                  <div className="bar-pair">
                    <span
                      className="bar bar-income"
                      style={{ height: `${Math.max(3, (s.income / maxBar) * 100)}%` }}
                    />
                    <span
                      className="bar bar-expense"
                      style={{ height: `${Math.max(3, (s.expense / maxBar) * 100)}%` }}
                    />
                  </div>
                  <span className={`bar-day ${s.date === today ? 'bar-today' : ''}`}>
                    {s.date === today ? 'Hoy' : shortDate(s.date)}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="recent-card">
            <div className="card-head">
              <div>
                <h3>Movimientos recientes</h3>
                <p className="card-sub">{t.count} hoy · {data.txns.length} en total</p>
              </div>
              <button className="link-btn" onClick={() => goTo('movimientos')}>
                Ver todos <ArrowRight size={14} />
              </button>
            </div>
            <div className="txn-list">
              {recent.map((txn) => (
                <button className="txn-row" key={txn.id} onClick={() => onEdit(txn)}>
                  <span className={`txn-icon ${txn.type === 'income' ? 'txn-in' : 'txn-out'}`}>
                    {txn.type === 'income' ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                  </span>
                  <span className="txn-main">
                    <span className="txn-concept">{txn.concept}</span>
                    <span className="txn-meta">
                      {txn.category} · {txn.method === 'cash' ? 'Efectivo' : txn.method === 'card' ? 'Tarjeta' : 'Transferencia'} ·{' '}
                      {relativeDay(txn.date)}
                    </span>
                  </span>
                  <span className={`txn-amount ${txn.type === 'income' ? 'amount-in' : 'amount-out'}`}>
                    {txn.type === 'income' ? '+' : '−'}
                    {money(txn.amount, profile?.currency)}
                  </span>
                </button>
              ))}
            </div>
          </Card>
        </div>

        <aside className="dash-side">
          <Card className="insight-card">
            <div className="insight-top">
              <span className="insight-icon">
                <Sparkles size={16} />
              </span>
              <span className="insight-label">Tu resumen</span>
              <Badge tone={settings.aiEnabled && settings.model ? 'green' : 'neutral'} className="insight-badge">
                {settings.aiEnabled && settings.model ? 'IA local' : 'Sin IA'}
              </Badge>
            </div>
            <p className="insight-text">{insight}</p>
            <div className="insight-actions">
              <Button size="sm" variant="dark" onClick={analyze} disabled={analyzing}>
                <Sparkles size={14} /> {analyzing ? 'Analizando…' : 'Analizar con IA'}
              </Button>
              <button className="icon-btn soft" onClick={listen} aria-label="Escuchar resumen" title="Escuchar resumen">
                <Volume2 size={16} />
              </button>
              <button
                className="icon-btn soft"
                onClick={togglePause}
                aria-label={voiceState === 'paused' ? 'Reanudar resumen' : 'Pausar resumen'}
                title={voiceState === 'paused' ? 'Reanudar' : 'Pausar'}
              >
                {voiceState === 'paused' ? <Play size={16} /> : <Pause size={16} />}
              </button>
              <button className="icon-btn soft" onClick={stopVoice} aria-label="Detener resumen" title="Detener">
                <Square size={16} />
              </button>
              <button className="icon-btn soft" onClick={listen} aria-label="Reiniciar resumen" title="Reiniciar">
                <RotateCcw size={16} />
              </button>
            </div>
            {preset && (
              <div className="insight-foot">
                <span className="type-emoji small">{preset.emoji}</span>
                Adaptado a {preset.label.toLowerCase()}
              </div>
            )}
          </Card>

          <Card className="quick-card">
            <h3>Atajos</h3>
            <div className="quick-grid">
              <button className="quick-btn" onClick={onScan}>
                <span className="quick-icon lime">
                  <ScanLine size={19} />
                </span>
                <span>
                  <strong>Escanear</strong>
                  <small>Ticket o nota</small>
                </span>
              </button>
              <button className="quick-btn" onClick={() => onAdd('income')}>
                <span className="quick-icon green">
                  <ArrowDownLeft size={19} />
                </span>
                <span>
                  <strong>Venta</strong>
                  <small>Registrar ingreso</small>
                </span>
              </button>
              <button className="quick-btn" onClick={() => onAdd('expense')}>
                <span className="quick-icon amber">
                  <ArrowUpRight size={19} />
                </span>
                <span>
                  <strong>Gasto</strong>
                  <small>Registrar salida</small>
                </span>
              </button>
              <button className="quick-btn" onClick={onCloseDay}>
                <span className="quick-icon blue">
                  <Scale size={19} />
                </span>
                <span>
                  <strong>Corte</strong>
                  <small>Cuadrar efectivo</small>
                </span>
              </button>
            </div>
          </Card>

          <Card className="mini-flow-card">
            <div className="card-head compact">
              <h3>Flujo de hoy</h3>
              <Badge tone="neutral">{t.count} movs</Badge>
            </div>
            <MermaidChart
              ariaLabel="Flujo de dinero de hoy"
              chart={`flowchart LR
  A["Ventas<br/>${money(t.income, profile?.currency).replace(/[:\[\]"()]/g, ' ')}"] --> C["Caja esperada<br/>${money(cash.expected, profile?.currency).replace(/[:\[\]"()]/g, ' ')}"]
  B["Gastos<br/>${money(t.expense, profile?.currency).replace(/[:\[\]"()]/g, ' ')}"] --> C
  classDef inNode fill:#e7f4ee,stroke:#12735c,color:#0e1f19;
  classDef outNode fill:#fff1e6,stroke:#c98a2e,color:#0e1f19;
  classDef boxNode fill:#0c2b24,stroke:#0c2b24,color:#d6f36b;
  class A inNode;
  class B outNode;
  class C boxNode;`}
            />
          </Card>
        </aside>
      </div>
    </div>
  )
}

function PageHead({
  title,
  subtitle,
  onScan,
  onAdd,
}: {
  title: string
  subtitle: string
  onScan: () => void
  onAdd: () => void
}) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        <p className="page-sub">{subtitle}</p>
      </div>
      <div className="page-actions">
        <Button variant="soft" size="md" onClick={onAdd} className="hide-sm">
          <Plus size={17} /> Registrar
        </Button>
        <Button size="md" onClick={onScan}>
          <ScanLine size={17} /> Escanear ticket
        </Button>
      </div>
    </header>
  )
}

function StatCard({
  icon,
  label,
  value,
  foot,
  delta,
  tone,
  invertDelta,
}: {
  icon: ReactNode
  label: string
  value: string
  foot: string
  delta?: number | null
  tone: 'green' | 'amber' | 'red'
  invertDelta?: boolean
}) {
  const showDelta = delta !== null && delta !== undefined && Number.isFinite(delta)
  const good = invertDelta ? (delta ?? 0) <= 0 : (delta ?? 0) >= 0
  return (
    <Card className={`stat-card stat-${tone}`}>
      <div className="stat-top">
        <span className={`stat-icon stat-icon-${tone}`}>{icon}</span>
        {showDelta && (
          <span className={`delta ${good ? 'delta-good' : 'delta-bad'}`}>
            {delta! >= 0 ? '+' : ''}
            {Math.round(delta! * 100)}%
          </span>
        )}
      </div>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      <span className="stat-foot">{foot}</span>
    </Card>
  )
}
