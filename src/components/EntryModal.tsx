import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Save } from 'lucide-react'
import type { PayMethod, Txn, TxnType } from '../lib/types'
import { isoDate } from '../lib/utils'
import { useStore } from '../store'
import { Button, Field, Modal, MoneyInput, Segmented, Select, TextInput, useToast } from './ui'

export function EntryModal({
  open,
  onClose,
  initialType = 'income',
  editing = null,
}: {
  open: boolean
  onClose: () => void
  initialType?: TxnType
  editing?: Txn | null
}) {
  const { profile, addTxn, updateTxn } = useStore()
  const toast = useToast()
  const [type, setType] = useState<TxnType>(initialType)
  const [amount, setAmount] = useState(0)
  const [concept, setConcept] = useState('')
  const [category, setCategory] = useState('')
  const [method, setMethod] = useState<PayMethod>('cash')
  const [date, setDate] = useState(isoDate())
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !profile) return
    if (editing) {
      setType(editing.type)
      setAmount(editing.amount)
      setConcept(editing.concept)
      setCategory(editing.category)
      setMethod(editing.method)
      setDate(editing.date)
    } else {
      setType(initialType)
      setAmount(0)
      setConcept('')
      setCategory(initialType === 'income' ? profile.incomeCats[0] : profile.expenseCats[0])
      setMethod('cash')
      setDate(isoDate())
    }
    setError('')
  }, [open, editing, initialType, profile])

  const cats = profile ? (type === 'income' ? profile.incomeCats : profile.expenseCats) : []

  useEffect(() => {
    if (cats.length && !cats.includes(category)) setCategory(cats[0])
  }, [type, cats, category])

  if (!profile) return null

  const save = () => {
    if (amount <= 0) {
      setError('Escribe un monto mayor a cero.')
      return
    }
    if (!concept.trim()) {
      setError('Ponle un concepto para reconocerlo después.')
      return
    }
    if (editing) {
      updateTxn(editing.id, {
        type,
        amount: Math.round(amount * 100) / 100,
        concept: concept.trim(),
        category,
        method,
        date,
      })
      toast('Movimiento actualizado.')
    } else {
      addTxn({
        date,
        type,
        amount: Math.round(amount * 100) / 100,
        concept: concept.trim(),
        category,
        method,
      })
      toast('Movimiento registrado.')
    }
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar movimiento' : 'Registrar movimiento'}
      subtitle={editing ? 'Corrige cualquier dato y guarda.' : 'Rápido, sin complicaciones.'}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save}>
            <Save size={16} /> {editing ? 'Guardar cambios' : 'Registrar'}
          </Button>
        </>
      }
    >
      <div className="entry-type">
        <button
          type="button"
          className={`entry-type-btn ${type === 'income' ? 'active-in' : ''}`}
          onClick={() => setType('income')}
        >
          <ArrowDownLeft size={18} /> Ingreso
        </button>
        <button
          type="button"
          className={`entry-type-btn ${type === 'expense' ? 'active-out' : ''}`}
          onClick={() => setType('expense')}
        >
          <ArrowUpRight size={18} /> Gasto
        </button>
      </div>

      <div className="entry-amount">
        <span>Monto</span>
        <MoneyInput value={amount} onValue={setAmount} autoFocus />
      </div>

      <Field label="Concepto">
        <TextInput
          value={concept}
          onChange={(e) => setConcept(e.target.value)}
          placeholder={type === 'income' ? 'Ej. Venta del día' : 'Ej. Compra de insumos'}
          maxLength={80}
        />
      </Field>

      <div className="two-col">
        <Field label="Categoría">
          <Select
            value={category}
            onChange={setCategory}
            options={cats.map((c) => ({ value: c, label: c }))}
          />
        </Field>
        <Field label="Método">
          <Select
            value={method}
            onChange={(v) => setMethod(v as PayMethod)}
            options={[
              { value: 'cash', label: 'Efectivo' },
              { value: 'card', label: 'Tarjeta' },
              { value: 'transfer', label: 'Transferencia' },
            ]}
          />
        </Field>
      </div>

      <Field label="Fecha">
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>

      {error && <div className="form-error">{error}</div>}
    </Modal>
  )
}
