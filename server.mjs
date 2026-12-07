import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exec } from 'node:child_process'

const ROOT = fileURLToPath(new URL('.', import.meta.url))
const DIST = join(ROOT, 'dist')
const OLLAMA = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434'
const HOST = process.env.HOST || '127.0.0.1'
const START_PORT = Number(process.env.PORT || 4173)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
  '.traineddata': 'application/octet-stream',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Cache-Control': 'no-cache',
    'Access-Control-Allow-Origin': '*',
    ...headers,
  })
  res.end(body)
}

async function proxyOllama(req, res) {
  const targetPath = req.url.replace(/^\/ollama/, '') || '/'
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const body = Buffer.concat(chunks)

  try {
    const upstream = await fetch(OLLAMA + targetPath, {
      method: req.method,
      headers: {
        'Content-Type': req.headers['content-type'] || 'application/json',
        ...(process.env.OLLAMA_API_KEY ? { Authorization: `Bearer ${process.env.OLLAMA_API_KEY}` } : {}),
      },
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
      signal: AbortSignal.timeout(Number(process.env.OLLAMA_TIMEOUT || 240_000)),
    })
    const buffer = Buffer.from(await upstream.arrayBuffer())
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    })
    res.end(buffer)
  } catch (err) {
    send(
      res,
      502,
      JSON.stringify({
        error: 'No se pudo conectar con Ollama',
        detail: err instanceof Error ? err.message : String(err),
        hint: 'Abre la app de Ollama o ejecuta: ollama serve',
      }),
      { 'Content-Type': 'application/json; charset=utf-8' },
    )
  }
}

async function serveStatic(req, res) {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0])
  if (urlPath === '/' || urlPath === '') urlPath = '/index.html'

  const safePath = normalize(urlPath).replace(/^(\.\.[/\\])+/, '')
  let filePath = resolve(join(DIST, safePath))
  if (!filePath.startsWith(resolve(DIST))) {
    send(res, 403, 'Forbidden')
    return
  }

  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    // SPA fallback for client-side routes.
    if (!extname(urlPath)) {
      filePath = join(DIST, 'index.html')
    } else {
      send(res, 404, 'Not found')
      return
    }
  }

  try {
    const stat = statSync(filePath)
    const ext = extname(filePath).toLowerCase()
    // Un-hashed assets (HTML and the OCR language/core files) must revalidate
    // so updated builds never serve a stale worker or traineddata.
    const revalidate = ext === '.html' || urlPath.startsWith('/tesseract')
    const etag = `"${stat.size}-${Math.floor(stat.mtimeMs)}"`
    const lastModified = stat.mtime.toUTCString()
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': revalidate ? 'no-cache' : 'public, max-age=3600',
      ETag: etag,
      'Last-Modified': lastModified,
    }
    const inm = req.headers['if-none-match']
    const ims = req.headers['if-modified-since']
    if (inm ? inm === etag : ims && new Date(ims).getTime() >= Math.floor(stat.mtimeMs / 1000) * 1000) {
      res.writeHead(304, headers)
      res.end()
      return
    }
    const data = await readFile(filePath)
    send(res, 200, data, headers)
  } catch {
    send(res, 500, 'No se pudo leer el archivo')
  }
}

const server = http.createServer((req, res) => {
  const url = req.url || '/'
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    })
    res.end()
    return
  }
  if (url === '/health') {
    send(res, 200, JSON.stringify({ app: 'caja-clara', version: '1.0.0' }), {
      'Content-Type': 'application/json; charset=utf-8',
    })
    return
  }
  if (url.startsWith('/ollama')) {
    proxyOllama(req, res)
    return
  }
  serveStatic(req, res)
})

server.requestTimeout = 0
server.headersTimeout = 0
server.timeout = 0

function openBrowser(url) {
  if (process.env.CAJA_OPEN === '1' && process.platform === 'win32') {
    exec(`start "" "${url}"`)
  }
}

function listen(port) {
  server.once('error', async (err) => {
    if (err.code !== 'EADDRINUSE') {
      console.error('No se pudo iniciar Caja Clara:', err.message)
      process.exit(1)
    }
    // Never change ports: localStorage is tied to the origin, so switching
    // ports would make the user's saved data appear to disappear.
    const url = `http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${port}`
    try {
      const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) })
      const info = res.ok ? await res.json().catch(() => null) : null
      if (info?.app === 'caja-clara') {
        console.log('')
        console.log(`  Caja Clara ya está corriendo en: ${url}`)
        console.log('  Abriendo esa ventana…')
        console.log('')
        openBrowser(url)
        process.exit(0)
      }
    } catch {
      // Fall through to the clear error below.
    }
    console.error('')
    console.error(`  El puerto ${port} está ocupado por otro programa.`)
    console.error('  Cierra ese programa y vuelve a ejecutar iniciar.bat.')
    console.error('  Si necesitas otro puerto, define la variable PORT (los datos guardados quedan ligados al puerto).')
    console.error('')
    process.exit(1)
  })
  server.listen(port, HOST, () => {
    const url = `http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${port}`
    console.log('')
    console.log('  Caja Clara está lista')
    console.log(`  Abre: ${url}`)
    console.log(`  Ollama: ${OLLAMA}`)
    console.log('')
    console.log('  Deja esta ventana abierta. Ctrl+C para detener.')
    console.log('')
    openBrowser(url)
  })
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('No existe la carpeta dist/. Ejecuta primero: npm install && npm run build')
  process.exit(1)
}

listen(START_PORT)
