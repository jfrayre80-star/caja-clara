import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  BrainCircuit,
  Check,
  Database,
  Download,
  Info,
  Loader2,
  Mic,
  RefreshCw,
  RotateCcw,
  Save,
  Store,
  Trash2,
  Upload,
  Volume2,
  Wifi,
  WifiOff,
  Sparkles,
  Eye,
  Plus,
} from 'lucide-react'
import type { OllamaStatus } from '../lib/ollama'
import { getOllamaStatus, isVisionModel, pickDefaultModel, pingModel } from '../lib/ollama'
import type { SummaryLanguage } from '../lib/types'
import { BUSINESS_TYPES, presetById } from '../lib/presets'
import { diagnoseVoice, getVoices, speak, stopSpeaking } from '../lib/tts'
import { downloadJson } from '../lib/utils'
import { useStore } from '../store'
import { Badge, Button, Card, Field, Modal, MoneyInput, Select, TextInput, useToast } from './ui'

const CURRENCIES = [
  { value: 'MXN', label: 'MXN · Peso mexicano' },
  { value: 'USD', label: 'USD · Dólar' },
  { value: 'COP', label: 'COP · Peso colombiano' },
  { value: 'ARS', label: 'ARS · Peso argentino' },
  { value: 'CLP', label: 'CLP · Peso chileno' },
  { value: 'PEN', label: 'PEN · Sol peruano' },
]

const SUMMARY_LANGUAGES = [
  { value: 'es', label: 'Español' },
  { value: 'en', label: 'English · Inglés' },
  { value: 'pt', label: 'Português · Portugués' },
]

const VOICE_SAMPLE: Record<SummaryLanguage, string> = {
  es: 'Caja Clara. Tu caja está lista para cuadrar.',
  en: 'Caja Clara. Your cash register is ready to balance.',
  pt: 'Caja Clara. Seu caixa está pronto para fechar.',
}

export function SettingsPage() {
  const { data, profile, settings, updateProfile, updateSettings, addCategory, removeCategory, replaceAll, resetAll, loadDemoData } =
    useStore()
  const toast = useToast()
  const [name, setName] = useState(profile?.name ?? '')
  const [type, setType] = useState(profile?.type ?? 'otro')
  const [openingFloat, setOpeningFloat] = useState(profile?.openingFloat ?? 0)
  const [currency, setCurrency] = useState(profile?.currency ?? 'MXN')
  const [status, setStatus] = useState<OllamaStatus | null>(null)
  const [checking, setChecking] = useState(false)
  const [testing, setTesting] = useState(false)
  const [newIncome, setNewIncome] = useState('')
  const [newExpense, setNewExpense] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmDemo, setConfirmDemo] = useState(false)
  const [voiceInfo, setVoiceInfo] = useState<{ name: string; lang: string } | null>(null)
  const [hasMatchingVoice, setHasMatchingVoice] = useState<boolean | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!profile) return
    setName(profile.name)
    setType(profile.type)
    setOpeningFloat(profile.openingFloat)
    setCurrency(profile.currency)
  }, [profile])

  useEffect(() => {
    refreshModels()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const refresh = () => {
      const d = diagnoseVoice(settings.summaryLanguage)
      setVoiceInfo(d.voice ? { name: d.voice.name, lang: d.voice.lang } : null)
      setHasMatchingVoice(d.hasMatchingLang)
    }
    refresh()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh)
      window.speechSynthesis.getVoices()
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', refresh)
      }
    }
  }, [settings.summaryLanguage])

  async function refreshModels() {
    setChecking(true)
    const s = await getOllamaStatus()
    setStatus(s)
    setChecking(false)
    if (s.ok && s.models.length) {
      if (!settings.model || !s.models.includes(settings.model)) {
        updateSettings({ model: pickDefaultModel(s.models) })
      }
    }
  }

  const saveProfile = () => {
    updateProfile({ name: name.trim() || 'Mi negocio', type, openingFloat, currency })
    toast('Perfil del negocio actualizado.')
  }

  const applyPresetCats = () => {
    const p = presetById(type)
    updateProfile({ incomeCats: p.incomeCats, expenseCats: p.expenseCats })
    toast(`Categorías de ${p.label} aplicadas.`)
  }

  const testModel = async () => {
    if (!settings.model) {
      toast('Primero elige un modelo.', 'info')
      return
    }
    setTesting(true)
    try {
      const res = await pingModel(settings.model)
      toast(`El modelo respondió: ${res.slice(0, 40)}`)
    } catch (e) {
      toast(`No respondió: ${e instanceof Error ? e.message : 'error'}`, 'info')
    } finally {
      setTesting(false)
    }
  }

  const importFile = async (file: File) => {
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      if (!parsed || typeof parsed !== 'object') throw new Error('Archivo inválido')
      replaceAll(parsed)
      toast('Respaldo importado correctamente.')
    } catch (e) {
      toast(`No se pudo importar: ${e instanceof Error ? e.message : 'archivo inválido'}`, 'info')
    }
  }

  if (!profile) return null

  const connected = Boolean(status?.ok)
  const models = status?.models ?? []
  const modelOptions = [
    ...(settings.model && !models.includes(settings.model)
      ? [{ value: settings.model, label: `${settings.model} (guardado)` }]
      : []),
    ...models.map((m) => ({
      value: m,
      label: `${m}${isVisionModel(m) ? ' · visión' : ''}`,
    })),
  ]
  if (!modelOptions.length) modelOptions.push({ value: '', label: 'Sin modelos detectados' })

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Ajustes</h1>
          <p className="page-sub">Tu negocio, tu IA local y tus datos. Todo bajo tu control.</p>
        </div>
      </header>

      <div className="settings-grid">
        <Card className="settings-card">
          <div className="settings-head">
            <span className="settings-icon green">
              <Store size={18} />
            </span>
            <div>
              <h3>Negocio</h3>
              <p className="card-sub">Así se adaptan las categorías y los reportes.</p>
            </div>
          </div>
          <Field label="Nombre">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          </Field>
          <Field label="Giro">
            <Select
              value={type}
              onChange={setType}
              options={BUSINESS_TYPES.map((b) => ({ value: b.id, label: `${b.emoji} ${b.label}` }))}
            />
          </Field>
          <div className="two-col">
            <Field label="Fondo inicial" hint="Efectivo base para el corte.">
              <MoneyInput value={openingFloat} onValue={setOpeningFloat} />
            </Field>
            <Field label="Moneda">
              <Select value={currency} onChange={setCurrency} options={CURRENCIES} />
            </Field>
          </div>
          <div className="settings-actions">
            <Button variant="soft" size="sm" onClick={applyPresetCats}>
              <Sparkles size={14} /> Categorías del giro
            </Button>
            <Button size="sm" onClick={saveProfile}>
              <Save size={15} /> Guardar
            </Button>
          </div>
        </Card>

        <Card className="settings-card">
          <div className="settings-head">
            <span className="settings-icon lime">
              <BrainCircuit size={18} />
            </span>
            <div>
              <h3>IA local (Ollama)</h3>
              <p className="card-sub">Lee tickets contigo sin mandar datos a internet.</p>
            </div>
            <span className={`conn-dot ${connected ? 'conn-on' : 'conn-off'}`} title={connected ? 'Conectado' : 'Sin conexión'}>
              {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
            </span>
          </div>

          <div className={`ollama-status ${connected ? 'ok' : 'off'}`}>
            {checking ? (
              <>
                <Loader2 size={16} className="spin" /> Buscando Ollama en esta computadora…
              </>
            ) : connected ? (
              <>
                <Check size={16} />
                <span>
                  Conectado{status?.version ? ` · v${status.version}` : ''} · {models.length} modelo
                  {models.length === 1 ? '' : 's'} disponible{models.length === 1 ? '' : 's'}
                </span>
              </>
            ) : (
              <>
                <WifiOff size={16} />
                <span>No encontramos Ollama. Ábrelo o revisa Ajustes → “Cómo conectar”.</span>
              </>
            )}
          </div>

          <Field
            label="Modelo para leer y analizar"
            hint={
              settings.model && isVisionModel(settings.model)
                ? 'Este modelo puede leer letra a mano desde la foto.'
                : 'Cualquier modelo que ya tengas sirve. Uno de 3B o más da mejores resultados.'
            }
          >
            <div className="model-row">
              <Select
                value={settings.model}
                onChange={(v) => updateSettings({ model: v })}
                options={modelOptions}
              />
              <button className="icon-btn soft" onClick={refreshModels} aria-label="Actualizar modelos" title="Actualizar modelos">
                <RefreshCw size={16} className={checking ? 'spin' : ''} />
              </button>
            </div>
          </Field>

          <div className="toggle-list">
            <Toggle
              checked={settings.aiEnabled}
              onChange={(v) => updateSettings({ aiEnabled: v })}
              title="Usar IA para clasificar"
              text="Si la apagas, la app sigue funcionando con lectura local."
            />
            <Toggle
              checked={settings.useVision}
              onChange={(v) => updateSettings({ useVision: v })}
              title="Leer letra a mano con visión"
              text="Usa el modelo de visión para libretas y notas escritas a mano."
              icon={<Eye size={15} />}
            />
          </div>

          <div className="settings-actions">
            <Button variant="soft" size="sm" onClick={testModel} disabled={testing || !settings.model}>
              {testing ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
              {testing ? 'Probando…' : 'Probar modelo'}
            </Button>
          </div>

          {!connected && (
            <details className="help-box">
              <summary>
                <Info size={14} /> Cómo conectar Ollama
              </summary>
              <ol>
                <li>Más fácil: cierra esta ventana y ejecuta <code>instalar-todo.bat</code>; instala Ollama y descarga un modelo por ti.</li>
                <li>O instala Ollama desde ollama.com (si aún no lo tienes).</li>
                <li>Abre la app de Ollama o corre <code>ollama serve</code>.</li>
                <li>Descarga un modelo, por ejemplo: <code>ollama pull llama3.2</code>.</li>
                <li>Vuelve aquí y presiona el botón de actualizar.</li>
              </ol>
              <p>La app detecta sola la versión y los modelos que ya estén instalados.</p>
            </details>
          )}
        </Card>

        <Card className="settings-card">
          <div className="settings-head">
            <span className="settings-icon amber">
              <Database size={18} />
            </span>
            <div>
              <h3>Categorías</h3>
              <p className="card-sub">Hazlas tuyas. Aplican al escanear y en los reportes.</p>
            </div>
          </div>

          <CategoryEditor
            title="Ingresos"
            tone="green"
            items={profile.incomeCats}
            value={newIncome}
            onChange={setNewIncome}
            onAdd={() => {
              addCategory('income', newIncome)
              setNewIncome('')
            }}
            onRemove={(c) => removeCategory('income', c)}
          />
          <CategoryEditor
            title="Gastos"
            tone="amber"
            items={profile.expenseCats}
            value={newExpense}
            onChange={setNewExpense}
            onAdd={() => {
              addCategory('expense', newExpense)
              setNewExpense('')
            }}
            onRemove={(c) => removeCategory('expense', c)}
          />
        </Card>

        <Card className="settings-card">
          <div className="settings-head">
            <span className="settings-icon blue">
              <Volume2 size={18} />
            </span>
            <div>
              <h3>Voz</h3>
              <p className="card-sub">Escucha el resumen del día y el resultado del corte.</p>
            </div>
          </div>
          <Toggle
            checked={settings.voiceEnabled}
            onChange={(v) => updateSettings({ voiceEnabled: v })}
            title="Resumen hablado"
            text="Usa una voz del idioma elegido de tu sistema. No requiere internet."
            icon={<Mic size={15} />}
          />
          <Field
            label="Idioma del resumen y la voz"
            hint="El texto del resumen, el análisis con IA y la voz usan este idioma. La app sigue en español."
          >
            <Select
              value={settings.summaryLanguage}
              onChange={(v) => updateSettings({ summaryLanguage: v as SummaryLanguage })}
              options={SUMMARY_LANGUAGES}
            />
          </Field>
          <div className={`ollama-status ${hasMatchingVoice ? 'ok' : 'off'}`} style={{ marginTop: 8 }}>
            {hasMatchingVoice === null ? (
              <span>Detectando voces del sistema…</span>
            ) : hasMatchingVoice ? (
              <span>
                Voz detectada: <strong>{voiceInfo?.name ?? 'voz del sistema'}</strong>
                {voiceInfo?.lang ? ` (${voiceInfo.lang})` : ''}
              </span>
            ) : (
              <span>
                No se encontró una voz en {settings.summaryLanguage === 'es' ? 'español' : settings.summaryLanguage === 'en' ? 'inglés' : 'portugués'} en este equipo.
                Windows puede leer con una voz en inglés. Instala una voz en español en Windows: Configuración → Hora e idioma → Voz / Accesibilidad → Narrador → Agregar voces.
              </span>
            )}
          </div>
          <div className="settings-actions">
            <Button
              variant="soft"
              size="sm"
              onClick={() => {
                stopSpeaking()
                const d = diagnoseVoice(settings.summaryLanguage)
                setVoiceInfo(d.voice ? { name: d.voice.name, lang: d.voice.lang } : null)
                setHasMatchingVoice(d.hasMatchingLang)
                const ok = speak(VOICE_SAMPLE[settings.summaryLanguage], {
                  language: settings.summaryLanguage,
                })
                if (!ok) toast('Este navegador no tiene voces disponibles.', 'info')
                else if (!d.hasMatchingLang && settings.summaryLanguage === 'es') {
                  toast('No hay voz en español instalada en Windows; puede sonar en inglés.', 'info')
                }
              }}
            >
              <Volume2 size={14} /> Probar voz
            </Button>
            <Button variant="ghost" size="sm" onClick={() => stopSpeaking()}>
              Detener
            </Button>
            <Button
              variant="soft"
              size="sm"
              onClick={() => {
                // Opens Windows speech settings so the user can install/add a voice.
                window.open('ms-settings:speech', '_blank')
              }}
            >
              Instalar voz de Windows
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                window.open('ms-settings:regionlanguage', '_blank')
              }}
            >
              Agregar idioma de Windows
            </Button>
          </div>
        </Card>

        <Card className="settings-card">
          <div className="settings-head">
            <span className="settings-icon red">
              <Database size={18} />
            </span>
            <div>
              <h3>Datos y respaldo</h3>
              <p className="card-sub">Todo vive en esta computadora. Exporta cuando quieras.</p>
            </div>
          </div>
          <div className="data-actions">
            <Button variant="soft" size="sm" onClick={() => downloadJson('caja-clara-respaldo.json', data)}>
              <Download size={14} /> Exportar respaldo
            </Button>
            <Button variant="soft" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Importar
            </Button>
            <Button variant="soft" size="sm" onClick={() => setConfirmDemo(true)}>
              <Sparkles size={14} /> Datos de ejemplo
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={14} /> Borrar todo
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) importFile(f)
              e.target.value = ''
            }}
          />
          <p className="muted small">
            {data.txns.length} movimientos · {data.closes.length} cortes · respaldo local
          </p>
        </Card>

        <Card className="settings-card about-card">
          <div className="settings-head">
            <span className="settings-icon forest">
              <Info size={18} />
            </span>
            <div>
              <h3>Acerca de Caja Clara</h3>
              <p className="card-sub">Versión 1.0 · proyecto escolar, hecho para usarse.</p>
            </div>
          </div>
          <p className="about-text">
            Caja Clara combina <strong>OCR</strong> para leer tickets, <strong>IA local (Ollama)</strong> para
            clasificarlos, <strong>Mermaid</strong> para explicar el dinero con diagramas y <strong>voz</strong>{' '}
            para escuchar el resumen. Sin nube, sin claves y sin depender de un modelo específico.
          </p>
          <div className="tech-chips">
            <span className="chip">OCR local</span>
            <span className="chip">Ollama</span>
            <span className="chip">Mermaid</span>
            <span className="chip">TTS</span>
          </div>
        </Card>
      </div>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="¿Borrar todos los datos?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetAll()
                setConfirmReset(false)
                toast('Datos borrados. Vuelve a configurar tu negocio.')
              }}
            >
              <Trash2 size={15} /> Sí, borrar todo
            </Button>
          </>
        }
      >
        <p>
          Se eliminarán el negocio, los movimientos y los cortes de esta computadora. Exporta un respaldo antes
          si quieres conservarlos.
        </p>
      </Modal>

      <Modal
        open={confirmDemo}
        onClose={() => setConfirmDemo(false)}
        title="Cargar datos de ejemplo"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDemo(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                loadDemoData()
                setConfirmDemo(false)
                toast('Datos de ejemplo cargados.')
              }}
            >
              <Sparkles size={15} /> Cargar ejemplo
            </Button>
          </>
        }
      >
        <p>
          Se reemplazarán tus movimientos y cortes actuales por 12 días de ejemplo, manteniendo el perfil de tu
          negocio. Útil para mostrar la app sin capturar datos.
        </p>
      </Modal>
    </div>
  )
}

function Toggle({
  checked,
  onChange,
  title,
  text,
  icon,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  title: string
  text: string
  icon?: ReactNode
}) {
  return (
    <label className="toggle-row">
      <div className="toggle-copy">
        <strong>
          {icon} {title}
        </strong>
        <span>{text}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`switch ${checked ? 'switch-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </label>
  )
}

function CategoryEditor({
  title,
  tone,
  items,
  value,
  onChange,
  onAdd,
  onRemove,
}: {
  title: string
  tone: 'green' | 'amber'
  items: string[]
  value: string
  onChange: (v: string) => void
  onAdd: () => void
  onRemove: (c: string) => void
}) {
  return (
    <div className="cat-editor">
      <span className="cat-editor-title">{title}</span>
      <div className="chips editable">
        {items.map((c) => (
          <span key={c} className={`chip chip-${tone}`}>
            {c}
            {items.length > 1 && (
              <button type="button" onClick={() => onRemove(c)} aria-label={`Quitar ${c}`}>
                ×
              </button>
            )}
          </span>
        ))}
      </div>
      <div className="cat-add">
        <TextInput
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), onAdd())}
          placeholder={`Agregar categoría de ${title.toLowerCase()}…`}
          maxLength={40}
        />
        <Button size="sm" variant="soft" onClick={onAdd} disabled={!value.trim()}>
          <Plus size={14} />
        </Button>
      </div>
    </div>
  )
}
