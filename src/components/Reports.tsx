import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Download,
  Pause,
  PieChart,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  Wallet,
} from 'lucide-react'
import { byCategory, dailySeries, growth, lastNDays, totals, txnsBetween } from '../lib/calc'
import { fallbackInsight, generateInsight } from '../lib/ollama'
import { speak, speechStatus, stopSpeaking, togglePauseSpeaking } from '../lib/tts'
import { isoDate, money, shortDate } from '../lib/utils'
import { useStore } from '../store'
import { Badge, Button, Card, EmptyState, Segmented, useToast } from './ui'
import { MermaidChart } from './MermaidChart'

type Range = '7d' | '30d' | 'month'

export function Reports() {
  const { data, profile, settings } = useStore()
  const toast = useToast()
  const [range, setRange] = useState<Range>('7d')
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

  const { from, to, label, prevFrom, prevTo } = useMemo(() => {
    const today = isoDate()
    if (range === 'month') {
      const first = `${today.slice(0, 7)}-01`
      const d = new Date()
      const prevMonth = new Date(d.getFullYear(), d.getMonth() - 1, 1)
      const prevFirst = isoDate(prevMonth)
      const prevLast = new Date(d.getFullYear(), d.getMonth(), 0)
      return {
        from: first,
        to: today,
        label: 'este mes',
        prevFrom: prevFirst,
        prevTo: isoDate(prevLast),
      }
    }
    const n = range === '7d' ? 7 : 30
    const start = new Date()
    start.setDate(start.getDate() - (n - 1))
    const prevEnd = new Date(start)
    prevEnd.setDate(prevEnd.getDate() - 1)
    const prevStart = new Date(prevEnd)
    prevStart.setDate(prevStart.getDate() - (n - 1))
    return {
      from: isoDate(start),
      to: today,
      label: range === '7d' ? 'los últimos 7 días' : 'los últimos 30 días',
      prevFrom: isoDate(prevStart),
      prevTo: isoDate(prevEnd),
    }
  }, [range])

  const txns = useMemo(() => txnsBetween(data.txns, from, to), [data.txns, from, to])
  const prevTxns = useMemo(() => txnsBetween(data.txns, prevFrom, prevTo), [data.txns, prevFrom, prevTo])
  const t = useMemo(() => totals(txns), [txns])
  const prev = useMemo(() => totals(prevTxns), [prevTxns])
  const incomeGrowth = growth(t.income, prev.income)
  const expenseGrowth = growth(t.expense, prev.expense)
  const margin = t.income > 0 ? t.net / t.income : 0

  const expenseCats = useMemo(() => byCategory(txns, 'expense'), [txns])
  const incomeCats = useMemo(() => byCategory(txns, 'income'), [txns])
  const closessInRange = useMemo(
    () => data.closes.filter((c) => c.date >= from && c.date <= to),
    [data.closes, from, to],
  )
  const diffSum = useMemo(
    () => closessInRange.reduce((sum, c) => sum + Math.abs(c.difference), 0),
    [closessInRange],
  )

  const days = useMemo(() => (range === '7d' ? lastNDays(7) : lastNDays(14)), [range])
  const series = useMemo(() => dailySeries(txns, days), [txns, days])
  const maxNet = Math.max(1, ...series.map((s) => Math.abs(s.net)))

  const baseInsight = useMemo(
    () =>
      fallbackInsight({
        periodLabel: label,
        income: t.income,
        expense: t.expense,
        net: t.net,
        topExpense: expenseCats[0],
        topIncome: incomeCats[0],
        differences: diffSum,
        closeCount: closessInRange.length,
        growth: incomeGrowth,
        currency: profile?.currency,
      }, settings.summaryLanguage),
    [label, t, expenseCats, incomeCats, diffSum, closessInRange, incomeGrowth, profile?.currency, settings.summaryLanguage],
  )

  const insight = aiText ?? baseInsight

  useEffect(() => {
    setAiText(null)
  }, [range, settings.summaryLanguage])

  const analyze = async () => {
    setAnalyzing(true)
    const res = await generateInsight(
      {
        periodLabel: label,
        income: t.income,
        expense: t.expense,
        net: t.net,
        topExpense: expenseCats[0],
        topIncome: incomeCats[0],
        differences: diffSum,
        closeCount: closessInRange.length,
        growth: incomeGrowth,
        currency: profile?.currency,
      },
      settings.model,
      settings.aiEnabled,
      settings.summaryLanguage,
    )
    setAiText(res.text)
    setAnalyzing(false)
    if (!res.usedAI) toast('Resumen generado sin IA. Puedes conectarla en Ajustes.', 'info')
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
      listen()
      return
    }
    setVoiceState(next === 'paused' ? 'paused' : 'speaking')
  }

  const stopVoice = () => {
    stopSpeaking()
    setVoiceState('idle')
  }

  const pieData = useMemo(() => {
    if (!expenseCats.length) return ''
    const top = expenseCats.slice(0, 6)
    const rest = expenseCats.slice(6).reduce((s, c) => s + c.total, 0)
    const rows = top.map((c) => `  "${escapeMermaid(c.category)}" : ${Math.round(c.total * 100) / 100}`)
    if (rest > 0) rows.push(`  "Otros" : ${Math.round(rest * 100) / 100}`)
    return `pie showData\n${rows.join('\n')}`
  }, [expenseCats])

  const flowData = useMemo(() => {
    const income = escapeMermaid(money(t.income, profile?.currency))
    const expense = escapeMermaid(money(t.expense, profile?.currency))
    const net = escapeMermaid(money(Math.abs(t.net), profile?.currency))
    const netLabel = t.net >= 0 ? 'Utilidad' : 'Perdida'
    return `flowchart LR
  V["Ventas<br/>${income}"] --> C["Periodo"]
  G["Gastos<br/>${expense}"] --> C
  C --> U["${netLabel}<br/>${net}"]
  classDef inNode fill:#e7f4ee,stroke:#12735c,color:#0e1f19;
  classDef outNode fill:#fff1e6,stroke:#c98a2e,color:#0e1f19;
  classDef boxNode fill:#0c2b24,stroke:#0c2b24,color:#d6f36b;
  class V inNode;
  class G outNode;
  class C boxNode;
  class U boxNode;`
  }, [t, profile?.currency])

  const exportCsv = () => {
    const header = 'fecha,tipo,concepto,categoria,metodo,monto\n'
    const rows = txns
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((x) =>
        [
          x.date,
          x.type === 'income' ? 'ingreso' : 'gasto',
          `"${x.concept.replace(/"/g, '""')}"`,
          `"${x.category.replace(/"/g, '""')}"`,
          x.method,
          x.amount.toFixed(2),
        ].join(','),
      )
      .join('\n')
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `caja-clara-${from}-a-${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast('Reporte descargado en CSV.')
  }

  if (data.txns.length === 0) {
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Reportes</h1>
            <p className="page-sub">Entiende a dónde se va y de dónde viene tu dinero.</p>
          </div>
        </header>
        <Card>
          <EmptyState
            icon={<BarChart3 size={22} />}
            title="Aún no hay datos para graficar"
            text="Registra o escanea algunos movimientos y aquí verás tus números, gráficas y consejos."
          />
        </Card>
      </div>
    )
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Reportes</h1>
          <p className="page-sub">Entiende a dónde se va y de dónde viene tu dinero.</p>
        </div>
        <div className="page-actions">
          <Segmented<Range>
            value={range}
            onChange={setRange}
            options={[
              { value: '7d', label: '7 días' },
              { value: '30d', label: '30 días' },
              { value: 'month', label: 'Este mes' },
            ]}
          />
          <Button variant="soft" onClick={exportCsv}>
            <Download size={16} /> CSV
          </Button>
        </div>
      </header>

      <div className="stats-row reports-stats">
        <Card className="rstat">
          <span className="rstat-label">
            <ArrowUpRight size={15} /> Ventas
          </span>
          <strong>{money(t.income, profile?.currency)}</strong>
          <Delta value={incomeGrowth} good={incomeGrowth !== null && incomeGrowth >= 0} />
        </Card>
        <Card className="rstat">
          <span className="rstat-label">
            <ArrowDownRight size={15} /> Gastos
          </span>
          <strong>{money(t.expense, profile?.currency)}</strong>
          <Delta value={expenseGrowth} good={expenseGrowth !== null && expenseGrowth <= 0} />
        </Card>
        <Card className="rstat">
          <span className="rstat-label">
            <Wallet size={15} /> Utilidad
          </span>
          <strong className={t.net >= 0 ? 'positive' : 'negative'}>{money(t.net, profile?.currency)}</strong>
          <span className="rstat-foot">
            {t.income > 0 ? `Margen ${Math.round(margin * 100)}%` : 'Sin ventas en el periodo'}
          </span>
        </Card>
        <Card className="rstat">
          <span className="rstat-label">
            <BarChart3 size={15} /> Cortes
          </span>
          <strong>{closessInRange.length}</strong>
          <span className="rstat-foot">
            {diffSum > 0 ? `${money(diffSum, profile?.currency)} en diferencias` : 'Sin diferencias'}
          </span>
        </Card>
      </div>

      <div className="report-grid">
        <Card className="report-chart">
          <div className="card-head">
            <div>
              <h3>Utilidad por día</h3>
              <p className="card-sub">Verde arriba, rojo abajo. Así se movió tu caja.</p>
            </div>
          </div>
          <div className="net-chart">
            {series.map((s) => (
              <div className="net-col" key={s.date} title={`${s.date} · ${money(s.net, profile?.currency)}`}>
                <div className="net-track">
                  <span
                    className={`net-bar ${s.net >= 0 ? 'net-up' : 'net-down'}`}
                    style={{ height: `${Math.max(2, (Math.abs(s.net) / maxNet) * 46)}%` }}
                  />
                </div>
                <span className="net-day">{shortDate(s.date)}</span>
              </div>
            ))}
          </div>
          <div className="net-legend">
            <span>Mejor día: {bestDay(series, profile?.currency).label}</span>
            <span>Total: {money(t.net, profile?.currency)}</span>
          </div>
        </Card>

        <Card className="insight-card report-insight">
          <div className="insight-top">
            <span className="insight-icon">
              <Sparkles size={16} />
            </span>
            <span className="insight-label">Lectura del periodo</span>
            <Badge tone={settings.aiEnabled && settings.model ? 'green' : 'neutral'} className="insight-badge">
              {settings.aiEnabled && settings.model ? 'IA local' : 'Sin IA'}
            </Badge>
          </div>
          <p className="insight-text">{insight}</p>
          <div className="insight-actions">
            <Button size="sm" variant="dark" onClick={analyze} disabled={analyzing}>
              <Sparkles size={14} /> {analyzing ? 'Analizando…' : 'Analizar con IA'}
            </Button>
            <button className="icon-btn soft" onClick={listen} aria-label="Escuchar resumen" title="Escuchar">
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
        </Card>
      </div>

      <div className="report-grid two">
        <Card className="report-pie">
          <div className="card-head">
            <div>
              <h3>Gastos por categoría</h3>
              <p className="card-sub">Dónde se concentra tu dinero.</p>
            </div>
            <PieChart size={18} className="head-icon" />
          </div>
          {expenseCats.length === 0 ? (
            <p className="muted small pad">No hay gastos en este periodo.</p>
          ) : (
            <>
              <MermaidChart chart={pieData} ariaLabel="Gastos por categoría" className="pie-chart" />
              <div className="cat-list">
                {expenseCats.slice(0, 6).map((c, i) => (
                  <div className="cat-row" key={c.category}>
                    <span className={`cat-dot cat-${i % 6}`} />
                    <span className="cat-name">{c.category}</span>
                    <span className="cat-bar">
                      <span style={{ width: `${(c.total / expenseCats[0].total) * 100}%` }} />
                    </span>
                    <strong>{money(c.total, profile?.currency)}</strong>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>

        <Card className="report-flow">
          <div className="card-head">
            <div>
              <h3>Flujo del periodo</h3>
              <p className="card-sub">Lo que entró, lo que salió y lo que quedó.</p>
            </div>
          </div>
          <MermaidChart chart={flowData} ariaLabel="Flujo de dinero del periodo" className="flow-chart" />
          <div className="flow-stats">
            <div>
              <span>Ingresos</span>
              <strong className="amount-in">{money(t.income, profile?.currency)}</strong>
            </div>
            <div>
              <span>Gastos</span>
              <strong className="amount-out">{money(t.expense, profile?.currency)}</strong>
            </div>
            <div>
              <span>Utilidad</span>
              <strong className={t.net >= 0 ? 'amount-in' : 'amount-out'}>
                {money(t.net, profile?.currency)}
              </strong>
            </div>
          </div>
        </Card>
      </div>

      {incomeCats.length > 0 && (
        <Card className="income-breakdown">
          <div className="card-head compact">
            <h3>Ingresos por categoría</h3>
            <Badge tone="green">{money(t.income, profile?.currency)}</Badge>
          </div>
          <div className="income-bars">
            {incomeCats.map((c) => (
              <div className="income-row" key={c.category}>
                <span>{c.category}</span>
                <span className="cat-bar">
                  <span style={{ width: `${(c.total / incomeCats[0].total) * 100}%` }} />
                </span>
                <strong>{money(c.total, profile?.currency)}</strong>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}

function Delta({ value, good }: { value: number | null; good: boolean }) {
  if (value === null || !Number.isFinite(value)) {
    return <span className="rstat-foot">Sin periodo anterior</span>
  }
  return (
    <span className={`rstat-delta ${good ? 'delta-good' : 'delta-bad'}`}>
      {value >= 0 ? '+' : ''}
      {Math.round(value * 100)}% vs periodo anterior
    </span>
  )
}

function bestDay(series: { date: string; net: number }[], currency?: string): { label: string } {
  if (!series.length) return { label: '—' }
  const best = series.reduce((a, b) => (b.net > a.net ? b : a))
  return { label: `${shortDate(best.date)} (${money(best.net, currency)})` }
}

function escapeMermaid(s: string): string {
  return s
    .replace(/"/g, "'")
    .replace(/[:\[\]\(\)]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
