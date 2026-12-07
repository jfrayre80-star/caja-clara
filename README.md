# Caja Clara

**Control exacto para cualquier negocio.**

Caja Clara es una aplicación local para pequeños negocios (tienda, fonda, cafetería, barbería, ferretería, papelería, servicios, etc.) que resuelve un problema concreto: **saber cuánto dinero debería haber en la caja y compararlo con lo que realmente hay**, al peso y sin libretas.

Funciona en la propia computadora, guarda todo localmente y usa las 4 herramientas de la práctica:

| Herramienta | Dónde se usa |
|---|---|
| **OCR** | Lee tickets, notas de venta y libretas desde una foto (Tesseract.js, local). |
| **LLM local** | Clasifica movimientos y redacta el resumen del negocio (Ollama, sin nube ni API keys). |
| **TTS** | Lee en voz alta el resumen y el resultado del corte de caja (voces del sistema). |
| **Mermaid** | Dibuja el flujo del dinero y la gráfica de gastos por categoría. |

## Qué hace

- **Onboarding por giro**: eliges tipo de negocio, fondo inicial y moneda. Las categorías se adaptan.
- **Registro de movimientos**: ingreso/gasto, concepto, categoría, método (efectivo, tarjeta, transferencia).
- **Escaneo inteligente**: tomas/subes una foto; la app la lee, separa movimientos y te deja revisar antes de guardar.
- **Corte de caja exacto**: cuenta billetes/monedas o escribe el total; calcula esperado y muestra faltante/sobrante al peso.
- **Historial de cortes** y diferencias acumuladas.
- **Reportes**: ventas, gastos, utilidad, crecimiento, mejores días, gastos por categoría y flujo del dinero.
- **Resumen con IA** y **resumen hablado**.
- **Idioma del resumen/voz**: Español, Inglés o Portugués (configurable en Ajustes).
- **Exportar CSV** y **respaldo/restauración JSON**.
- **Datos de ejemplo** para probar.

## Cómo iniciar (Windows)

### Opción fácil (instala IA / Ollama)
1. Haz doble clic en **`instalar-todo.bat`**.
2. El instalador revisa si Ollama ya está instalado.
3. Si falta, descarga el instalador oficial de Ollama (~2 GB, requiere internet y permisos) y lo ejecuta.
4. Inicia Ollama y te ofrece descargar un modelo recomendado:
   - `llama3.2` (2.0 GB, recomendado)
   - `llama3.2:1b` (1.3 GB, más ligero)
5. Al terminar abre Caja Clara en `http://127.0.0.1:4173`.

### Opción normal (sin IA)
1. Haz doble clic en **`iniciar.bat`**.
2. Se abre el navegador en `http://127.0.0.1:4173`.

No hace falta instalar Node.js: la carpeta **`runtime/node.exe`** ya incluye el motor necesario. Solo necesitas Windows 10/11 y un navegador (Chrome/Edge).

> Deja abierta la ventana negra mientras uses la app. Para cerrar, presiona `Ctrl + C` o cierra esa ventana.

### Desde el código fuente (GitHub)

El repositorio incluye el código, pero no los binarios pesados (`runtime/node.exe`, `dist/` ni el ZIP portable). Para correrlo desde el código:

```bat
git clone https://github.com/jfrayre80-star/caja-clara.git
cd caja-clara
npm install
npm run build
iniciar.bat
```

Si ya tienes Node.js instalado, también puedes usar `npm start` después del build.

### Si ya estaba abierta
Si ejecutas `iniciar.bat` otra vez, detecta la instancia existente y abre el navegador. No cambia de puerto para conservar tus datos.

## Idioma del resumen y la voz

En **Ajustes → Voz → Idioma del resumen y la voz** puedes elegir:
- Español
- English (Inglés)
- Português (Portugués)

Esto cambia:
- el texto del resumen generado (con IA o lectura local),
- el idioma de la voz al presionar "Escuchar".

La interfaz de la app permanece en español.

Si no hay voz en español instalada en Windows, usa **`instalar-voz.bat`** o el botón **“Instalar voz de Windows”** en Ajustes. El instalador `instalar-todo.bat` también pregunta el idioma y puede instalar la voz.

## Primer uso

1. Escribe el nombre de tu negocio.
2. Elige el giro.
3. Define el **fondo inicial** (efectivo para cambio).
4. Elige la moneda.
5. Registra un movimiento, escanea un ticket o carga datos de ejemplo desde **Ajustes → Datos y respaldo → Datos de ejemplo**.

## El corte de caja

La fórmula es:

```text
Efectivo esperado = Base + Entradas en efectivo - Salidas en efectivo
Diferencia        = Contado - Esperado
```

- **Base**: lo contado en el último corte o, si es el primero, el fondo inicial.
- Solo cuenta el dinero **en efectivo**. Tarjeta y transferencia no van al cajón.
- **Diferencia = 0**: caja cuadrada.
- **Diferencia > 0**: sobrante.
- **Diferencia < 0**: faltante.

Puedes contar por denominaciones o escribir el total directo. El corte se guarda en el historial y se puede escuchar en voz alta.

## Ollama (IA local, opcional)

La app funciona **sin Ollama**: usa lectura local por reglas y muestra **“Lectura local”**. Cuando Ollama está disponible y hay modelo seleccionado, muestra análisis con IA.

### Instalar manualmente
1. Instala Ollama desde https://ollama.com
2. Abre Ollama o ejecuta:
   ```bat
   ollama serve
   ```
3. Descarga un modelo:
   ```bat
   ollama pull llama3.2
   ```
4. En Caja Clara ve a **Ajustes → IA local** y presiona actualizar.

### Modelos recomendados

| Uso | Modelo sugerido | Nota |
|---|---|---|
| Clasificar y resumir | `llama3.2` | Buen balance para laptops normales. |
| Más ligero | `llama3.2:1b` | Más rápido, menos preciso. |
| Leer letra a mano | `llava`, `qwen2.5-vl`, `gemma3` | Activa “Leer letra a mano con visión” en Ajustes. |

Si Ollama falla, el escaneo no se rompe: cae a lectura local.

### Puerto de Ollama
El servidor hace puente en `/ollama` hacia `http://127.0.0.1:11434`. Si usas otro puerto:

```bat
set OLLAMA_HOST=http://127.0.0.1:11435
iniciar.bat
```

## Privacidad

- Los movimientos, fotos y cortes no salen de la computadora.
- El OCR corre localmente con archivos incluidos.
- La IA usa Ollama local; no hay API keys ni nube.
- Los datos se guardan en `localStorage` del navegador en `http://127.0.0.1:4173`.

## Respaldo y restauración

- **Exportar respaldo**: Ajustes → Datos y respaldo → Exportar respaldo (JSON).
- **Importar respaldo**: restaura un JSON exportado antes.
- **Exportar CSV**: en Movimientos.

## Solución de problemas

- **No abre**: ejecuta `iniciar.bat` desde la carpeta; no muevas `runtime/node.exe`.
- **Dice que el puerto está ocupado**: cierra la otra instancia de Caja Clara o revisa qué usa el puerto 4173.
- **No detecta Ollama**: abre Ollama y presiona actualizar en Ajustes. La app igual funciona sin Ollama.
- **La voz no suena**: verifica que el sistema tenga voces instaladas y que la voz no esté desactivada en Ajustes.
- **Quiero borrar todo**: Ajustes → Datos y respaldo → Borrar todo (exporta antes si lo necesitas).

## Estructura de entrega

- `iniciar.bat` - abre Caja Clara.
- `instalar-todo.bat` - instala/configura Ollama y modelo, luego abre Caja Clara.
- `install-ai.ps1` - script PowerShell usado por el instalador.
- `server.mjs` - servidor local + proxy a Ollama.
- `dist/` - aplicación web compilada.
- `public/tesseract/` - archivos de OCR local.
- `runtime/node.exe` - Node portable.
- `CajaClara-Portable/` - carpeta lista para copiar a otra PC.
