/**
 * Máquina de bateria da era6: uma linha baixa por peça (sample com as sugestões do estilo, 16
 * passos, mute/solo/dado). Os knobs ficam embaixo, em blocos: kit inteiro, peça selecionada, Euclides.
 * Composta com o que a mesa já tem: Passos, SeletorSample, Knob e PainelRecolhivel.
 */
import { useState } from 'react'
import { ChevronDown, Dice5, Shuffle, X } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { FAIXA, MANUAL, alternarPasso, padraoPerc, type Deriva, type NomeParam, type ParamsCamada } from './modelo'
import type { ItemBanco } from './motor'
import { ESTILOS, KITS, NOME_ESTILO, NOME_PECA, estiloDaCamada, mascaraDe, pecaDe, temBateria, type Estilo } from './bateria'
import { Passos } from './Passos'
import { Knob, SeletorSample } from './FaixaCamada'
import { PainelRecolhivel } from './PainelRecolhivel'
import { estilo } from './estilo'

const DO_KIT: NomeParam[] = ['bpm', 'swing', 'humano']
const DA_PECA: NomeParam[] = ['nivel', 'decai', 'prob', 'acento', 'virada', 'envio', 'pitch', 'hp', 'lp', 'centro', 'pan']
const DO_EUCLIDES: NomeParam[] = ['passos', 'pulsos', 'giro']

export function MaquinaBateria({ itens, linhas, camadas, derivas, samples, passoAtual, compassoAtual, focada, mudos, solo,
  onEstilo, onFocar, onParam, onKit, onDeriva, onSample, onVariar, onTrocarSample, onMudo, onSolo, onLimpar, onFechar }: {
  itens: ItemBanco[]
  linhas: number[]   // camadas de percussão com sample
  camadas: ParamsCamada[]
  derivas: Record<NomeParam, Deriva>[]
  samples: (string | null)[]
  passoAtual: number[]
  compassoAtual: number[]
  focada: number
  mudos: boolean[]
  solo: number | null
  onEstilo: (e: Estilo) => void
  onFocar: (i: number) => void
  onParam: (i: number, p: NomeParam, v: number) => void
  onKit: (p: NomeParam, v: number) => void
  onDeriva: (i: number, p: NomeParam, d: Deriva) => void
  onSample: (i: number, id: string | null) => void
  onVariar: (i: number) => void
  onTrocarSample: (i: number) => void
  onMudo: (i: number) => void
  onSolo: (i: number) => void
  onLimpar: (i: number) => void
  onFechar: () => void   // tira o kit inteiro
}) {
  const pronto = temBateria(itens)
  const [menu, setMenu] = useState(false)
  const [vendoB, setVendoB] = useState<boolean[]>([])   // qual padrão os 16 passos mostram, por camada
  const copiaDeA = (i: number) => mascaraDe(padraoPerc(camadas[i]).map(on => (on ? 'x' : '.')).join(''))
  // compasso: desligado → A → B → desligado
  const ciclarCompasso = (i: number, k: number) => {
    const bit = 1 << k
    const { forma, formaB, mascaraB } = camadas[i]
    if (!(forma & bit)) { onParam(i, 'forma', forma | bit); onParam(i, 'formaB', formaB & ~bit) }
    else if (!(formaB & bit)) { if (!mascaraB) onParam(i, 'mascaraB', copiaDeA(i)); onParam(i, 'formaB', formaB | bit) }
    else { onParam(i, 'forma', forma & ~bit); onParam(i, 'formaB', formaB & ~bit) }
  }
  const atual = linhas.includes(focada) ? focada : linhas[0]
  const estiloAtual = linhas.length ? estiloDaCamada(camadas[linhas[0]]) : null
  const botaoLetra = (ligado: boolean) => ({ ...estilo.botao(ligado), padding: '2px 6px', fontSize: 9 })

  // um bloco de knobs com o nome em cima: dá pra ver o que vale pro kit e o que vale pra peça
  const grupo = (titulo: string, ps: NomeParam[], mudar: (p: NomeParam, v: number) => void, derivar: (p: NomeParam, d: Deriva) => void) => (
    <div style={{ display: 'grid', gap: 6, alignContent: 'start' }}>
      <span style={{ ...estilo.rotulo, fontSize: 9, color: 'var(--vintage-text-muted)' }}>{titulo}</span>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {ps.map(p => (
          <Knob key={p} p={p} params={camadas[atual]} derivas={derivas[atual]} size={36} onParam={mudar} onDeriva={derivar} />
        ))}
      </div>
    </div>
  )

  return (
    <PainelRecolhivel titulo="drums" chave="bateria" rotulos={['shape', 'less']}
      resumo={estiloAtual && <span style={{ ...estilo.rotulo, fontSize: 9, color: 'var(--vintage-accent)' }}>
        {NOME_ESTILO[estiloAtual]} · {Math.round(camadas[linhas[0]].bpm)} bpm
      </span>}
      acoes={
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {!!linhas.length && (
            <button type="button" className="era6-foco" onClick={() => linhas.forEach(onTrocarSample)}
              title="other sounds, same groove" style={{ ...estilo.botao(false), padding: '3px 8px', fontSize: 9, marginRight: 8 }}>
              <Dice5 size={11} /> samples
            </button>
          )}
          {estiloAtual && (
            <button type="button" className="era6-foco" onClick={() => onEstilo(estiloAtual)} title={`another ${NOME_ESTILO[estiloAtual]} groove`}
              style={{ ...estilo.botao(false), padding: '3px 8px', fontSize: 9 }}>
              <Shuffle size={11} /> groove
            </button>
          )}
          <Popover open={menu} onOpenChange={setMenu}>
            <PopoverTrigger asChild>
              <button type="button" className="era6-foco" disabled={!pronto} title={pronto ? 'pick a drum style · uses free layers first, melodies stay' : 'no drum samples in the bank'}
                style={{ ...estilo.botao(menu, !pronto), padding: '3px 8px', fontSize: 9 }}>
                style <ChevronDown size={11} />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-44 border-vintage-border bg-vintage-surface-2 p-1 text-vintage-label">
              <div style={{ display: 'grid', gap: 2 }}>
                {ESTILOS.map(e => (
                  <button key={e} type="button" className="era6-foco" aria-pressed={e === estiloAtual} onClick={() => { setMenu(false); onEstilo(e) }}
                    style={{ ...estilo.botao(e === estiloAtual), padding: '4px 8px', fontSize: 10, justifyContent: 'flex-start' }}>
                    {NOME_ESTILO[e]}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
          <button type="button" className="era6-foco" title="remove the drum kit" aria-label="remove the drum kit" onClick={onFechar}
            style={{ ...estilo.botaoIcone(), padding: 2, marginLeft: 4 }}><X size={12} /></button>
        </div>
      }
      avancado={linhas.length ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 28px' }}>
          {grupo('kit', DO_KIT, onKit, () => {})}
          {grupo(`${NOME_PECA[pecaDe(itens, samples[atual]) ?? 'perc']} · selected`, DA_PECA, (p, v) => onParam(atual, p, v), (p, d) => onDeriva(atual, p, d))}
          {grupo('euclid', DO_EUCLIDES, (p, v) => {
            onParam(atual, p, v)
            if (p !== 'passos') onParam(atual, 'mascara', 0)   // girar pulses/rotate volta pro Euclides
          }, () => {})}
        </div>
      ) : undefined}>
      {!linhas.length && <span style={{ ...estilo.rotulo, color: 'var(--vintage-text-dim)' }}>pick a style to add a kit</span>}
      {linhas.map(i => {
        const peca = pecaDe(itens, samples[i])
        return (
          <div key={i} onClick={() => onFocar(i)} className="grid grid-cols-1 items-center gap-2 md:grid-cols-[210px_18px_minmax(0,1fr)_128px_auto]"
            style={{ borderLeft: `2px solid ${i === atual ? 'var(--vintage-accent)' : 'transparent'}`, paddingLeft: 8, opacity: mudos[i] ? 0.5 : 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span style={{ ...estilo.rotulo, width: 54, flexShrink: 0 }}>{peca ? NOME_PECA[peca] : `layer ${i + 1}`}</span>
              <SeletorSample itens={itens} atual={samples[i]} onEscolher={id => onSample(i, id)}
                sugeridos={peca && KITS[estiloDaCamada(camadas[i])][peca]} />
              <button type="button" className="era6-foco" aria-label={`random sample layer ${i + 1}`} title="another suggested sound for this piece"
                onClick={e => { e.stopPropagation(); onTrocarSample(i) }} style={estilo.botaoIcone()}><Dice5 size={13} /></button>
            </div>
            <button type="button" className="era6-foco" aria-label={`edit pattern ${vendoB[i] ? 'B' : 'A'}, layer ${i + 1}`} title="which pattern the steps show: A or B"
              onClick={e => { e.stopPropagation(); setVendoB(v => { const n = [...v]; n[i] = !n[i]; return n }) }}
              style={{ ...botaoLetra(!!vendoB[i]), padding: '2px 0', justifyContent: 'center', color: vendoB[i] ? 'var(--vintage-accent)' : undefined }}>
              {vendoB[i] ? 'B' : 'A'}
            </button>
            {vendoB[i] ? (
              // B ainda vazio mostra o A: o primeiro clique parte dele
              <Passos semRotulo padrao={padraoPerc({ ...camadas[i], mascara: camadas[i].mascaraB || camadas[i].mascara })} atual={passoAtual[i]} manual
                onAlternar={k => onParam(i, 'mascaraB', alternarPasso({ ...camadas[i], mascara: camadas[i].mascaraB || copiaDeA(i) }, k))} />
            ) : (
              <Passos semRotulo padrao={padraoPerc(camadas[i])} atual={passoAtual[i]} manual={camadas[i].mascara >= MANUAL}
                onAlternar={k => onParam(i, 'mascara', alternarPasso(camadas[i], k))} />
            )}
            {/* arranjo: em quais dos 8 compassos do ciclo a peça entra */}
            <Passos semRotulo nome="bar" titulo="8 bars: click cycles off, pattern A, pattern B (accent)"
              marcados={Array.from({ length: 8 }, (_, k) => ((camadas[i].formaB >> k) & 1) === 1)}
              padrao={Array.from({ length: 8 }, (_, k) => ((camadas[i].forma >> k) & 1) === 1)} atual={compassoAtual[i]} manual
              onAlternar={k => ciclarCompasso(i, k)} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {/* volume à vista pra mixar: trilho nativo fino, a linha continua baixa */}
              <input type="range" className="era6-foco" aria-label={`level layer ${i + 1}`} title={FAIXA.nivel.fmt(camadas[i].nivel)}
                min={FAIXA.nivel.min} max={FAIXA.nivel.max} step={1} value={camadas[i].nivel} onClick={e => e.stopPropagation()}
                onChange={e => onParam(i, 'nivel', Number(e.target.value))} style={{ width: 72, marginRight: 4, accentColor: 'var(--vintage-text-muted)' }} />
              <button type="button" className="era6-foco" aria-pressed={mudos[i]} aria-label="mute" onClick={() => onMudo(i)} style={botaoLetra(mudos[i])}>M</button>
              <button type="button" className="era6-foco" aria-pressed={solo === i} aria-label="solo" onClick={() => onSolo(i)} style={botaoLetra(solo === i)}>S</button>
              <button type="button" className="era6-foco" aria-label="new pattern" title="new pattern for this piece" onClick={() => onVariar(i)} style={estilo.botaoIcone()}><Shuffle size={13} /></button>
              <button type="button" className="era6-foco" aria-label="remove piece" title="remove piece" onClick={() => onLimpar(i)} style={estilo.botaoIcone()}><X size={13} /></button>
            </div>
          </div>
        )
      })}
    </PainelRecolhivel>
  )
}
