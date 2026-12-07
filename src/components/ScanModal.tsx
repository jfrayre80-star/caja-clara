import { useMemo, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  ScanLine,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react'
import type { ParsedTxn, PayMethod, TxnType } from '../lib/types'
import { SAMPLE_TEXTS } from '../lib/calc'
import { isVisionModel, parseReceipt, visionRead } from '../lib/ollama'
import { fileToDataUrl, ocrImage, preprocessImage } from '../lib/ocr'
import { isoDate, money } from '../lib/utils'
import { useStore } from '../store'
import {
  Badge,
  Button,
  Field,
  Modal,
  MoneyInput,
  Segmented,
  Select,
  TextInput,
  useToast,
} from './ui'

type Stage = 'upload' | 'reading' | 'review'

export function ScanModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile, settings, addTxns } = useStore()
  const toast = useToast()
  const [stage, setStage] = useState<Stage>('upload')
  const [image, setImage] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [items, setItems] = useState<ParsedTxn[]>([])
  const [progress, setProgress] = useState({ pct: 0, label: '' })
  const [warning, setWarning] = useState('')
  const [date, setDate] = useState(isoDate())
  const [usedAI, setUsedAI] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)

  const reset = () => {
    setStage('upload')
    setImage(null)
    setText('')
    setItems([])
    setWarning('')
    setProgress({ pct: 0, label: '' })
    setDate(isoDate())
    setUsedAI(false)
  }

  const close = () => {
    if (stage === 'reading') return
    reset()
    onClose()
  }

  const runParse = async (rawText: string) => {
    if (!profile) return
    const res = await parseReceipt(rawText, profile, settings.model, settings.aiEnabled)
    setItems(res.txns)
    setUsedAI(res.usedAI)
    if (res.warning) setWarning(res.warning)
  }

  const handleFile = async (file: File) => {
    if (!profile) return
    setStage('reading')
    setWarning('')
    setProgress({ pct: 0.03, label: 'Preparando imagen…' })
    try {
      const dataUrl = await preprocessImage(file)
      setImage(dataUrl)
      let raw = ''

      if (settings.aiEnabled && settings.useVision && settings.model && isVisionModel(settings.model)) {
        try {
          setProgress({ pct: 0.3, label: 'Leyendo con visión…' })
          raw = await visionRead(dataUrl, settings.model)
          setProgress({ pct: 0.7, label: 'Textos listos…' })
        } catch {
          raw = ''
        }
      }

      if (!raw.trim()) {
        raw = await ocrImage(dataUrl, ({ progress: p, status }) => {
          setProgress({ pct: Math.max(0.08, p * 0.75), label: status })
        })
      }

      setText(raw)
      setProgress({ pct: 0.82, label: 'Clasificando movimientos…' })
      await runParse(raw)
      setProgress({ pct: 1, label: 'Listo' })
      setStage('review')
    } catch (e) {
      setWarning(`No pudimos leer la imagen: ${e instanceof Error ? e.message : 'error'}`)
      setStage('review')
    }
  }

  const useSample = async (kind: keyof typeof SAMPLE_TEXTS) => {
    const raw = SAMPLE_TEXTS[kind]
    setStage('reading')
    setImage(null)
    setText(raw)
    setProgress({ pct: 0.5, label: 'Usando texto de ejemplo…' })
    await runParse(raw)
    setProgress({ pct: 1, label: 'Listo' })
    setStage('review')
  }

  const updateItem = (index: number, patch: Partial<ParsedTxn>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)))
  }

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index))
  }

  const addItem = () => {
    if (!profile) return
    setItems((prev) => [
      ...prev,
      {
        type: 'expense',
        amount: 0,
        concept: '',
        category: profile.expenseCats[0] ?? 'Otros gastos',
        method: 'cash',
      },
    ])
  }

  const total = useMemo(
    () => items.reduce((sum, i) => sum + (i.type === 'income' ? i.amount : -i.amount), 0),
    [items],
  )
  const invalid = items.length === 0 || items.some((i) => i.amount <= 0 || !i.concept.trim())

  const save = () => {
    if (!profile || invalid) return
    addTxns(
      items.map((i) => ({
        date,
        type: i.type,
        amount: Math.round(i.amount * 100) / 100,
        concept: i.concept.trim(),
        category: i.category,
        method: i.method,
        source: 'ocr' as const,
      })),
    )
    toast(`${items.length} movimiento${items.length === 1 ? '' : 's'} guardado${items.length === 1 ? '' : 's'}.`)
    reset()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={
        <span className="modal-title-row">
          <ScanLine size={20} /> Escanear ticket
        </span>
      }
      subtitle="Una foto. La app lo lee, lo clasifica y tú solo confirmas."
      size="xl"
      footer={
        stage === 'review' ? (
          <>
            <Button variant="ghost" onClick={() => (items.length ? setStage('upload') : close())}>
              {items.length ? 'Elegir otra foto' : 'Cancelar'}
            </Button>
            <div className="footer-right">
              <span className="footer-total">
                Neto: <strong>{money(total, profile?.currency)}</strong>
              </span>
              <Button onClick={save} disabled={invalid}>
                <CheckCircle2 size={16} /> Guardar {items.length || ''}{' '}
                {items.length === 1 ? 'movimiento' : 'movimientos'}
              </Button>
            </div>
          </>
        ) : undefined
      }
    >
      {stage === 'upload' && (
        <div className="scan-upload">
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const file = e.dataTransfer.files?.[0]
              if (file) handleFile(file)
            }}
            onClick={() => fileRef.current?.click()}
          >
            <div className="drop-art">
              <div className="receipt-art">
                <span />
                <span />
                <span className="short" />
                <span className="total" />
              </div>
              <span className="drop-camera">
                <Camera size={18} />
              </span>
            </div>
            <h3>Arrastra una foto o haz clic para elegir</h3>
            <p>Notas de venta, tickets de compra o libretas. JPG, PNG o HEIC.</p>
            <div className="drop-actions" onClick={(e) => e.stopPropagation()}>
              <Button size="sm" onClick={() => cameraRef.current?.click()}>
                <Camera size={15} /> Tomar foto
              </Button>
              <Button size="sm" variant="soft" onClick={() => fileRef.current?.click()}>
                <Upload size={15} /> Subir archivo
              </Button>
            </div>
          </div>

          <div className="sample-row">
            <span className="sample-label">
              <Wand2 size={14} /> ¿Sin foto a la mano? Prueba con un ejemplo:
            </span>
            <div className="sample-btns">
              <button className="sample-btn" onClick={() => useSample('sale')}>
                <FileText size={14} /> Nota de venta
              </button>
              <button className="sample-btn" onClick={() => useSample('expense')}>
                <FileText size={14} /> Ticket de compra
              </button>
              <button className="sample-btn" onClick={() => useSample('handwritten')}>
                <FileText size={14} /> Libreta a mano
              </button>
            </div>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleFile(f)
              e.target.value = ''
            }}
          />
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleFile(f)
              e.target.value = ''
            }}
          />
        </div>
      )}

      {stage === 'reading' && (
        <div className="scan-reading">
          <div className="reading-art">
            {image ? (
              <img src={image} alt="Ticket" />
            ) : (
              <div className="reading-placeholder">
                <FileText size={34} />
              </div>
            )}
            <span className="scan-line" />
          </div>
          <div className="reading-copy">
            <span className="reading-icon">
              <Loader2 size={20} className="spin" />
            </span>
            <h3>Leyendo tu ticket…</h3>
            <p>{progress.label || 'Preparando…'}</p>
            <div className="progress">
              <span style={{ width: `${Math.round(progress.pct * 100)}%` }} />
            </div>
            <span className="progress-pct">{Math.round(progress.pct * 100)}%</span>
            <p className="reading-hint">
              La primera vez tarda unos segundos porque carga el lector en tu computadora.
            </p>
          </div>
        </div>
      )}

      {stage === 'review' && (
        <div className="scan-review">
          <div className="review-head">
            <div className="review-image">
              {image ? <img src={image} alt="Ticket escaneado" /> : <ImageIcon size={22} />}
            </div>
            <div className="review-meta">
              <div className="review-badges">
                <Badge tone={usedAI ? 'green' : 'neutral'}>
                  {usedAI ? (
                    <>
                      <Sparkles size={12} /> Clasificado con IA
                    </>
                  ) : (
                    'Lectura local'
                  )}
                </Badge>
                <Badge tone="neutral">{text.length} caracteres leídos</Badge>
              </div>
              <Field label="Fecha de los movimientos">
                <input
                  className="input date-input"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
            </div>
          </div>

          {warning && <div className="form-warning">{warning}</div>}

          <details className="ocr-text">
            <summary>Ver texto detectado (puedes corregirlo y volver a analizar)</summary>
            <textarea
              className="input textarea mono"
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <Button
              size="sm"
              variant="soft"
              onClick={async () => {
                setWarning('')
                await runParse(text)
              }}
            >
              <Wand2 size={14} /> Volver a analizar
            </Button>
          </details>

          <div className="review-list">
            <div className="review-list-head">
              <span>Movimientos detectados</span>
              <Badge tone="neutral">{items.length}</Badge>
            </div>

            {items.length === 0 && (
              <div className="form-warning">
                No se detectaron movimientos. Corrige el texto arriba o agrega uno manualmente.
              </div>
            )}

            {items.map((item, i) => {
              const cats = item.type === 'income' ? profile!.incomeCats : profile!.expenseCats
              return (
                <div className="review-item" key={i}>
                  <div className="review-item-top">
                    <Segmented<TxnType>
                      value={item.type}
                      onChange={(type) => {
                        const list = type === 'income' ? profile!.incomeCats : profile!.expenseCats
                        updateItem(i, { type, category: list[0] ?? item.category })
                      }}
                      options={[
                        { value: 'income', label: 'Ingreso' },
                        { value: 'expense', label: 'Gasto' },
                      ]}
                    />
                    <MoneyInput value={item.amount} onValue={(amount) => updateItem(i, { amount })} />
                    <button
                      className="icon-btn danger-ghost"
                      onClick={() => removeItem(i)}
                      aria-label="Quitar movimiento"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="review-item-grid">
                    <Field label="Concepto">
                      <TextInput
                        value={item.concept}
                        onChange={(e) => updateItem(i, { concept: e.target.value })}
                        placeholder="Ej. Venta del día"
                      />
                    </Field>
                    <Field label="Categoría">
                      <Select
                        value={item.category}
                        onChange={(category) => updateItem(i, { category })}
                        options={cats.map((c) => ({ value: c, label: c }))}
                      />
                    </Field>
                    <Field label="Método de pago">
                      <Select
                        value={item.method}
                        onChange={(method) => updateItem(i, { method: method as PayMethod })}
                        options={[
                          { value: 'cash', label: 'Efectivo' },
                          { value: 'card', label: 'Tarjeta' },
                          { value: 'transfer', label: 'Transferencia' },
                        ]}
                      />
                    </Field>
                  </div>
                </div>
              )
            })}

            <button className="add-row" onClick={addItem}>
              <Plus size={15} /> Agregar otro movimiento
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
