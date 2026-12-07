import { useState } from 'react'
import { ArrowRight, Lock, Scale, ScanLine, Sparkles, Store } from 'lucide-react'
import { BUSINESS_TYPES, presetById } from '../lib/presets'
import { buildProfile, useStore } from '../store'
import { Field, MoneyInput, Select, TextInput } from './ui'

const CURRENCIES = [
  { value: 'MXN', label: 'Peso mexicano (MXN)' },
  { value: 'USD', label: 'Dólar (USD)' },
  { value: 'COP', label: 'Peso colombiano (COP)' },
  { value: 'ARS', label: 'Peso argentino (ARS)' },
  { value: 'CLP', label: 'Peso chileno (CLP)' },
  { value: 'PEN', label: 'Sol peruano (PEN)' },
]

export function Onboarding() {
  const { setProfile, startDemo } = useStore()
  const [name, setName] = useState('')
  const [type, setType] = useState('abarrotes')
  const [openingFloat, setOpeningFloat] = useState(500)
  const [currency, setCurrency] = useState('MXN')
  const [error, setError] = useState('')

  const preset = presetById(type)

  const submit = () => {
    if (!name.trim()) {
      setError('Ponle nombre a tu negocio para empezar.')
      return
    }
    setError('')
    setProfile(buildProfile({ name, type, openingFloat, currency }))
  }

  return (
    <div className="onboarding">
      <aside className="onboarding-hero">
        <div className="brand brand-light">
          <span className="brand-mark">C</span>
          <span className="brand-name">Caja Clara</span>
        </div>

        <div className="hero-copy">
          <span className="eyebrow">Control exacto para negocios reales</span>
          <h1>
            Tu caja,
            <br />
            <em>clara.</em>
          </h1>
          <p>
            Escanea tus tickets, registra cada peso y cierra el día sabiendo exactamente cuánto debería haber
            en la caja. Sin libretas, sin adivinar.
          </p>

          <ul className="hero-points">
            <li>
              <span className="hero-point-icon">
                <ScanLine size={18} />
              </span>
              <div>
                <strong>Escanea y listo</strong>
                <span>Una foto al ticket y la IA lo clasifica por ti.</span>
              </div>
            </li>
            <li>
              <span className="hero-point-icon">
                <Scale size={18} />
              </span>
              <div>
                <strong>Cuadra al peso</strong>
                <span>Fondo + entradas − salidas contra lo que contaste.</span>
              </div>
            </li>
            <li>
              <span className="hero-point-icon">
                <Sparkles size={18} />
              </span>
              <div>
                <strong>Entiende tu día</strong>
                <span>Gráficas y un resumen hablado de cómo va el negocio.</span>
              </div>
            </li>
          </ul>
        </div>

        <div className="hero-foot">
          <span>Hecho para tiendas, fondas, barberías, talleres…</span>
          <span className="hero-badge">100% local · sin nube</span>
        </div>
      </aside>

      <main className="onboarding-panel">
        <div className="onboarding-card">
          <div className="onboarding-head">
            <span className="step-pill">Paso 1 de 1 · 1 minuto</span>
            <h2>Configura tu negocio</h2>
            <p>Todo se adapta a tu giro: categorías, conceptos y reportes.</p>
          </div>

          <Field label="Nombre del negocio">
            <TextInput
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Abarrotes Doña Mary"
              maxLength={60}
            />
          </Field>

          <div className="field">
            <span className="field-label">¿Qué tipo de negocio es?</span>
            <div className="type-grid">
              {BUSINESS_TYPES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`type-chip ${type === b.id ? 'type-active' : ''}`}
                  onClick={() => setType(b.id)}
                >
                  <span className="type-emoji">{b.emoji}</span>
                  <span>{b.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="two-col">
            <Field label="Fondo inicial en caja" hint="El efectivo con el que abres el día.">
              <MoneyInput value={openingFloat} onValue={setOpeningFloat} />
            </Field>
            <Field label="Moneda">
              <Select value={currency} onChange={setCurrency} options={CURRENCIES} />
            </Field>
          </div>

          <div className="cat-preview">
            <div>
              <span className="cat-title">Categorías sugeridas</span>
              <div className="chips">
                {preset.incomeCats.slice(0, 4).map((c) => (
                  <span key={c} className="chip chip-green">
                    {c}
                  </span>
                ))}
                {preset.expenseCats.slice(0, 3).map((c) => (
                  <span key={c} className="chip chip-amber">
                    {c}
                  </span>
                ))}
              </div>
            </div>
            <p className="cat-note">Puedes agregar o quitar categorías cuando quieras.</p>
          </div>

          {error && <div className="form-error">{error}</div>}

          <button className="btn btn-primary btn-lg btn-full" onClick={submit}>
            Empezar a usar Caja Clara <ArrowRight size={18} />
          </button>

          <button className="link-btn" onClick={startDemo}>
            <Store size={15} /> Explorar con un negocio de ejemplo
          </button>

          <div className="privacy-note">
            <Lock size={14} />
            <span>Tus datos se guardan solo en esta computadora.</span>
          </div>
        </div>
      </main>
    </div>
  )
}
