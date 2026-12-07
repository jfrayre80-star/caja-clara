import { useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Calculator,
  CheckCircle2,
  Coins,
  Info,
  RotateCcw,
  Save,
  Scale,
  Volume2,
} from 'lucide-react'
import type { Close } from '../lib/types'
import { totals } from '../lib/calc'
import { DENOMINATIONS } from '../lib/presets'
import { closeSpeech, speak } from '../lib/tts'
import { capitalize, isoDate, longDate, money, round2, shortDate, uid } from '../lib/utils'
import { useStore } from '../store'
import { Badge, Button, Card, MoneyInput, Segmented, useToast } from './ui'

export function CashClose() {
  const { data, profile, settings, addClose } = useStore()
  const toast = useToast()
  const today = isoDate()
  const currency = profile?.currency
  const existing = data.closes.find((c) => c.date === today)
  const [redo, setRedo] = useState(false)
  const [mode, setMode] = useState<'denoms' | 'direct'>('denoms')
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [directTotal, setDirectTotal] = useState(0)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState<Close | null>(null)

  // Base = last close strictly before today (or the opening float).
  const baseInfo = useMemo(() => {
    const prev = data.closes
      .filter((c) => c.date < today)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    const last = prev[prev.length - 1]
    const base = last ? last.counted : profile?.openingFloat ?? 0
    const relevant = data.txns.filter((t) => {
      if (t.method !== 'cash') return false
      if (t.date > today) return false
      return last ? t.date > last.date : true
    })
    const t = totals(relevant)
    return {
      last,
      base,
      cashIn: t.cashIn,
      cashOut: t.cashOut,
      expected: round2(base + t.cashIn - t.cashOut),
      movements: relevant.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)),
    }
  }, [data.closes, data.txns, profile?.openingFloat, today])

  const counted = useMemo(() => {
    if (mode === 'direct') return round2(directTotal)
    return round2(
      DENOMINATIONS.reduce((sum, d) => sum + (counts[String(d.value)] ?? 0) * d.value, 0),
    )
  }, [mode, directTotal, counts])

  const difference = round2(counted - baseInfo.expected)
  const hasCount = mode === 'direct' ? directTotal > 0 : Object.values(counts).some((n) => n > 0)

  const setCount = (value: number, n: number) => {
    setCounts((prev) => ({ ...prev, [String(value)]: Math.max(0, Math.min(9999, Math.floor(n) || 0)) }))
  }

  const resetForm = () => {
    setCounts({})
    setDirectTotal(0)
    setNote('')
    setSaved(null)
  }

  const save = () => {
    if (!profile) return
    if (!hasCount) {
      toast('Cuenta el efectivo o escribe el total antes de cerrar.', 'info')
      return
    }
    const close: Close = {
      id: uid(),
      date: today,
      openingBase: round2(baseInfo.base),
      cashIn: baseInfo.cashIn,
      cashOut: baseInfo.cashOut,
      expected: baseInfo.expected,
      counted,
      difference,
      note: note.trim() || undefined,
      createdAt: new Date().toISOString(),
    }
    addClose(close)
    setSaved(close)
    setRedo(false)
    if (settings.voiceEnabled) {
      speak(closeSpeech({ expected: close.expected, counted, difference, language: settings.summaryLanguage, currency }), {
        language: settings.summaryLanguage,
      })
    }
    toast('Corte guardado. La caja quedó cuadrada contra lo contado.')
  }

  const showForm = !existing || redo || Boolean(saved)
  const displayClose = saved ?? existing

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Corte de caja</h1>
          <p className="page-sub">{capitalize(longDate(today))} · cuadra el efectivo al peso</p>
        </div>
      </header>

      {existing && !redo && !saved && (
        <Card className={`close-result ${existing.difference === 0 ? 'close-ok' : 'close-diff'}`}>
          <div className="close-result-head">
            <span className="close-result-icon">
              {existing.difference === 0 ? <BadgeCheck size={26} /> : <Scale size={26} />}
            </span>
            <div>
              <Badge tone={existing.difference === 0 ? 'green' : 'amber'}>
                {existing.difference === 0
                  ? 'Caja cuadrada'
                  : existing.difference > 0
                    ? `Sobrante de ${money(existing.difference, currency)}`
                    : `Faltante de ${money(Math.abs(existing.difference), currency)}`}
              </Badge>
              <h2>Corte de hoy guardado</h2>
              <p>
                Esperado {money(existing.expected, currency)} · contado {money(existing.counted, currency)}
              </p>
            </div>
            <div className="close-result-actions">
              <Button
                variant="soft"
                size="sm"
                onClick={() => {
                  setRedo(true)
                  resetForm()
                }}
              >
                <RotateCcw size={15} /> Rehacer
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  speak(
                    closeSpeech({
                      expected: existing.expected,
                      counted: existing.counted,
                      difference: existing.difference,
                      language: settings.summaryLanguage,
                      currency,
                    }),
                    { language: settings.summaryLanguage },
                  )
                }
              >
                <Volume2 size={15} /> Escuchar
              </Button>
            </div>
          </div>
          {existing.note && <p className="close-note">“{existing.note}”</p>}
        </Card>
      )}

      {showForm && (
        <div className="close-grid">
          <div className="close-left">
            <Card className="formula-card">
              <div className="formula-head">
                <span className="formula-icon">
                  <Calculator size={18} />
                </span>
                <div>
                  <h3>Cómo se calcula</h3>
                  <p className="card-sub">
                    {baseInfo.last
                      ? `Desde tu último corte del ${shortDate(baseInfo.last.date)}`
                      : 'Desde tu fondo inicial'}
                  </p>
                </div>
              </div>
              <div className="formula">
                <div className="formula-row">
                  <span>Base (contado anterior o fondo)</span>
                  <strong>{money(baseInfo.base, currency)}</strong>
                </div>
                <div className="formula-row in">
                  <span>
                    <ArrowDownLeft size={14} /> Entradas en efectivo
                  </span>
                  <strong>+{money(baseInfo.cashIn, currency)}</strong>
                </div>
                <div className="formula-row out">
                  <span>
                    <ArrowUpRight size={14} /> Salidas en efectivo
                  </span>
                  <strong>−{money(baseInfo.cashOut, currency)}</strong>
                </div>
                <div className="formula-row total">
                  <span>Debería haber en caja</span>
                  <strong>{money(baseInfo.expected, currency)}</strong>
                </div>
              </div>
              <p className="formula-hint">
                <Info size={14} /> Solo se considera el dinero en efectivo. Tarjeta y transferencia no entran al
                cajón.
              </p>
            </Card>

            <Card className="movements-mini">
              <div className="card-head compact">
                <h3>Movimientos en efectivo</h3>
                <Badge tone="neutral">{baseInfo.movements.length}</Badge>
              </div>
              {baseInfo.movements.length === 0 ? (
                <p className="muted small pad">No hay movimientos en efectivo desde el último corte.</p>
              ) : (
                <div className="mini-list">
                  {baseInfo.movements.slice(-8).map((t) => (
                    <div className="mini-row" key={t.id}>
                      <span className={`mini-dot ${t.type === 'income' ? 'dot-green' : 'dot-amber'}`} />
                      <span className="mini-concept">
                        {t.concept}
                        <small>{shortDate(t.date)}</small>
                      </span>
                      <span className={t.type === 'income' ? 'amount-in' : 'amount-out'}>
                        {t.type === 'income' ? '+' : '−'}
                        {money(t.amount, currency)}
                      </span>
                    </div>
                  ))}
                  {baseInfo.movements.length > 8 && (
                    <p className="muted small pad">+{baseInfo.movements.length - 8} movimientos más…</p>
                  )}
                </div>
              )}
            </Card>
          </div>

          <div className="close-right">
            <Card className="count-card">
              <div className="card-head">
                <div>
                  <h3>Cuenta tu efectivo</h3>
                  <p className="card-sub">Billetes y monedas que hay en el cajón ahora.</p>
                </div>
                <Segmented
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'denoms', label: 'Por piezas' },
                    { value: 'direct', label: 'Total' },
                  ]}
                />
              </div>

              {mode === 'denoms' ? (
                <>
                  <span className="denom-title">
                    <Coins size={14} /> Billetes
                  </span>
                  <div className="denom-grid">
                    {DENOMINATIONS.filter((d) => d.kind === 'billete').map((d) => (
                      <DenomInput
                        key={d.value}
                        label={d.label}
                        unit={d.value}
                        currency={currency}
                        value={counts[String(d.value)] ?? 0}
                        onChange={(n) => setCount(d.value, n)}
                      />
                    ))}
                  </div>
                  <span className="denom-title">
                    <Coins size={14} /> Monedas
                  </span>
                  <div className="denom-grid coins">
                    {DENOMINATIONS.filter((d) => d.kind === 'moneda').map((d) => (
                      <DenomInput
                        key={d.value}
                        label={d.label}
                        unit={d.value}
                        currency={currency}
                        value={counts[String(d.value)] ?? 0}
                        onChange={(n) => setCount(d.value, n)}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="direct-count">
                  <span className="field-label">Total contado en la caja</span>
                  <MoneyInput value={directTotal} onValue={setDirectTotal} autoFocus />
                </div>
              )}

              <div className="count-summary">
                <div>
                  <span>Contado</span>
                  <strong className="counted-value">{money(counted, currency)}</strong>
                </div>
                <div>
                  <span>Esperado</span>
                  <strong>{money(baseInfo.expected, currency)}</strong>
                </div>
                <div className={`count-diff ${difference === 0 ? 'diff-ok' : difference > 0 ? 'diff-over' : 'diff-short'}`}>
                  <span>Diferencia</span>
                  <strong>{difference > 0 ? '+' : ''}{money(difference, currency)}</strong>
                  <small>
                    {difference === 0 ? 'Cuadra exacto' : difference > 0 ? 'Sobrante' : 'Faltante'}
                  </small>
                </div>
              </div>

              <label className="field">
                <span className="field-label">Nota del corte (opcional)</span>
                <textarea
                  className="input textarea"
                  rows={2}
                  placeholder="Ej. Faltaron $20, se dio cambio de más."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>

              <div className="count-actions">
                <button className="link-btn" onClick={resetForm}>
                  <RotateCcw size={14} /> Limpiar conteo
                </button>
                <Button size="lg" onClick={save} disabled={!hasCount}>
                  <Save size={17} /> Guardar corte
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {displayClose && (
        <Card className="success-banner">
          <CheckCircle2 size={20} />
          <div>
            <strong>Corte listo.</strong> Esperado {money(displayClose.expected, currency)} · contado{' '}
            {money(displayClose.counted, currency)}.
            {displayClose.difference !== 0 &&
              ` Diferencia: ${displayClose.difference > 0 ? '+' : ''}${money(displayClose.difference, currency)}.`}
          </div>
        </Card>
      )}

      <Card className="history-card">
        <div className="card-head">
          <div>
            <h3>Historial de cortes</h3>
            <p className="card-sub">Los últimos cierres de caja.</p>
          </div>
          <Badge tone="neutral">{data.closes.length} cortes</Badge>
        </div>
        {data.closes.length === 0 ? (
          <p className="muted small pad">Aún no has cerrado la caja. Haz tu primer corte arriba.</p>
        ) : (
          <div className="close-table">
            <div className="close-table-head">
              <span>Fecha</span>
              <span>Base</span>
              <span>Entradas</span>
              <span>Salidas</span>
              <span>Esperado</span>
              <span>Contado</span>
              <span>Diferencia</span>
            </div>
            {[...data.closes]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 14)
              .map((c) => (
                <div className="close-table-row" key={c.id}>
                  <span className="ct-date">{shortDate(c.date)}</span>
                  <span>{money(c.openingBase, currency)}</span>
                  <span className="amount-in">+{money(c.cashIn, currency)}</span>
                  <span className="amount-out">−{money(c.cashOut, currency)}</span>
                  <span>{money(c.expected, currency)}</span>
                  <span>{money(c.counted, currency)}</span>
                  <span>
                    <Badge tone={c.difference === 0 ? 'green' : c.difference > 0 ? 'amber' : 'red'}>
                      {c.difference > 0 ? '+' : ''}
                      {money(c.difference, currency)}
                    </Badge>
                  </span>
                </div>
              ))}
          </div>
        )}
      </Card>
    </div>
  )
}

function DenomInput({
  label,
  unit,
  currency,
  value,
  onChange,
}: {
  label: string
  unit: number
  currency?: string
  value: number
  onChange: (n: number) => void
}) {
  return (
    <div className={`denom ${value > 0 ? 'denom-active' : ''}`}>
      <span className="denom-label">{label}</span>
      <div className="denom-controls">
        <button type="button" onClick={() => onChange(value - 1)} aria-label={`Quitar ${label}`}>
          −
        </button>
        <input
          inputMode="numeric"
          value={value || ''}
          placeholder="0"
          onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '')))}
          aria-label={`Cantidad de ${label}`}
        />
        <button type="button" onClick={() => onChange(value + 1)} aria-label={`Agregar ${label}`}>
          +
        </button>
      </div>
      {value > 0 && <span className="denom-sub">= {money(value * unit, currency)}</span>}
    </div>
  )
}
