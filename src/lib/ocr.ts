import { createWorker } from 'tesseract.js'

export interface OcrProgress {
  progress: number
  status: string
}

/** Scales, grays and boosts contrast so phone photos read better. */
export async function preprocessImage(file: File, maxSide = 1800): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return URL.createObjectURL(file)
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close?.()

  const img = ctx.getImageData(0, 0, w, h)
  const data = img.data
  const contrast = 1.35
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    const boosted = Math.min(255, Math.max(0, (gray - 128) * contrast + 128))
    data[i] = boosted
    data[i + 1] = boosted
    data[i + 2] = boosted
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL('image/jpeg', 0.92)
}

const STATUS_LABEL: Record<string, string> = {
  'loading tesseract core': 'Cargando lector…',
  'initializing tesseract': 'Iniciando lector…',
  'loading language traineddata': 'Cargando idioma…',
  'initializing api': 'Preparando…',
  'recognizing text': 'Leyendo el ticket…',
}

export async function ocrImage(
  image: File | string,
  onProgress: (p: OcrProgress) => void,
): Promise<string> {
  const worker = await createWorker('spa+eng', 1, {
    workerPath: '/tesseract/worker.min.js',
    corePath: '/tesseract/core',
    langPath: '/tesseract/lang',
    logger: (m: { status: string; progress: number }) => {
      onProgress({
        progress: typeof m.progress === 'number' ? m.progress : 0,
        status: STATUS_LABEL[m.status] ?? 'Procesando…',
      })
    },
  })
  try {
    const { data } = await worker.recognize(image)
    return data.text ?? ''
  } finally {
    await worker.terminate().catch(() => undefined)
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
