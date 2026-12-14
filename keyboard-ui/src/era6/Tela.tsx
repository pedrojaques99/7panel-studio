/**
 * A partitura pintada, ao vivo, na versão leve. Dois canvas pequenos: a pintura (512 px,
 * quadrada) e a cicatriz (1024 × 300, uma faixa por camada). Quem pinta é o `Pintor`,
 * alimentado pelos ganchos do motor em Era6.tsx. Sem laço de animação e sem overlay: a tela
 * só muda quando chega grão ou tick. O wow e o chiado ficam no áudio e na capa exportada,
 * que repinta offline em 2048 px.
 */
import { useEffect, useRef } from 'react'
import { Palette } from 'lucide-react'
import { estilo } from './estilo'
import { MODOS_PINCEL, type ModoPincel } from './pintura'

export const LADO_VIVO = 512
export const CICATRIZ_VIVO = { largura: 1024, altura: 300 }
export const CICATRIZ_ALTURA = 600

export function Tela({ onPronto, modo = 'grafite', onModo, onSortearPaleta }: {
  onPronto: (tela: HTMLCanvasElement, cicatriz: HTMLCanvasElement) => void
  modo?: ModoPincel
  onModo?: (m: ModoPincel) => void
  onSortearPaleta?: () => void
}) {
  const tela = useRef<HTMLCanvasElement>(null)
  const cicatriz = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (tela.current && cicatriz.current) onPronto(tela.current, cicatriz.current)
  }, [onPronto])

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div style={{ display: 'grid', gap: 5 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span style={estilo.rotulo} title="x is pan, y is pitch, each stroke is one grain">score</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {onSortearPaleta && (
              <button type="button" onClick={onSortearPaleta} title="randomize color palette" aria-label="randomize color palette"
                style={{ ...estilo.botaoIcone(), padding: 2 }}>
                <Palette size={12} />
              </button>
            )}
            {onModo && (
              <div style={{ display: 'inline-flex', border: '1px solid var(--vintage-border)', borderRadius: 4, overflow: 'hidden' }}>
                {MODOS_PINCEL.map(m => (
                  <button key={m} type="button" onClick={() => onModo(m)}
                    style={{
                      padding: '2px 6px', border: 'none', cursor: 'pointer',
                      font: '500 8px/1 var(--font-vintage-mono, monospace)', letterSpacing: '0.1em', textTransform: 'uppercase',
                      background: modo === m ? 'var(--vintage-surface-3)' : 'transparent',
                      color: modo === m ? 'var(--vintage-accent)' : 'var(--vintage-text-muted)',
                    }}>
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <canvas ref={tela} width={LADO_VIVO} height={LADO_VIVO} title="x is pan, y is pitch, each stroke is one grain"
          style={{ width: '100%', aspectRatio: '1 / 1', display: 'block', border: '1px solid var(--vintage-border)' }} />
      </div>
      <div style={{ display: 'grid', gap: 5, minWidth: 0 }}>
        <span style={estilo.rotulo} title="one strip per layer: the waveform, and where the grains read it">sample scars</span>
        <canvas ref={cicatriz} width={CICATRIZ_VIVO.largura} height={CICATRIZ_VIVO.altura}
          style={{ width: '100%', aspectRatio: '1024 / 300', display: 'block', border: '1px solid var(--vintage-border)' }} />
      </div>
    </div>
  )
}
