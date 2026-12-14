/**
 * Uma camada da mesa. Composta com peças do design system (VintageKnob, VintageLed,
 * Popover+Command), sem criar componente base.
 *
 * O que aparece depende do estado (AUDIT-UI-era6.md):
 * - vazia (sem sample): só a linha do cabeçalho, sem knob morto na tela
 * - com sample e sem foco: os 6 knobs essenciais
 * - focada: os 12 knobs. Clicar no cabeçalho da camada foca.
 * Knob com drift ligado aparece sempre: estado escondido parece perda de dado.
 *
 * Botão direito no knob liga o drift (igual ao DronePanel). No pan, o drift é a órbita L↔R.
 * O contador no cabeçalho ensina o gesto, que não tem afordância nativa
 * (EXCEÇÃO ao ruido-scan/ensina-a-usar).
 *
 * Cada tipo (textura, melodia, percussão) tem o próprio jogo de knobs; a percussão ganha a
 * fileira de passos (PLANO-tipos-camada-era6.md).
 */
import { useMemo, useState } from 'react'
import { Dice5, Music2, Orbit, Shuffle, TriangleAlert, X } from 'lucide-react'
import { VintageKnob } from '@/components/ui/vintage-knob'
import { VintageLed } from '@/components/ui/vintage-led'
import { VintageXYPad } from '@/components/ui/vintage-xy-pad'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { FAIXA, ESCALAS, MANUAL, NOMES_NOTA, alternarPasso, alternarCelula, escreverNota, padraoPerc, type Deriva, type NomeParam, type ParamsCamada, type TipoCamada, type NotaFrase } from './modelo'
import { GradeMelodia } from './GradeMelodia'
import type { ItemBanco } from './motor'
import { estilo } from './estilo'
import { SeletorTipo } from './SeletorTipo'
import { Passos } from './Passos'

const KNOBS: Record<TipoCamada, { essenciais: NomeParam[]; avancados: NomeParam[] }> = {
  textura: { essenciais: ['nivel', 'pitch', 'dens', 'tam', 'lp', 'rev'], avancados: ['jitter', 'pan', 'centro', 'respira', 'hp'] },
  ambiente: { essenciais: ['nivel', 'pitch', 'lp', 'centro', 'pan', 'respira'], avancados: [] },
  melodia: { essenciais: ['nivel', 'raiz', 'escala', 'notas', 'salto', 'notaDur'], avancados: ['ataque', 'bpm', 'pitch', 'lp', 'hp', 'centro', 'pan', 'respira'] },
  percussao: { essenciais: ['nivel', 'pulsos', 'passos', 'giro', 'prob', 'decai'], avancados: ['bpm', 'swing', 'fatias', 'humano', 'pitch', 'lp', 'centro', 'pan'] },
}
// melodia escrita: notes/leap/length não valem (quem decide é a grade); o tempo da grade é o bpm
const KNOBS_FRASE = { essenciais: ['nivel', 'raiz', 'escala', 'bpm', 'ataque', 'lp'] as NomeParam[], avancados: ['pitch', 'hp', 'centro', 'pan', 'respira'] as NomeParam[] }
// escolha (raiz, escala, bpm, tamanho do padrão) não anda sozinha: harmonia e tempo mudam só pela mão
const SEM_DRIFT = new Set<NomeParam>(['nivel', 'respira', 'jitter', 'raiz', 'escala', 'bpm', 'passos', 'fatias', 'mascara'])
// o banco etiqueta em PT; a tela fala inglês
const TIPO_EN: Record<string, string> = { textura: 'texture', ruido: 'noise', tonal: 'tonal', transiente: 'transient' }

export function SeletorSample({ itens, atual, onEscolher, vazio = 'choose sample', sugeridos }: {
  itens: ItemBanco[]; atual: string | null; onEscolher: (id: string | null) => void; vazio?: string
  /** ids indicados pra esta peça: aparecem no topo da lista, na ordem dada */
  sugeridos?: string[]
}) {
  const [aberto, setAberto] = useState(false)
  const grupos = useMemo(() => {
    const g = new Map<string, ItemBanco[]>()
    for (const it of itens) g.set(it.fonte, [...(g.get(it.fonte) ?? []), it])
    return [...g.entries()]
  }, [itens])
  const it = itens.find(i => i.id === atual)
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button type="button" onClick={e => e.stopPropagation()}
          style={{ ...estilo.botao(!!atual), minWidth: 0, flex: 1, overflow: 'hidden' }}>
          <Music2 size={12} style={{ flexShrink: 0 }} />
          {it ? (
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {/* na bateria a linha já diz a peça: sobra só o nome do som */}
              {it.peca ? it.id.split('/')[1].slice(it.peca.length + 1)
                : <><span style={{ color: 'var(--vintage-text-muted)' }}>{it.fonte} </span>{it.id.split('/')[1]}</>}
            </span>
          ) : <span style={{ color: 'var(--vintage-text-muted)' }}>{vazio}</span>}
          {it?.licenca.startsWith('⚠') && (
            <TriangleAlert size={11} aria-label="check license before release" style={{ color: 'var(--vintage-meter-yellow)', flexShrink: 0 }} />
          )}
        </button>
      </PopoverTrigger>
      {/* a lista do banco só existe aberta: fechada, montar centenas de itens a cada render travava a mesa */}
      {aberto && <PopoverContent align="start" className="w-96 border-vintage-border bg-vintage-surface-2 p-0 text-vintage-label">
        <Command className="bg-transparent">
          <CommandInput placeholder="search: rain, vhulto, noise, D#" className="text-vintage-label" />
          <CommandList className="max-h-96">
            <CommandEmpty>nothing in the bank</CommandEmpty>
            {atual && (
              <CommandGroup heading="current">
                <CommandItem value="__tirar" onSelect={() => { onEscolher(null); setAberto(false) }}>remove sample</CommandItem>
              </CommandGroup>
            )}
            {!!sugeridos?.length && (
              <CommandGroup heading="suggested">
                {sugeridos.flatMap(id => itens.find(i => i.id === id) ?? []).map(i => (
                  <CommandItem key={i.id} value={`suggested ${i.id}`} onSelect={() => { onEscolher(i.id); setAberto(false) }}>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.id.split('/')[1]}</span>
                    <span style={{ ...estilo.rotulo, fontSize: 9 }}>{i.id === atual ? 'in use' : i.licenca.startsWith('⚠') ? 'check license' : i.licenca}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {grupos.map(([fonte, lista]) => (
              <CommandGroup key={fonte} heading={fonte}>
                {lista.map(i => (
                  <CommandItem key={i.id} value={`${i.id} ${i.tipo} ${TIPO_EN[i.tipo] ?? ''} ${i.nota}`}
                    onSelect={() => { onEscolher(i.id); setAberto(false) }}>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.id.split('/')[1]}</span>
                    <span style={{ ...estilo.rotulo, fontSize: 9, display: 'flex', gap: 8 }}>
                      <span>{TIPO_EN[i.tipo] ?? i.tipo}</span><span>{i.nota}</span><span>{Math.round(i.dur_s)}s</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>}
    </Popover>
  )
}

export function Knob({ p, params, derivas, size, onParam, onDeriva }: {
  p: NomeParam; params: ParamsCamada; derivas: Record<NomeParam, Deriva>; size: number
  onParam: (p: NomeParam, v: number) => void; onDeriva: (p: NomeParam, d: Deriva) => void
}) {
  const f = FAIXA[p]
  const d = derivas[p]
  return (
    <div style={{ display: 'grid', justifyItems: 'center' }}
      onContextMenu={e => { e.preventDefault(); if (!SEM_DRIFT.has(p)) onDeriva(p, { ...d, ligada: !d.ligada }) }}>
      <VintageKnob label={f.rotulo} min={f.min} max={f.max} log={f.log} value={params[p] ?? 0} size={size} fmt={f.fmt}
        accent={d?.ligada ? 'var(--vintage-accent)' : 'var(--vintage-value)'} onChange={v => onParam(p, v)} />
      <span style={{
        width: 5, height: 5, borderRadius: 5, marginTop: 2,
        background: d?.ligada ? 'var(--vintage-accent)' : 'transparent',
        boxShadow: d?.ligada ? '0 0 6px var(--vintage-accent-glow)' : 'none',
      }} />
    </div>
  )
}

export function FaixaCamada({ indice, tipo, params, derivas, sample, itens, focada, piscando, passoAtual, mudo, solo, onMudo, onSolo, onLimpar, onTipo, onParam, onDeriva, onSample, onFocar, onSortear, onAleatorio, onDriftAleatorio, onLimparDrift,
  frase, passoFrase, gravandoFrase, encaixe, onEncaixe, onFrase, onRecFrase, onPrevia, onSegurar, onSegurarCromatico }: {
  indice: number
  tipo: TipoCamada
  passoAtual?: number
  mudo?: boolean
  solo?: boolean
  onMudo?: () => void
  onSolo?: () => void
  onLimpar?: () => void
  onTipo: (t: TipoCamada) => void
  frase?: NotaFrase[]
  passoFrase?: number
  gravandoFrase?: boolean
  encaixe?: boolean
  onEncaixe?: () => void
  onFrase?: (f: NotaFrase[]) => void
  onRecFrase?: () => void
  onPrevia?: (grau: number) => void
  onSegurar?: (grau: number) => () => void
  onSegurarCromatico?: (semitom: number) => () => void
  params: ParamsCamada
  derivas: Record<NomeParam, Deriva>
  sample: string | null
  itens: ItemBanco[]
  focada: boolean
  piscando: boolean
  onParam: (p: NomeParam, v: number) => void
  onDeriva: (p: NomeParam, d: Deriva) => void
  onSample: (id: string | null) => void
  onFocar: () => void
  onSortear: () => void
  onAleatorio: () => void
  onDriftAleatorio?: () => void
  onLimparDrift?: () => void
}) {
  const [mais, setMais] = useState(false)
  const wide = tipo === 'melodia' || tipo === 'percussao'
  const fraseSegura = frase ?? []
  const { essenciais, avancados } = tipo === 'melodia' && fraseSegura.length ? KNOBS_FRASE : (KNOBS[tipo] ?? KNOBS.textura)
  const drifts = [...essenciais, ...avancados].filter(p => derivas[p]?.ligada)
  const resumo = tipo === 'melodia' ? `${NOMES_NOTA[params.raiz % 12]} ${ESCALAS[params.escala]?.nome ?? ''}`
    : tipo === 'percussao' ? `${Math.round(params.bpm)} bpm` : null
  const knobsWide = focada ? [...essenciais, ...avancados.filter(p => !essenciais.includes(p))] : essenciais
  const knobsCompacta = mais ? [...essenciais, ...avancados] : essenciais

  return (
    <section onClick={onFocar} aria-current={focada || undefined}
      style={{
        ...estilo.painel,
        gridColumn: wide ? '1 / -1' : undefined,
        borderColor: focada ? 'var(--vintage-accent)' : 'var(--vintage-border)',
        padding: wide ? 10 : 7,
        gap: wide ? 8 : 5,
        minWidth: 0,
        height: wide ? undefined : '100%',
        cursor: focada ? 'default' : 'pointer',
      }}>
      {/* Topo: em wide fica numa linha só; na tira compacta quebra em tipo + sample */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: wide ? 'nowrap' : 'wrap' }}>
        <VintageLed color="orange" size="sm" active={piscando} />
        <span style={{ ...estilo.rotulo, fontSize: 10, color: focada ? 'var(--vintage-accent)' : 'var(--vintage-value)' }}>
          {indice + 1}
        </span>
        {wide && <SeletorTipo tipo={tipo} onTipo={onTipo} />}
        {wide && <SeletorSample itens={itens} atual={sample} onEscolher={onSample} />}
        {resumo && <span style={{ ...estilo.rotulo, fontSize: 9, color: 'var(--vintage-text-muted)', whiteSpace: 'nowrap' }}>{resumo}</span>}
        <span style={{ flex: 1 }} />
        {sample && (
          <>
            <button type="button" onClick={e => { e.stopPropagation(); onMudo?.() }}
              aria-pressed={!!mudo} title="mute layer"
              style={{ ...estilo.botao(!!mudo), padding: '1px 5px', fontSize: 9, color: mudo ? 'var(--vintage-meter-red)' : undefined }}>
              M
            </button>
            <button type="button" onClick={e => { e.stopPropagation(); onSolo?.() }}
              aria-pressed={!!solo} title="solo layer"
              style={{ ...estilo.botao(!!solo), padding: '1px 5px', fontSize: 9, color: solo ? 'var(--vintage-accent)' : undefined }}>
              S
            </button>
            {wide && (
              <button type="button"
                title="click: generative granular drift (3–5 knobs) · right-click: clear drifts"
                aria-label="generative drift"
                onClick={e => { e.stopPropagation(); onDriftAleatorio?.() }}
                onContextMenu={e => { e.preventDefault(); e.stopPropagation(); onLimparDrift?.() }}
                style={{ ...estilo.botao(drifts.length > 0), padding: '2px 7px', fontSize: 9, gap: 4, color: drifts.length ? 'var(--vintage-accent)' : 'var(--vintage-text-dim)' }}>
                <Orbit size={11} /> {drifts.length ? `${drifts.length} drift` : 'drift'}
              </button>
            )}
          </>
        )}
        {wide && (
          <>
            <button type="button" className="era6-foco" aria-label="random sample"
              title="random sample for this layer type"
              onClick={e => { e.stopPropagation(); onSortear() }} style={{ ...estilo.botaoIcone(), padding: 2 }}><Dice5 size={13} /></button>
            {sample && (
              <button type="button" className="era6-foco" title="randomize knobs" aria-label="randomize knobs"
                onClick={e => { e.stopPropagation(); onAleatorio() }} style={{ ...estilo.botaoIcone(), padding: 2 }}><Shuffle size={13} /></button>
            )}
          </>
        )}
        <button type="button" className="era6-foco" title="close layer" aria-label="close layer"
          onClick={e => { e.stopPropagation(); onLimpar?.() }} style={{ ...estilo.botaoIcone(), padding: 2 }}><X size={12} /></button>
      </div>

      {!wide && (
        <>
          <div onClick={e => e.stopPropagation()} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
            <SeletorTipo tipo={tipo} onTipo={onTipo} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button type="button" className="era6-foco" aria-label="random sample"
                title="random sample"
                onClick={e => { e.stopPropagation(); onSortear() }} style={{ ...estilo.botaoIcone(), padding: 2 }}><Dice5 size={12} /></button>
              {sample && (
                <button type="button" className="era6-foco" title="randomize knobs" aria-label="randomize knobs"
                  onClick={e => { e.stopPropagation(); onAleatorio() }} style={{ ...estilo.botaoIcone(), padding: 2 }}><Shuffle size={12} /></button>
              )}
            </div>
          </div>
          <SeletorSample itens={itens} atual={sample} onEscolher={onSample} />
        </>
      )}

      {sample && wide && (
        <div onClick={e => e.stopPropagation()} style={{ display: 'grid', gap: 10 }}>
          {tipo === 'melodia' && onFrase && onRecFrase && onEncaixe && onPrevia && (
            <GradeMelodia frase={fraseSegura} raiz={params.raiz} escala={params.escala} atual={passoFrase ?? -1} gravando={!!gravandoFrase} encaixe={!!encaixe} onEncaixe={onEncaixe}
              onAlternar={(k, g) => onFrase(alternarCelula(fraseSegura, k, g))}
              onEscrever={(k, g, len) => onFrase(escreverNota(fraseSegura, k, g, len))}
              onLimpar={() => onFrase([])} onSubstituir={onFrase} onRec={onRecFrase} onPrevia={onPrevia} onSegurar={onSegurar} onSegurarCromatico={onSegurarCromatico} onFocar={onFocar} />
          )}
          {tipo === 'percussao' && (
            <Passos padrao={padraoPerc(params)} atual={passoAtual ?? -1} manual={params.mascara >= MANUAL}
              onAlternar={k => onParam('mascara', alternarPasso(params, k))} />
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '104px minmax(0, 1fr)', gap: 12, alignItems: 'center' }}>
            <VintageXYPad size={100} value={{ x: params.pos, y: params.spray }} labelX="pos" labelY="spray"
              onChange={(x, y) => { onParam('pos', x); onParam('spray', y) }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px', alignItems: 'center' }}>
              {knobsWide.map(p => (
                <Knob key={p} p={p} params={params} derivas={derivas} size={42} onParam={onParam} onDeriva={onDeriva} />
              ))}
            </div>
          </div>
        </div>
      )}

      {sample && !wide && (
        <div onClick={e => e.stopPropagation()} style={{ display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button"
              title="click: generative granular drift (3–5 knobs) · right-click: clear drifts"
              aria-label="generative drift"
              onClick={e => { e.stopPropagation(); onDriftAleatorio?.() }}
              onContextMenu={e => { e.preventDefault(); e.stopPropagation(); onLimparDrift?.() }}
              style={{
                ...estilo.botao(drifts.length > 0),
                flex: 1, justifyContent: 'center', padding: '2px 6px', fontSize: 9, gap: 4,
                color: drifts.length ? 'var(--vintage-accent)' : 'var(--vintage-text-dim)',
              }}>
              <Orbit size={11} /> {drifts.length ? `${drifts.length} drift` : 'drift'}
            </button>
            {avancados.length > 0 && (
              <button type="button" onClick={e => { e.stopPropagation(); setMais(m => !m) }}
                aria-expanded={mais} title="more knobs"
                style={{ ...estilo.botao(mais), padding: '2px 7px', fontSize: 9 }}>
                {mais ? 'less' : 'more'}
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '8px 16px' }}>
            {tipo !== 'ambiente' && (
              <VintageXYPad size={104} value={{ x: params.pos, y: params.spray }} labelX="pos" labelY="spray"
                onChange={(x, y) => { onParam('pos', x); onParam('spray', y) }} />
            )}
            <div style={{ flex: '1 1 180px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px 2px', justifyItems: 'center' }}>
              {knobsCompacta.map(p => (
                <Knob key={p} p={p} params={params} derivas={derivas} size={36} onParam={onParam} onDeriva={onDeriva} />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
