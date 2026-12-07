# Guion de presentación — Caja Clara

**Duración sugerida:** 10 a 12 minutos (más demo).
**Consejo:** habla pausado, señala la pantalla cuando menciones una función y deja que la app haga la demostración.

---

## 1. Apertura (30 segundos)

Buenos días. Mi nombre es Kevin y les voy a presentar **Caja Clara**, una aplicación para pequeños negocios.

Su frase es: **“Control exacto para cualquier negocio.”**

La idea nace de un problema muy común: al final del día, el dueño de una tienda, fonda, cafetería o barbería no sabe con certeza cuánto dinero debería haber en la caja. A veces falta, a veces sobra, y no se sabe por qué.

Caja Clara resuelve eso: **compara el efectivo esperado contra el efectivo contado y dice si falta o sobra, al peso.**

---

## 2. El problema (1 minuto)

Pensemos en una fonda. Durante el día hay ventas en efectivo, ventas con tarjeta, compras de insumos, pagos de luz, propinas, cambios…

El dueño suele llevar todo en una libreta o de memoria. Al cerrar:

- No sabe si el dinero que tiene coincide con lo que vendió.
- No distingue si un faltante fue un error de cambio, un gasto no registrado o un robo.
- No tiene reportes claros para tomar decisiones.
- Y si usa una app en la nube, necesita internet, cuenta y muchas veces paga mensualidad.

Además, muchos sistemas están hechos para restaurantes o para tiendas grandes, no para un negocio pequeño que necesita algo simple y exacto.

---

## 3. La solución: Caja Clara (1 minuto)

Caja Clara es una aplicación **local**, es decir, corre en la computadora del negocio, sin nube y sin claves de API.

Tiene cinco funciones principales:

1. **Registrar movimientos**: ingresos y gastos, en efectivo, tarjeta o transferencia.
2. **Escanear tickets o notas** con una foto y leerlos con OCR.
3. **Clasificar y resumir** la información con inteligencia artificial local.
4. **Hacer el corte de caja**: contar el efectivo y compararlo contra lo esperado.
5. **Mostrar reportes** con gráficas y explicaciones, y hasta **leer el resumen en voz alta**.

Y algo importante: **funciona con o sin IA**. Si no hay modelo instalado, usa un lector local por reglas y la app sigue funcionando.

---

## 4. Demo guiada (3 a 4 minutos)

> Antes de la presentación: abre la app con `iniciar.bat`, carga los datos de ejemplo y ten lista una foto de ticket.

Voy a mostrarles el flujo completo.

**Paso 1. Inicio**
Aquí vemos el resumen del día: ventas, gastos, utilidad, efectivo esperado y los últimos movimientos. La app se adapta al giro del negocio: no es lo mismo una fonda que una ferretería.

**Paso 2. Registrar un movimiento**
Presiono “Agregar”, pongo un ingreso de, por ejemplo, 250 pesos, concepto “Venta mostrador”, categoría “Ventas” y método “Efectivo”. Se guarda al instante.

**Paso 3. Escanear un ticket**
Presiono “Escanear”, subo la foto del ticket. La app extrae el texto con OCR, lo interpreta y me propone el movimiento: tipo, monto, concepto, categoría y método. Yo reviso y confirmo. Ese paso de revisión es clave: la IA propone, el humano decide.

**Paso 4. Corte de caja**
Voy a “Corte”. La app calcula el efectivo esperado con la fórmula:

- Efectivo esperado = base + entradas en efectivo − salidas en efectivo.
- Diferencia = contado − esperado.

Cuento los billetes y monedas, o escribo el total. La app me dice si la caja cuadra, si hay sobrante o faltante, y guarda el corte en el historial.

**Paso 5. Reportes**
En “Reportes” veo ventas, gastos, utilidad, crecimiento contra el periodo anterior, mejores días y gastos por categoría. Los diagramas se generan con Mermaid.

**Paso 6. IA y voz**
Puedo pedir un análisis con IA y escucharlo en voz alta. También puedo pausar, detener o reiniciar la voz. El idioma del resumen y de la voz se elige en Ajustes: español, inglés o portugués.

**Paso 7. Sin IA**
Si apago la IA o no hay Ollama, la app cambia a “Lectura local” y sigue funcionando con reglas. Eso es importante para que el sistema no dependa de una sola pieza.

---

## 5. ¿Cómo está hecha? Arquitectura (1.5 minutos)

La app tiene tres capas:

1. **Interfaz web**: React con TypeScript, compilada con Vite. Es la parte que el usuario ve.
2. **Servidor local**: un pequeño servidor en Node.js (`server.mjs`) que sirve la aplicación y hace de puente con Ollama.
3. **Servicios locales**: OCR en el navegador, IA en Ollama, voz del sistema y diagramas con Mermaid.

¿Por qué un servidor local y no solo abrir el HTML?

- Porque el navegador no puede llamar directamente a Ollama por restricciones de CORS.
- Porque así la app siempre vive en la misma dirección: `http://127.0.0.1:4173`. Eso conserva los datos guardados en el navegador.
- Porque el servidor puede detectar si la app ya está abierta y no cambiar de puerto.

Los datos se guardan en **localStorage**, en la misma computadora. No hay base de datos externa ni servidor en internet.

El proceso de desarrollo fue:

1. Definir el problema y la fórmula del corte.
2. Diseñar las pantallas: inicio, movimientos, corte, reportes y ajustes.
3. Implementar la lógica de cálculo y el almacenamiento local.
4. Integrar OCR, IA, voz y Mermaid.
5. Probar con datos de ejemplo, tickets reales y un servidor de prueba de Ollama.
6. Empaquetar todo en una carpeta portable con Node incluido.

---

## 6. Tecnologías y por qué se usaron (2 minutos)

**React 19 + TypeScript + Vite**
Porque permiten construir una interfaz por componentes, reutilizable y rápida. TypeScript ayuda a evitar errores en los cálculos y en los tipos de datos. Vite genera una versión optimizada para producción.

**Node.js**
Porque ya lo usamos para el servidor local y para empaquetar la app. Además, incluimos un `node.exe` portable para que la otra computadora no tenga que instalar nada.

**Tesseract.js**
Porque es OCR que corre **en el navegador**, sin mandar fotos a internet. Es ideal para privacidad y para que funcione sin conexión.

**Ollama**
Porque permite tener un modelo de lenguaje **local**, sin pagar API y sin mandar datos a la nube. Es la pieza de inteligencia artificial.

**Web Speech API**
Porque es la forma nativa del navegador de convertir texto en voz. No requiere servicio externo ni claves.

**Mermaid**
Porque permite crear diagramas a partir de texto. Así la app puede generar gráficas de flujo y de pastel con los datos del negocio.

**localStorage**
Porque es simple, funciona sin internet y no necesita instalar una base de datos. Para respaldo, la app exporta e importa JSON.

---

## 7. Las cuatro herramientas, una por una (3 minutos)

### 7.1 OCR con Tesseract.js

**Qué hace:** convierte una foto de un ticket o una nota en texto.

**Por qué:** el dueño no debería capturar todo a mano. Y como el OCR corre localmente, las fotos no salen de la computadora.

**Cómo se implementó:**
- Se incluyen los archivos de Tesseract en `public/tesseract/`: el worker, el núcleo y los idiomas español e inglés.
- Cuando el usuario sube una foto, la app la procesa en el navegador.
- El texto extraído se manda al clasificador.
- La primera lectura tarda más porque carga el modelo; después es más rápida.

**Detalle importante:** el OCR no guarda nada solo. El usuario revisa y confirma antes de guardar.

### 7.2 IA local con Ollama

**Qué hace:** interpreta el texto del ticket y lo convierte en un movimiento estructurado: tipo, monto, concepto, categoría y método. También redacta el resumen del negocio.

**Por qué:** un OCR solo devuelve texto desordenado. La IA ayuda a entender qué es una venta, qué es un gasto y a qué categoría pertenece. Y al ser local, no hay costo por consulta ni fuga de datos.

**Cómo se implementó:**
- El servidor expone `/ollama` y lo redirige a `http://127.0.0.1:11434`, que es donde escucha Ollama.
- La app consulta `/api/tags` para detectar modelos instalados y `/api/version` para la versión.
- Para clasificar, se envía un prompt al endpoint `/api/chat` pidiendo **JSON válido** con los movimientos.
- El prompt incluye las categorías del negocio para que la IA elija una categoría existente.
- Si el modelo responde mal, tarda o no está, la app usa el **lector local por reglas**.
- Para el resumen, se envía otro prompt con ventas, gastos, utilidad, mayor gasto, cortes y crecimiento.

**Qué pasa si no hay IA:** la app no se rompe. Usa expresiones regulares y palabras clave para detectar montos, tipo y categoría. La etiqueta cambia de “IA local” a “Lectura local”.

### 7.3 TTS con Web Speech API

**Qué hace:** lee en voz alta el resumen del día y el resultado del corte.

**Por qué:** accesibilidad y comodidad. El dueño puede escuchar el resumen mientras hace otra cosa.

**Cómo se implementó:**
- Se usa `speechSynthesis` del navegador.
- Se elige la voz según el idioma configurado: español, inglés o portugués.
- Se agregaron controles de escuchar, pausar, reanudar, detener y reiniciar.
- Si Windows no tiene una voz en español instalada, la app lo detecta y avisa. Incluimos un instalador de voz (`instalar-voz.bat`) que pide permisos de administrador.

### 7.4 Mermaid

**Qué hace:** dibuja el flujo del dinero y la gráfica de gastos por categoría.

**Por qué:** un diagrama se entiende más rápido que una tabla. Y Mermaid permite generarlo desde código, sin diseñar imágenes a mano.

**Cómo se implementó:**
- La app arma el texto del diagrama con los datos reales.
- Mermaid lo renderiza como SVG dentro de la pantalla.
- Se limpiaron las etiquetas para evitar caracteres que rompan la sintaxis.
- Si un diagrama falla, se muestra un mensaje limpio en lugar del error técnico.

---

## 8. ¿Se usaron APIs? (1 minuto)

Sí, pero **no APIs de pago ni servicios en la nube**. Usamos APIs locales y del propio navegador:

- **Web Speech API** para la voz.
- **API de Tesseract.js** para el OCR.
- **API de Mermaid** para los diagramas.
- **API REST de Ollama** para la IA: `/api/tags`, `/api/version` y `/api/chat`.
- **APIs del navegador**: `localStorage`, `fetch`, `File`, `Blob` y `URL`.
- **API interna del servidor local**: `/health`, `/ollama/*` y el servido de archivos.

No usamos OpenAI, no usamos Gemini, no usamos claves, no usamos servidores externos. Todo corre en la computadora del negocio.

Eso fue una decisión de diseño por tres razones:

1. **Privacidad:** los datos del negocio no salen de la máquina.
2. **Costo:** no hay cobro por consulta.
3. **Disponibilidad:** la app sigue funcionando sin internet (la IA local, una vez instalada, también).

---

## 9. Cómo se integró la IA, en concreto (1.5 minutos)

El flujo es este:

1. El usuario sube una foto.
2. Tesseract extrae el texto.
3. La app revisa si hay un modelo de Ollama configurado.
4. Si hay, envía el texto a Ollama con un prompt que pide JSON.
5. Ollama responde con los movimientos propuestos.
6. La app valida la respuesta: tipo, monto, categoría y método.
7. El usuario revisa y guarda.
8. Si algo falla, se usa el lector local por reglas.

Un ejemplo de lo que se le pide a la IA:

> “Analiza este texto de un negocio. Devuelve JSON con tipo, monto, concepto, categoría y método. Si es un ticket con total, devuelve un solo movimiento con el total. No inventes montos. Elige la categoría de esta lista…”

Ese formato JSON es clave porque la app puede leer la respuesta de forma segura y mostrarla en el formulario.

Para el resumen, la IA recibe los números del periodo y devuelve dos o tres oraciones con qué va bien, qué revisar y una acción concreta. Si no hay IA, el resumen se arma con reglas y los mismos datos.

---

## 10. Instalador y portabilidad (1 minuto)

El proyecto está pensado para copiarse a otra laptop Windows sin instalar Node ni configurar nada a mano.

Incluye:

- `iniciar.bat`: abre la app.
- `instalar-todo.bat`: detecta si Ollama está instalado; si no, descarga el instalador oficial, lo ejecuta, inicia Ollama y ofrece descargar un modelo (`llama3.2` o `llama3.2:1b`). También pregunta el idioma y ofrece instalar la voz de Windows.
- `instalar-voz.bat`: instala la voz del sistema para español, inglés o portugués.
- `runtime/node.exe`: Node portable, para no depender de una instalación externa.
- `CajaClara-Portable.zip`: la carpeta lista para copiar.

El modelo de IA no se incluye en el ZIP porque pesa entre 1.3 y 2 GB; el instalador lo descarga cuando hay internet. La app funciona igual sin él.

---

## 11. Privacidad, límites y aprendizajes (1.5 minutos)

**Privacidad:**
- Los datos se guardan en `localStorage`, en esa computadora y ese navegador.
- Las fotos se procesan localmente.
- La IA es local.
- No hay cuentas, claves ni nube.

**Límites:**
- La calidad del OCR depende de la foto: luz, enfoque y claridad.
- La IA local necesita Ollama y un modelo; la primera instalación requiere internet.
- La voz depende de las voces instaladas en Windows.
- Los datos viven en el navegador, por eso incluimos respaldo JSON.

**Aprendizajes:**
- Un sistema real no puede depender de una sola tecnología: por eso hay respaldo local.
- La IA debe proponer, no decidir sola: el usuario siempre revisa.
- La experiencia de instalación importa tanto como el código: por eso el instalador y la versión portable.
- Los detalles pequeños, como conservar el mismo puerto para no perder los datos, hacen la diferencia.

---

## 12. Cierre (30 segundos)

Caja Clara demuestra que se pueden usar **OCR, IA local, voz y diagramas** en un problema real, sin nube y sin depender de servicios de pago.

No es solo una práctica de tecnología: es una herramienta que un negocio pequeño puede abrir, usar y entender.

Gracias. ¿Tienen preguntas?

---

## Preguntas frecuentes (para tener preparadas)

**¿Usaron APIs de pago?**
No. Usamos APIs locales y del navegador. La IA es Ollama, que corre en la computadora.

**¿Dónde se guardan los datos?**
En `localStorage` del navegador, en la misma PC. Se puede exportar un respaldo JSON.

**¿Qué pasa si no hay internet?**
La app funciona. El OCR es local. La IA local también funciona una vez instalada. Solo la primera descarga de Ollama/modelo necesita internet.

**¿Qué pasa si no hay Ollama?**
La app usa lectura local por reglas y sigue funcionando. La etiqueta lo indica.

**¿La IA puede equivocarse?**
Sí. Por eso el usuario revisa antes de guardar. La IA propone; la persona confirma.

**¿Por qué no usaron OpenAI?**
Por privacidad, costo y porque el requisito era que funcionara localmente.

**¿Cómo se calcula el corte?**
Efectivo esperado = base + entradas en efectivo − salidas en efectivo. Diferencia = contado − esperado. Solo el efectivo entra al cajón.

**¿Funciona en celular?**
La interfaz es adaptable, pero la entrega está pensada para Windows.

**¿El modelo de IA viene incluido?**
No, por tamaño. El instalador lo descarga. La app funciona sin él.

**¿Cómo se instala?**
Con `instalar-todo.bat` para Ollama/modelo, y `iniciar.bat` para abrir. También hay `instalar-voz.bat` para la voz.

---

## Versión corta (2 minutos)

Caja Clara es una app local para pequeños negocios que controla el efectivo al peso.

El problema es que al cerrar el día el dueño no sabe si el dinero coincide con lo que vendió. Caja Clara calcula el efectivo esperado y lo compara con lo contado: si falta o sobra, lo muestra.

Está hecha con React, TypeScript y Vite; un servidor local en Node; datos en localStorage; OCR con Tesseract.js; IA local con Ollama; voz con Web Speech API; y diagramas con Mermaid.

No usa nube ni APIs de pago. La IA es local y, si no está disponible, la app sigue con lectura por reglas.

El flujo es: registro o escaneo de movimientos, corte de caja, reportes y resumen hablado. Todo se guarda en la computadora y se puede respaldar en JSON.

La entrega incluye un instalador que configura Ollama y un paquete portable con Node incluido.

---

## Checklist para la demo

- [ ] Abrir la app con `iniciar.bat`.
- [ ] Tener datos de ejemplo cargados.
- [ ] Tener una foto de ticket lista.
- [ ] Verificar que el navegador tenga voz (o mostrar el aviso).
- [ ] Tener Ollama instalado o explicar el modo “Lectura local”.
- [ ] Probar antes: escanear, guardar, corte y reportes.
- [ ] Cerrar otras instancias para que el puerto 4173 esté libre.
- [ ] Tener el respaldo JSON de ejemplo por si algo falla.

---

## Frases clave para recordar

- “La IA propone, el humano decide.”
- “Sin nube, sin claves, sin depender de internet.”
- “Si la IA falla, la app no se rompe: usa lectura local.”
- “El corte no es una suma: es una comparación contra lo contado.”
- “No es solo una práctica: es una herramienta que se puede usar.”
