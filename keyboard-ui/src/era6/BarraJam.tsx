/** Ações rápidas da mesa, com atalho de número (as letras são do teclado de melodia). */
import { estilo } from './estilo'

export type AcaoJam = { rotulo: string; titulo: string; fazer: () => void; desligada?: boolean }

export function BarraJam({ acoes }: { acoes: AcaoJam[] }) {
  return (
    <div style={{ ...estilo.painel, display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', padding: '6px 10px' }}>
      <span style={{ ...estilo.rotulo, marginRight: 6 }}>jam</span>
      {acoes.map((a, k) => (
        <button key={k} type="button" className="era6-foco" disabled={a.desligada} title={a.titulo} onClick={a.fazer}
          style={{ ...estilo.botao(false, a.desligada), padding: '4px 10px', fontSize: 10, gap: 6 }}>
          <span style={{ color: 'var(--vintage-text-muted)' }}>{k + 1}</span> {a.rotulo}
        </button>
      ))}
    </div>
  )
}
