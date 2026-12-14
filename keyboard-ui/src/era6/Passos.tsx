/**
 * Fileira de passos da camada de percussão. Aceso = pulso do padrão; o passo que está soando
 * ganha a borda de accent. Clicar liga/desliga o passo (o padrão vira "à mão"); girar pulses ou
 * rotate volta pro Euclides. Só tokens `--vintage-*`, sem peça do design system.
 */
import { estilo } from './estilo'

export function Passos({ padrao, atual, manual, onAlternar, semRotulo, nome = 'step', titulo = 'click a step to toggle it. Turning pulses or rotate goes back to euclid.', marcados }: {
  padrao: boolean[]; atual: number; manual: boolean; onAlternar: (k: number) => void
  semRotulo?: boolean   // sem o hand/euclid no fim (máquina de bateria, onde tudo é à mão)
  nome?: string         // o que cada célula é (leitor de tela)
  titulo?: string
  marcados?: boolean[]  // células acesas em accent (compassos que tocam o padrão B)
}) {
  return (
    <div onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 3, alignItems: 'center' }}
      title={titulo}>
      {padrao.map((on, k) => (
        <button key={k} type="button" aria-label={`${nome} ${k + 1}`} aria-pressed={on} onClick={() => onAlternar(k)}
          style={{
            flex: 1, height: 14, padding: 0, cursor: 'pointer', minWidth: 0,
            // a cada 4 passos um respiro: dá pra contar o tempo de olho
            marginLeft: k && k % 4 === 0 ? 4 : 0,
            background: on ? ((marcados ? marcados[k] : k === atual) ? 'var(--vintage-accent)' : 'var(--vintage-value)') : 'transparent',
            border: `1px solid ${k === atual ? 'var(--vintage-accent)' : on ? 'var(--vintage-value)' : 'var(--vintage-border)'}`,
            opacity: on || k === atual ? 1 : 0.7,
            outline: marcados && k === atual ? '1px solid var(--vintage-accent)' : 'none', outlineOffset: 2,
          }} />
      ))}
      {!semRotulo && <span style={{ ...estilo.rotulo, fontSize: 9, width: 44, textAlign: 'right', color: manual ? 'var(--vintage-accent)' : 'var(--vintage-text-dim)' }}>
        {manual ? 'hand' : 'euclid'}
      </span>}
    </div>
  )
}
