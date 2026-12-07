import { useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  Plus,
  Search,
  ScanLine,
  Trash2,
  X,
} from 'lucide-react'
import type { PayMethod, Txn, TxnType } from '../lib/types'
import { totals, txnsBetween } from '../lib/calc'
import { isoDate, money, relativeDay } from '../lib/utils'
import { useStore } from '../store'
import { Badge, Button, Card, EmptyState, Modal, Segmented, useToast } from './ui'

interface Props {
  onScan: () => void
  onAdd: (type: TxnType) => void
  onEdit: (t: Txn) => void
}

type Period = 'month' | '7d' | 'all'
type TypeFilter = 'all' | TxnType
type MethodFilter = 'all' | PayMethod

export function Movements({ onScan, onAdd, onEdit }: Props) {
  const { data, profile, deleteTxn } = useStore()
  const toast = useToast()
  const [period, setPeriod] = useState<Period>('month')
  const [type, setType] = useState<TypeFilter>('all')
  const [method, setMethod] = useState<MethodFilter>('all')
  const [query, setQuery] = useState('')
  const [toDelete, setToDelete] = useState<Txn | null>(null)

  const filtered = useMemo(() => {
    const today = isoDate()
    let from = '0000-00-00'
    if (period === '7d') {
      const d = new Date()
      d.setDate(d.getDate() - 6)
      from = isoDate(d)
    } else if (period === 'month') {
      from = `${today.slice(0, 7)}-01`
    }
    const q = query.trim().toLowerCase()
    return txnsBetween(data.txns, from, today)
      .filter((t) => (type === 'all' ? true : t.type === type))
      .filter((t) => (method === 'all' ? true : t.method === method))
      .filter((t) =>
        q
          ? t.concept.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q) ||
            t.amount.toFixed(2).includes(q)
          : true,
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  }, [data.txns, period, type, method, query])

  const t = useMemo(() => totals(filtered), [filtered])

  const groups = useMemo(() => {
    const map = new Map<string, Txn[]>()
    for (const txn of filtered) {
      const list = map.get(txn.date) ?? []
      list.push(txn)
      map.set(txn.date, list)
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [filtered])

  const confirmDelete = () => {
    if (!toDelete) return
    deleteTxn(toDelete.id)
    toast('Movimiento eliminado.')
    setToDelete(null)
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Movimientos</h1>
          <p className="page-sub">Cada peso registrado, en un solo lugar.</p>
        </div>
        <div className="page-actions">
          <Button variant="soft" onClick={() => onAdd('expense')}>
            <Plus size={17} /> Registrar
          </Button>
          <Button onClick={onScan}>
            <ScanLine size={17} /> Escanear
          </Button>
        </div>
      </header>

      <Card className="filters-card">
        <div className="filters-row">
          <div className="search-wrap">
            <Search size={16} />
            <input
              className="search-input"
              placeholder="Buscar concepto, categoría o monto…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button className="search-clear" onClick={() => setQuery('')} aria-label="Limpiar">
                <X size={14} />
              </button>
            )}
          </div>
          <Segmented<Period>
            value={period}
            onChange={setPeriod}
            options={[
              { value: '7d', label: '7 días' },
              { value: 'month', label: 'Este mes' },
              { value: 'all', label: 'Todo' },
            ]}
          />
        </div>
        <div className="filters-row second">
          <Segmented<TypeFilter>
            value={type}
            onChange={setType}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'income', label: 'Ingresos' },
              { value: 'expense', label: 'Gastos' },
            ]}
          />
          <Segmented<MethodFilter>
            value={method}
            onChange={setMethod}
            options={[
              { value: 'all', label: 'Todo método' },
              { value: 'cash', label: 'Efectivo' },
              { value: 'card', label: 'Tarjeta' },
              { value: 'transfer', label: 'Transferencia' },
            ]}
          />
        </div>
      </Card>

      <div className="filter-totals">
        <span>
          <strong>{filtered.length}</strong> movimientos
        </span>
        <span className="ft-in">
          Ingresos <strong>{money(t.income, profile?.currency)}</strong>
        </span>
        <span className="ft-out">
          Gastos <strong>{money(t.expense, profile?.currency)}</strong>
        </span>
        <span className={t.net >= 0 ? 'ft-net' : 'ft-net negative'}>
          Neto <strong>{money(t.net, profile?.currency)}</strong>
        </span>
      </div>

      {groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Search size={22} />}
            title="No hay movimientos con esos filtros"
            text="Prueba con otro periodo o registra tu primer movimiento."
            action={
              <Button variant="soft" onClick={() => onAdd('income')}>
                <Plus size={16} /> Registrar movimiento
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="groups">
          {groups.map(([date, list]) => {
            const dt = totals(list)
            return (
              <Card key={date} className="group-card">
                <div className="group-head">
                  <div>
                    <h3>{relativeDay(date)}</h3>
                    <span className="group-sub">
                      {list.length} movs · {dt.net >= 0 ? 'neto +' : 'neto −'}
                      {money(Math.abs(dt.net), profile?.currency)}
                    </span>
                  </div>
                  <div className="group-totals">
                    <span className="amount-in">+{money(dt.income, profile?.currency)}</span>
                    <span className="amount-out">−{money(dt.expense, profile?.currency)}</span>
                  </div>
                </div>
                <div className="txn-table">
                  {list.map((txn) => (
                    <div className="txn-line" key={txn.id}>
                      <button className="txn-line-main" onClick={() => onEdit(txn)}>
                        <span className={`txn-icon ${txn.type === 'income' ? 'txn-in' : 'txn-out'}`}>
                          {txn.type === 'income' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                        </span>
                        <span className="txn-main">
                          <span className="txn-concept">{txn.concept}</span>
                          <span className="txn-meta">
                            {txn.category} · {methodLabel(txn.method)}
                            {txn.source === 'ocr' && (
                              <span className="ocr-tag">
                                <Camera size={11} /> escaneado
                              </span>
                            )}
                          </span>
                        </span>
                        <span className={`txn-amount ${txn.type === 'income' ? 'amount-in' : 'amount-out'}`}>
                          {txn.type === 'income' ? '+' : '−'}
                          {money(txn.amount, profile?.currency)}
                        </span>
                      </button>
                      <button
                        className="icon-btn danger-ghost"
                        aria-label="Eliminar"
                        onClick={() => setToDelete(txn)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="¿Eliminar movimiento?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setToDelete(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              <Trash2 size={15} /> Eliminar
            </Button>
          </>
        }
      >
        {toDelete && (
          <div className="delete-summary">
            <span className={`txn-icon ${toDelete.type === 'income' ? 'txn-in' : 'txn-out'}`}>
              {toDelete.type === 'income' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
            </span>
            <div>
              <strong>{toDelete.concept}</strong>
              <span>
                {relativeDay(toDelete.date)} · {money(toDelete.amount, profile?.currency)}
              </span>
            </div>
          </div>
        )}
        <p className="muted small">Esta acción no se puede deshacer. El efectivo esperado se recalculará.</p>
      </Modal>
    </div>
  )
}

function methodLabel(m: PayMethod): string {
  return m === 'cash' ? 'Efectivo' : m === 'card' ? 'Tarjeta' : 'Transferencia'
}
