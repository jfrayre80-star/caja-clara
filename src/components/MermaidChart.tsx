import { useEffect, useId, useState } from 'react'
import mermaid from 'mermaid'

let initialized = false

function initMermaid() {
  if (initialized) return
  initialized = true
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'loose',
    theme: 'base',
    fontFamily: 'ui-sans-serif, -apple-system, "Segoe UI", Roboto, Helvetica, Arial',
    themeVariables: {
      background: '#ffffff',
      primaryColor: '#e7f4ee',
      primaryTextColor: '#0e1f19',
      primaryBorderColor: '#12735c',
      secondaryColor: '#f6f4ee',
      secondaryTextColor: '#0e1f19',
      secondaryBorderColor: '#dcd7c9',
      tertiaryColor: '#fff8e6',
      tertiaryTextColor: '#0e1f19',
      tertiaryBorderColor: '#e6cf9a',
      lineColor: '#8aa79c',
      textColor: '#0e1f19',
      mainBkg: '#e7f4ee',
      nodeBorder: '#12735c',
      clusterBkg: '#f6f4ee',
      clusterBorder: '#dcd7c9',
      pie1: '#0f6b54',
      pie2: '#2f8f74',
      pie3: '#7fbfa9',
      pie4: '#d6f36b',
      pie5: '#e0b05c',
      pie6: '#c96f4a',
      pie7: '#8f9d96',
      pieStrokeColor: '#ffffff',
      pieOuterStrokeColor: '#ffffff',
      pieTitleTextSize: '15px',
      pieSectionTextSize: '12px',
      pieLegendTextSize: '12px',
    },
    flowchart: { curve: 'basis', htmlLabels: true, padding: 14 },
    pie: { textPosition: 0.6 },
  })
}

export function MermaidChart({
  chart,
  className = '',
  ariaLabel = 'Gráfica',
}: {
  chart: string
  className?: string
  ariaLabel?: string
}) {
  const [svg, setSvg] = useState('')
  const [error, setError] = useState(false)
  const reactId = useId().replace(/[^a-zA-Z0-9]/g, '')

  useEffect(() => {
    let alive = true
    initMermaid()
    setError(false)
    const id = `mmd-${reactId}-${Math.random().toString(36).slice(2, 7)}`
    mermaid
      .render(id, chart.trim())
      .then(({ svg }) => {
        if (!alive) return
        // Mermaid can return an error-looking SVG in some cases; guard it.
        if (/Syntax error|mermaid version/i.test(svg)) {
          setError(true)
          setSvg('')
          return
        }
        setSvg(svg)
      })
      .catch(() => {
        if (alive) {
          setError(true)
          setSvg('')
        }
        // Mermaid may leave behind an error element in the DOM.
        try {
          document.getElementById('d' + id)?.remove()
          document.getElementById(id)?.remove()
        } catch {
          // ignore
        }
      })
    return () => {
      alive = false
      try {
        document.getElementById('d' + id)?.remove()
        document.getElementById(id)?.remove()
      } catch {
        // ignore
      }
    }
  }, [chart, reactId])

  if (error) {
    return (
      <div className={`mermaid-error ${className}`}>
        No se pudo dibujar la gráfica con los datos actuales.
      </div>
    )
  }

  return (
    <div
      className={`mermaid-wrap ${className}`}
      role="img"
      aria-label={ariaLabel}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
