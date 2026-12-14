/**
 * Grade da melodia escrita à mão (camada `mel`). Linhas = graus da escala da camada + a oitava,
 * então não existe nota errada; colunas = 16 batidas no bpm da camada.
 * - clicar numa célula vazia cria a nota; clicar numa nota apaga
 * - arrastar pra direita a partir de uma célula vazia estica a nota
 * - teclado do PC (A S D F G H J K = graus de baixo pra cima) toca na hora e segura enquanto apertada;
 *   com `rec`, grava no loop: `snap` encaixa na batida, `free` guarda o tempo exato da mão
 * Só tokens `--vintage-*` e `estilo.ts` (peça da era6, aprovada em 2026-09-30).
 */
import { useEffect, useRef, useState } from 'react'
import { Circle, Dice5, Eraser } from 'lucide-react'
import { ESCALAS, NOMES_NOTA, PASSOS_FRASE, TECLAS, semitomDoGrau, type NotaFrase } from './modelo'
import { estilo } from './estilo'
import { PianoTeclado } from './PianoTeclado'

export function GradeMelodia({ frase, raiz, escala, atual, gravando, encaixe, onAlternar, onEscrever, onLimpar, onSubstituir, onRec, onEncaixe, onPrevia, onSegurar, onSegurarCromatico, onFocar }: {
  frase: NotaFrase[]
  raiz: number
  escala: number
  atual: number                  // passo tocando (-1 = parado)
  gravando: boolean
  encaixe: boolean               // rec no tempo da batida (true) ou do jeito que a mão tocou (false)
  onEncaixe: () => void
  onAlternar: (passo: number, grau: number) => void
  onEscrever: (passo: number, grau: number, len: number) => void
  onLimpar: () => void
  onSubstituir?: (nova: NotaFrase[]) => void
  onRec: () => void
  onPrevia: (grau: number) => void
  onSegurar?: (grau: number) => () => void
  onSegurarCromatico?: (semitom: number) => () => void
  onFocar?: () => void
}) {
  const n = (ESCALAS[escala] ?? ESCALAS[0]).semitons.length
  const graus = Array.from({ length: Math.min(n + 1, TECLAS.length) }, (_, g) => g).reverse()   // agudo em cima
  const [modoView, setModoView] = useState<'grid' | 'piano'>('grid')
  const [arraste, setArraste] = useState<{ passo: number; grau: number; ate: number } | null>(null)
  const arrRef = useRef(arraste)
  useEffect(() => { arrRef.current = arraste }, [arraste])
  const [droneAtivo, setDroneAtivo] = useState(false)
  const soltarDroneRef = useRef<(() => void) | null>(null)
  useEffect(() => () => { soltarDroneRef.current?.() }, [])

  // nota solta começa no meio da batida: a célula acende se a nota encosta nela
  const coberta = (passo: number, grau: number) => frase.find(nf => nf.grau === grau && passo + 1 > nf.passo && passo < nf.passo + nf.len)
  const soltar = () => {
    const a = arrRef.current
    if (a) onEscrever(a.passo, a.grau, a.ate - a.passo + 1)
    setArraste(null)
  }
  const alternarDrone = () => {
    onFocar?.()
    if (droneAtivo) {
      soltarDroneRef.current?.()
      soltarDroneRef.current = null
      setDroneAtivo(false)
      return
    }
    if (onSegurar) {
      soltarDroneRef.current = onSegurar(0)
      setDroneAtivo(true)
    } else {
      onPrevia(0)
    }
  }
  const gerarFrase = () => {
    onFocar?.()
    if (!onSubstituir) return
    const passos = [0, 3, 6, 9, 12, 14].filter(() => Math.random() > 0.35)
    const escolhidos = passos.length ? passos : [0, 8]
    const nova: NotaFrase[] = escolhidos.map(p => ({
      passo: p,
      grau: Math.floor(Math.random() * graus.length),
      len: 2 + Math.floor(Math.random() * 3),
    }))
    onSubstituir(nova)
  }

  return (
    <div onClick={e => { e.stopPropagation(); onFocar?.() }} onPointerUp={soltar} onPointerLeave={soltar}
      style={{ display: 'grid', gap: 6, userSelect: 'none' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <div style={{ display: 'inline-flex', border: '1px solid var(--vintage-border)', borderRadius: 4, overflow: 'hidden' }}>
          {(['grid', 'piano'] as const).map(v => (
            <button key={v} type="button" onClick={() => setModoView(v)}
              style={{
                padding: '3px 9px', border: 'none', cursor: 'pointer',
                font: '500 9px/1 var(--font-vintage-mono, monospace)', letterSpacing: '0.12em', textTransform: 'uppercase',
                background: modoView === v ? 'var(--vintage-surface-3)' : 'transparent',
                color: modoView === v ? 'var(--vintage-accent)' : 'var(--vintage-text-muted)',
              }}>
              {v}
            </button>
          ))}
        </div>
        <span style={{ ...estilo.rotulo, fontSize: 9 }}>
          {modoView === 'piano'
            ? 'play keys or toggle drone'
            : frase.length ? 'your melody' : 'generative: click grid or switch to piano'}
        </span>
        <span style={{ flex: 1 }} />
        <button type="button" onClick={alternarDrone} aria-pressed={droneAtivo}
          title="sustain root note (or hold multiple keys in piano view)"
          style={{ ...estilo.botao(droneAtivo), padding: '3px 8px', color: droneAtivo ? 'var(--vintage-accent)' : undefined }}>
          drone
        </button>
        {onSubstituir && (
          <button type="button" onClick={gerarFrase}
            title="generate a sparse ambient melody in this scale"
            style={{ ...estilo.botao(false), padding: '3px 8px' }}>
            <Dice5 size={11} /> rand
          </button>
        )}
        <button type="button" onClick={onEncaixe} aria-pressed={encaixe}
          title={encaixe ? 'snap: rec lands on the beat. Click for free timing' : 'free: rec keeps your exact timing. Click to snap to the beat'}
          style={{ ...estilo.botao(!encaixe), padding: '3px 8px' }}>
          {encaixe ? 'snap' : 'free'}
        </button>
        <button type="button" onClick={onRec} aria-pressed={gravando} title="record from the computer keyboard into the loop"
          style={{ ...estilo.botao(gravando), padding: '3px 8px', color: gravando ? 'var(--vintage-meter-red)' : undefined }}>
          <Circle size={9} fill={gravando ? 'currentColor' : 'none'} /> rec
        </button>
        {frase.length > 0 && (
          <button type="button" onClick={onLimpar} title="clear: back to the generative melody" style={{ ...estilo.botao(false), padding: '3px 8px' }}>
            <Eraser size={11} /> clear
          </button>
        )}
      </div>

      {modoView === 'piano' ? (
        <PianoTeclado
          drone={droneAtivo}
          onTocar={semi => onSegurarCromatico ? onSegurarCromatico(semi) : (() => {})}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: `34px repeat(${PASSOS_FRASE}, minmax(0, 1fr))`, gap: 2 }}>
        {graus.map(g => (
          <div key={g} style={{ display: 'contents' }}>
            <button type="button" onClick={() => onPrevia(g)} title={`hear it (key ${TECLAS[g].toUpperCase()})`}
              style={{ ...estilo.rotulo, fontSize: 9, padding: 0, background: 'transparent', border: 'none', cursor: 'pointer',
                textAlign: 'left', color: g % n === 0 ? 'var(--vintage-value)' : undefined }}>
              {NOMES_NOTA[(raiz + semitomDoGrau(escala, g)) % 12]}
            </button>
            {Array.from({ length: PASSOS_FRASE }, (_, k) => {
              const nf = coberta(k, g)
              const noArraste = arraste && arraste.grau === g && k >= arraste.passo && k <= arraste.ate
              const aceso = !!nf || !!noArraste
              const inicio = (nf && Math.floor(nf.passo) === k) || arraste?.passo === k
              return (
                <button key={k} type="button" aria-label={`step ${k + 1}, ${NOMES_NOTA[(raiz + semitomDoGrau(escala, g)) % 12]}`}
                  aria-pressed={aceso}
                  onPointerDown={e => {
                    e.preventDefault()
                    if (nf) { onAlternar(k, g); return }
                    onPrevia(g)
                    setArraste({ passo: k, grau: g, ate: k })
                  }}
                  onPointerEnter={() => setArraste(a => (a && a.grau === g && k >= a.passo ? { ...a, ate: k } : a))}
                  style={{
                    height: 13, padding: 0, cursor: 'pointer', minWidth: 0,
                    // a cada 4 batidas um respiro: dá pra contar o compasso de olho
                    marginLeft: k && k % 4 === 0 ? 3 : 0,
                    background: aceso ? (k === atual ? 'var(--vintage-accent)' : 'var(--vintage-value)') : k === atual ? 'var(--vintage-surface-3)' : 'transparent',
                    borderStyle: 'solid',
                    borderColor: aceso ? 'var(--vintage-value)' : k === atual ? 'var(--vintage-accent)' : 'var(--vintage-border)',
                    // largura separada de cor: misturar `border` com `borderLeftWidth` fazia o React redesenhar a emenda da nota longa
                    borderWidth: aceso && !inicio ? '1px 1px 1px 0' : 1,
                    opacity: aceso ? 1 : 0.6,
                  }} />
              )
            })}
          </div>
        ))}
        </div>
      )}
    </div>
  )
}
