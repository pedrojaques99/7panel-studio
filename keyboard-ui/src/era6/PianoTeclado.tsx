import { useEffect, useRef, useState } from 'react'
import { BLACK_KEYS, KEY_BLACK, KEY_NOTE, NOTE_CENTS, WHITE_NOTES } from '../lib/notes'
import { ACESO, ACESO_FRACO, FUNDO, FUNDO_ALTO, MONO, t100, t12, t70 } from '../fabrica/ui'

type TeclaBranca = { id: string; cents: number; atalho?: string }
type TeclaPreta = { id: string; cents: number; afterWhite: number; atalho?: string }

const ATALHO_POR_NOTA: Record<string, string> = {}
for (const [k, n] of Object.entries(KEY_NOTE)) ATALHO_POR_NOTA[n] = k
for (const [k, n] of Object.entries(KEY_BLACK)) ATALHO_POR_NOTA[n] = k

const BRANCAS: TeclaBranca[] = WHITE_NOTES.map(w => ({
  id: w,
  cents: NOTE_CENTS[w],
  atalho: ATALHO_POR_NOTA[w],
}))

const PRETAS: TeclaPreta[] = BLACK_KEYS.map(b => ({
  id: b.label,
  cents: b.cents,
  afterWhite: b.afterWhite,
  atalho: ATALHO_POR_NOTA[b.label],
}))

const ALT_BRANCA = 132
const ALT_PRETA = 82
const LARG_PRETA = 26
const PASSO = 100 / BRANCAS.length

export function PianoTeclado({ drone, onTocar }: {
  drone: boolean
  onTocar: (semitomCromatico: number) => () => void
}) {
  const vozes = useRef(new Map<string, () => void>())
  const [acesas, setAcesas] = useState<Set<string>>(() => new Set())

  const soltarTodas = () => {
    for (const soltar of vozes.current.values()) soltar()
    vozes.current.clear()
    setAcesas(new Set())
  }

  useEffect(() => () => { soltarTodas() }, [])
  useEffect(() => { if (!drone) soltarTodas() }, [drone])

  const down = (id: string, cents: number) => {
    if (drone && vozes.current.has(id)) {
      vozes.current.get(id)?.()
      vozes.current.delete(id)
      setAcesas(s => { const n = new Set(s); n.delete(id); return n })
      return
    }
    if (!drone) soltarTodas()
    const soltar = onTocar(cents / 100)
    vozes.current.set(id, soltar)
    setAcesas(s => new Set(s).add(id))
  }

  const up = (id: string) => {
    if (drone) return
    vozes.current.get(id)?.()
    vozes.current.delete(id)
    setAcesas(s => { const n = new Set(s); n.delete(id); return n })
  }

  return (
    <div
      role="group"
      aria-label="piano"
      onMouseLeave={() => { if (!drone) soltarTodas() }}
      style={{
        position: 'relative',
        height: ALT_BRANCA + 10,
        width: '100%',
        userSelect: 'none',
        touchAction: 'none',
        borderRadius: 6,
        background: drone ? t12 : 'transparent',
      }}
    >
      {BRANCAS.map((t, i) => {
        const on = acesas.has(t.id)
        return (
          <button
            key={t.id}
            type="button"
            aria-label={t.id}
            aria-pressed={on}
            onPointerDown={e => { e.preventDefault(); down(t.id, t.cents) }}
            onPointerUp={() => up(t.id)}
            style={{
              position: 'absolute',
              left: `calc(${i * PASSO}% + 1.5px)`,
              width: `calc(${PASSO}% - 3px)`,
              top: on ? 6 : 4,
              height: ALT_BRANCA - (on ? 2 : 0),
              background: on
                ? `linear-gradient(180deg, ${ACESO} 0%, ${t100} 65%)`
                : `linear-gradient(180deg, ${t100} 0%, ${t70} 100%)`,
              border: `1px solid ${FUNDO}`,
              borderRadius: '0 0 4px 4px',
              boxShadow: on ? `0 0 16px ${ACESO_FRACO}` : 'none',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              alignItems: 'center',
              gap: 3,
              paddingBottom: 6,
              cursor: 'pointer',
              transition: 'top 60ms linear, box-shadow 90ms linear',
            }}
          >
            <span style={{ font: `9px ${MONO}`, color: FUNDO, opacity: 0.65 }}>{t.id}</span>
            {t.atalho && (
              <span style={{
                font: `700 9px ${MONO}`, color: FUNDO,
                border: `1px solid ${FUNDO}`, borderRadius: 3, padding: '0 4px',
              }}>{t.atalho.toUpperCase()}</span>
            )}
          </button>
        )
      })}
      {PRETAS.map(t => {
        const on = acesas.has(t.id)
        return (
          <button
            key={t.id}
            type="button"
            aria-label={t.id}
            aria-pressed={on}
            onPointerDown={e => { e.preventDefault(); e.stopPropagation(); down(t.id, t.cents) }}
            onPointerUp={e => { e.stopPropagation(); up(t.id) }}
            style={{
              position: 'absolute',
              zIndex: 2,
              left: `calc(${(t.afterWhite + 1) * PASSO}% - ${LARG_PRETA / 2}px)`,
              top: on ? 6 : 4,
              width: LARG_PRETA,
              height: ALT_PRETA - (on ? 2 : 0),
              background: on ? ACESO : FUNDO_ALTO,
              border: `1px solid ${t12}`,
              borderRadius: '0 0 4px 4px',
              boxShadow: on ? `0 0 14px ${ACESO_FRACO}` : 'none',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              paddingBottom: 5,
              cursor: 'pointer',
              transition: 'top 60ms linear, box-shadow 90ms linear',
            }}
          >
            {t.atalho && (
              <span style={{ font: `600 9px ${MONO}`, color: on ? FUNDO : t70 }}>{t.atalho.toUpperCase()}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
