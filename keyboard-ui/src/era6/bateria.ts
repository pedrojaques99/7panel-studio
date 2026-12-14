/**
 * Bateria da era6: kits (samples sugeridos por peça, o primeiro é o indicado), grooves de 16
 * passos e o sorteio. Puro, sem Tone e sem DOM.
 *
 * Os samples são os `bateria/*` do banco (preparar_banco.py --so-bateria). Cada peça é uma camada
 * de percussão comum, com o padrão escrito na `mascara`: toca, grava e exporta como as outras.
 */
import { MANUAL, N_CAMADAS, PADRAO, SEED, agendarGolpes, derivaVazia, passoS, rng, type ParamsCamada, type Rng, type TipoCamada } from './modelo'
import type { ItemBanco } from './motor'
import type { Preset } from './presets'

export type Peca = 'bumbo' | 'caixa' | 'chimbal' | 'aberto' | 'perc' | 'prato'
// a ordem é gravada no knob `kit` das camadas: estilo novo entra no fim
export const ESTILOS = ['techno', 'postpunk', 'shoegaze', 'deftones', 'molchat', 'radiohead', 'bowery', 'aphex', 'autechre'] as const
export type Estilo = typeof ESTILOS[number]
export const NOME_ESTILO: Record<Estilo, string> = { techno: 'minimal techno', postpunk: 'post-punk', shoegaze: 'shoegaze',
  deftones: 'deftones', molchat: 'molchat doma', radiohead: 'radiohead', bowery: 'bowery electric', aphex: 'aphex twin', autechre: 'autechre' }
export const NOME_PECA: Record<Peca, string> = { bumbo: 'kick', caixa: 'snare', chimbal: 'hat', aberto: 'open hat', perc: 'perc', prato: 'cymbal' }

const ids = (peca: Peca, ...nomes: string[]) => nomes.map(n => `bateria/${peca}-${n}`)

export const KITS: Record<Estilo, Record<Peca, string[]>> = {
  techno: {
    bumbo: ids('bumbo', 'tekno', '909', '808', 'rave'),
    caixa: ids('caixa', 'clap-808', 'aro-oak', 'clap-distress'),
    chimbal: ids('chimbal', 'tiny', '808', 'shorty'),
    aberto: ids('aberto', '808', 'juicy'),
    perc: ids('perc', 'clave-808', 'woodblock', 'conga-808'),
    prato: ids('prato', 'ride-drumtraks'),
  },
  postpunk: {
    bumbo: ids('bumbo', 'drumtraks', 'kof', 'acustico-forte'),
    caixa: ids('caixa', 'drumtraks', 'oldie', 'acustica-esteira'),
    chimbal: ids('chimbal', 'drumtraks', 'acustico', '808'),
    aberto: ids('aberto', 'drumtraks', 'acustico'),
    perc: ids('perc', 'tom-drumtraks', 'pandeirola', 'tom-baixo'),
    prato: ids('prato', 'ride-drumtraks', 'crash'),
  },
  shoegaze: {
    bumbo: ids('bumbo', 'acustico', 'gretsch', 'acustico-forte'),
    caixa: ids('caixa', 'acustica', 'baroes', 'acustica-seca'),
    chimbal: ids('chimbal', 'acustico', 'gretsch'),
    aberto: ids('aberto', 'gretsch', 'acustico'),
    perc: ids('perc', 'shaker', 'pandeirola', 'tom-baixo'),
    prato: ids('prato', 'crash', 'suspenso', 'ride-drumtraks'),
  },
  deftones: {
    bumbo: ids('bumbo', 'gretsch', 'acustico-forte', 'kof'),
    caixa: ids('caixa', 'baroes', 'acustica-esteira', 'acustica'),
    chimbal: ids('chimbal', 'gretsch', 'acustico'),
    aberto: ids('aberto', 'gretsch', 'acustico'),
    perc: ids('perc', 'tom-baixo', 'pandeirola'),
    prato: ids('prato', 'crash', 'suspenso'),
  },
  molchat: {
    bumbo: ids('bumbo', 'drumtraks', '808', '909'),
    caixa: ids('caixa', 'drumtraks', 'clap-distress', 'oldie'),
    chimbal: ids('chimbal', 'drumtraks', '808'),
    aberto: ids('aberto', 'drumtraks', '808'),
    perc: ids('perc', 'tom-drumtraks', 'clave-808', 'conga-808'),
    prato: ids('prato', 'ride-drumtraks', 'crash'),
  },
  radiohead: {
    bumbo: ids('bumbo', 'acustico', 'gretsch', '808'),
    caixa: ids('caixa', 'acustica-seca', 'aro-oak', 'acustica'),
    chimbal: ids('chimbal', 'acustico', 'tiny', 'shorty'),
    aberto: ids('aberto', 'acustico', 'juicy'),
    perc: ids('perc', 'shaker', 'woodblock', 'pandeirola'),
    prato: ids('prato', 'ride-drumtraks', 'suspenso'),
  },
  bowery: {
    bumbo: ids('bumbo', '808', 'acustico', 'gretsch'),
    caixa: ids('caixa', 'oldie', 'acustica-seca', 'baroes'),
    chimbal: ids('chimbal', 'gretsch', 'acustico'),
    aberto: ids('aberto', 'gretsch', 'acustico'),
    perc: ids('perc', 'shaker', 'pandeirola', 'conga-808'),
    prato: ids('prato', 'suspenso', 'ride-drumtraks'),
  },
  aphex: {
    bumbo: ids('bumbo', 'rave', '909', 'tekno'),
    caixa: ids('caixa', 'clap-distress', 'clap-808', 'drumtraks'),
    chimbal: ids('chimbal', 'shorty', 'tiny', '808'),
    aberto: ids('aberto', 'juicy', '808'),
    perc: ids('perc', 'woodblock', 'clave-808', 'conga-808'),
    prato: ids('prato', 'ride-drumtraks', 'crash'),
  },
  autechre: {
    bumbo: ids('bumbo', 'tekno', '808', 'kof'),
    caixa: ids('caixa', 'aro-oak', 'clap-distress', 'oldie'),
    chimbal: ids('chimbal', 'tiny', 'shorty', 'drumtraks'),
    aberto: ids('aberto', 'juicy', '808'),
    perc: ids('perc', 'woodblock', 'clave-808', 'tom-drumtraks'),
    prato: ids('prato', 'ride-drumtraks', 'suspenso'),
  },
}

/** Padrões de 16 passos por peça ('x' = golpe). O primeiro é a base; os outros são variação. */
export const PADROES: Record<Estilo, Record<Peca, string[]>> = {
  techno: {
    bumbo: ['x...x...x...x...', 'x...x...x...x..x', 'x...x...x..xx...'],
    caixa: ['....x.......x...', '....x.......x..x', '..........x.....'],
    chimbal: ['..x...x...x...x.', 'x.xxx.xxx.xxx.xx', 'xxxxxxxxxxxxxxxx'],
    aberto: ['..x...x...x...x.', '..x.......x.....'],
    perc: ['...x..x....x..x.', 'x..x..x..x..x...', '.......x..x.....'],
    prato: ['..x...x...x...x.'],
  },
  postpunk: {
    bumbo: ['x.......x.......', 'x.....x.x.......', 'x...x...x...x...', 'x......xx.x.....'],
    caixa: ['....x.......x...', '....x.......x.x.', '....x..x....x...'],
    chimbal: ['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx', 'x.xxx.x.x.xxx.x.'],
    aberto: ['..x...x...x...x.'],
    perc: ['x..x..x.x..x..x.', '..........x.xx.x', 'x.x...x.x.x...x.'],
    prato: ['x...x...x...x...'],
  },
  shoegaze: {
    bumbo: ['x.........x.....', 'x......x..x.....', 'x.x.......x.....'],
    caixa: ['....x.......x...', '........x.......', '....x.......x..x'],
    chimbal: ['x.x.x.x.x.x.x.x.', 'x...x...x...x...'],
    aberto: ['x...x...x...x...'],
    perc: ['x.x.x.x.x.x.x.x.', '..x...x...x...x.'],
    prato: ['x...............', 'x.......x.......'],
  },
  // grooves próprios "à moda de": não são transcrição de música de ninguém
  deftones: {
    bumbo: ['x.x.......x..x..', 'x..x......xx....', 'x.x...x...x.....'],
    caixa: ['....x.......x...', '....x.......x..x', '....x.......x.x.'],
    chimbal: ['x.x.x.x.x.x.x.x.', 'x...x...x...x...', 'x.x.x.x.x.x.x.xx'],
    aberto: ['x...x...x...x...', 'x.x.x.x.x.x.x.x.'],
    perc: ['..........x.x.xx', '......x.......x.'],
    prato: ['x...x...x...x...', 'x...............'],
  },
  molchat: {
    bumbo: ['x...x...x...x...', 'x.......x.x.....', 'x...x...x...x.x.'],
    caixa: ['....x.......x...', '....x.......x.x.', '....x.......x..x'],
    chimbal: ['x.xxx.xxx.xxx.xx', 'xxxxxxxxxxxxxxxx', '..x...x...x...x.'],
    aberto: ['..x...x...x...x.', '......x.......x.'],
    perc: ['x.....x.x.......', '..........x.x.x.'],
    prato: ['x...x...x...x...'],
  },
  radiohead: {
    bumbo: ['x......x..x.....', 'x..x......x..x..', 'x.........xx...x'],
    caixa: ['....x..x.x..x...', '...x.....x..x...', '....x.......x..x'],
    chimbal: ['xxxxxxxxxxxxxxxx', 'x.xx.xx.x.xx.xx.', 'x.x.xx.x.x.xx.x.'],
    aberto: ['......x.......x.', '..........x.....'],
    perc: ['x..x..x...x..x..', '..x.x..x..x.x...'],
    prato: ['x.......x.......'],
  },
  bowery: {
    bumbo: ['x.x.......xx....', 'x.........x..x..', 'x.x....x..x.....'],
    caixa: ['....x.......x...', '....x..x.x..x...', '....x.......x.x.'],
    chimbal: ['x.x.x.x.x.x.x.x.', 'x.x.x.xxx.x.x.x.', '..x...x...x...x.'],
    aberto: ['......x.......x.', '..x.......x.....'],
    perc: ['xxxxxxxxxxxxxxxx', 'x..x..x...x.x...'],
    prato: ['x...............', 'x.......x.......'],
  },
  aphex: {
    bumbo: ['x.x.......x..x..', 'x......xx.x....x', 'x..x..x....x.x..'],
    caixa: ['....x..x.x..x..x', '....x.......x.xx', '.x..x..x....x...'],
    chimbal: ['xxxxxxxxxxxxxxxx', 'xx.xxxxx.xxx.xxx', 'x.xx.xxx.x.xxxxx'],
    aberto: ['..x.......x...x.', '.......x.......x'],
    perc: ['.x...x..x...x.x.', 'x....x.x...x....'],
    prato: ['x.......x.......'],
  },
  autechre: {
    bumbo: ['x....x.....x....', 'x..x.......x..x.', 'x.......x..x...x'],
    caixa: ['.......x.....x..', '....x.....x.....', '..x......x..x...'],
    chimbal: ['x.xx..x.xx..x.x.', '.xx.x..xx.x..x.x', 'xx..x.xx..x.xx..'],
    aberto: ['.....x..........', '.........x....x.'],
    perc: ['.x..x...x.x...x.', '...x....x...xx..'],
    prato: ['x...............'],
  },
}

/** Arranjo em 8 compassos ('x' = a peça toca). O ciclo faz o kit ir e voltar: entrada, corpo e respiro. */
export const FORMAS: Record<Peca, string[]> = {
  bumbo: ['xxxxxxx.', 'xxx.xxx.', 'xxxxxxxx'],
  caixa: ['..xxxxxx', 'xxxxxxx.', '..xxxx.x'],
  chimbal: ['....xxxx', 'xx..xxxx', 'xxxxxxxx'],
  aberto: ['....xxxx', '..xx..xx'],
  perc: ['....xx.x', '..xx..xx'],
  prato: ['x...x...', 'x.......'],
}
/** Compassos que tocam o padrão B: o fim de cada metade, a segunda metade, ou os dois últimos. */
const FORMAS_B = ['...x...x', '....xxxx', '......xx']
export const formaDe = (s: string) => [...s].reduce((m, c, k) => (c === 'x' ? m | (1 << k) : m), 0)

type Clima = { bpm: [number, number]; swing: [number, number]; humano: number; escuro: number; sala: number; wow: number; cauda: number }
export const CLIMA: Record<Estilo, Clima> = {
  // wow baixo: vibrato de fita desafina e amolece o ataque da bateria
  techno: { bpm: [124, 132], swing: [0, 0.25], humano: 0, escuro: 7000, sala: 0.22, wow: 0.08, cauda: 1 },
  postpunk: { bpm: [134, 140], swing: [0, 0], humano: 8, escuro: 6000, sala: 0.3, wow: 0.15, cauda: 1 },
  shoegaze: { bpm: [82, 96], swing: [0, 0.1], humano: 18, escuro: 5000, sala: 0.55, wow: 0.3, cauda: 1.4 },
  // cauda: quanto o estilo alonga o decay das peças
  deftones: { bpm: [72, 90], swing: [0, 0.08], humano: 10, escuro: 8000, sala: 0.4, wow: 0.1, cauda: 1.2 },
  molchat: { bpm: [112, 126], swing: [0, 0], humano: 0, escuro: 4500, sala: 0.45, wow: 0.25, cauda: 1 },
  radiohead: { bpm: [92, 112], swing: [0.05, 0.2], humano: 12, escuro: 6500, sala: 0.32, wow: 0.15, cauda: 1 },
  bowery: { bpm: [72, 88], swing: [0.15, 0.35], humano: 8, escuro: 3800, sala: 0.5, wow: 0.35, cauda: 1.2 },
  aphex: { bpm: [140, 165], swing: [0, 0.12], humano: 0, escuro: 9000, sala: 0.25, wow: 0.1, cauda: 0.7 },
  autechre: { bpm: [100, 124], swing: [0, 0.3], humano: 4, escuro: 8000, sala: 0.3, wow: 0.05, cauda: 0.6 },
}

// mix por peça: bumbo no centro e inteiro; o resto abre no estéreo e pode falhar
const MIX: Record<Peca, Partial<ParamsCamada>> = {
  bumbo: { envio: 0, nivel: -1, lp: 6000, prob: 1, centro: 0, pan: 0, decai: 0.35 },
  caixa: { envio: 0.8, virada: 0.35, nivel: -5, lp: 9000, prob: 1, centro: 0, pan: 0.05, decai: 0.3 },
  chimbal: { envio: 0.3, acento: 0.6, nivel: -11, lp: 12000, prob: 0.92, centro: 0.2, pan: 0.15, decai: 0.08 },
  aberto: { envio: 0.4, nivel: -13, lp: 11000, prob: 0.95, centro: -0.2, pan: 0.15, decai: 0.25 },
  perc: { envio: 0.6, acento: 0.3, virada: 0.15, nivel: -10, lp: 8000, prob: 0.8, centro: -0.35, pan: 0.25, decai: 0.3 },
  prato: { envio: 0.7, nivel: -15, lp: 9000, prob: 1, centro: 0.3, pan: 0.2, decai: 1.6 },
}

export function mascaraDe(padrao: string) {
  let m = MANUAL
  for (let i = 0; i < 16; i++) if (padrao[i] === 'x') m |= 1 << i
  return m
}

export const pecaDe = (itens: ItemBanco[], id: string | null) => (id ? itens.find(i => i.id === id)?.peca as Peca | undefined : undefined)
export const temBateria = (itens: ItemBanco[]) => (['bumbo', 'caixa', 'chimbal'] as Peca[]).every(p => itens.some(i => i.peca === p))

/** Estilo da peça: o gravado no knob `kit`; sessão antiga (sem ele) cai no andamento, entre os três primeiros. */
export function estiloDaCamada(p: Pick<ParamsCamada, 'kit' | 'bpm'>): Estilo {
  const dist = (e: Estilo) => Math.max(CLIMA[e].bpm[0] - p.bpm, p.bpm - CLIMA[e].bpm[1], 0)
  return ESTILOS[(p.kit ?? 0) - 1] ?? ESTILOS.slice(0, 3).reduce((a, b) => (dist(b) < dist(a) ? b : a))
}

// o indicado sai mais que os outros
const pesado = <T,>(xs: T[], r: Rng) => (r() < 0.55 ? xs[0] : xs[Math.floor(r() * xs.length)])

/** Sorteia o groove de uma peça: padrão, nível, cauda e chance. bpm, swing e humanize são do kit. */
export function variarPeca(estilo: Estilo, peca: Peca, r: Rng): Partial<ParamsCamada> {
  const m = MIX[peca]
  // chimbal corrido (16 por compasso) baixa 3 dB: senão cobre o resto
  const padrao = pesado(PADROES[estilo][peca], r)
  const cheio = [...padrao].filter(c => c === 'x').length >= 12 ? -3 : 0
  const outros = PADROES[estilo][peca].filter(x => x !== padrao)
  return {
    ...m,
    kit: ESTILOS.indexOf(estilo) + 1,
    mascaraB: outros.length ? mascaraDe(outros[Math.floor(r() * outros.length)]) : 0,
    formaB: formaDe(pesado(FORMAS_B, r)),
    passos: 16, fatias: 1, forma: formaDe(pesado(FORMAS[peca], r)), pitch: 0, giro: 0, respira: 0,
    pulsos: [...padrao].filter(c => c === 'x').length,
    mascara: mascaraDe(padrao),
    nivel: m.nivel! + cheio + (r() * 3 - 1.5),
    decai: m.decai! * (0.8 + 0.4 * r()) * CLIMA[estilo].cauda,
  }
}

/**
 * Os golpes de um ciclo de 8 compassos, pra mandar a peça como notas pro editor. É o mesmo
 * agendador da mesa (padrão A e B, arranjo, virada, acento, swing); a chance é sorteada uma vez.
 */
export function golpesDoCiclo(p: ParamsCamada, durSample: number, camada: number) {
  const ciclo_s = 8 * 16 * passoS(p.bpm)
  const golpes = agendarGolpes(p, durSample, 0, 0, ciclo_s, rng(SEED + camada))
    .map(g => ({ t: g.t, dur: g.dur / g.rate, vel: Math.min(1, g.ganho) }))
  return { ciclo_s, golpes }
}

/** Onde a bateria entra: nas camadas que já são percussão, depois nas vazias, depois nas texturas. Melodia é a última a ceder. */
function vagas(samples: (string | null)[], tipos: TipoCamada[], n: number) {
  const nota = (i: number) => (tipos[i] === 'percussao' ? 3 : !samples[i] ? 2 : tipos[i] === 'melodia' ? 0 : 1)
  return Array.from({ length: N_CAMADAS }, (_, i) => i)
    .sort((a, b) => nota(b) - nota(a) || b - a)
    .slice(0, n)
    .sort((a, b) => a - b)
}

/**
 * Põe um kit na mesa: bumbo, caixa e uma peça de cima (chimbal na maioria das vezes). Texturas e
 * melodias das outras camadas ficam; só o bpm delas passa a ser o do kit, pra melodia escrita cair junto.
 */
export function comBateria(mesa: Preset, estilo: Estilo, itens: ItemBanco[], r: Rng): Preset {
  const clima = CLIMA[estilo]
  const entre = ([a, b]: [number, number]) => a + (b - a) * r()
  const bpm = Math.round(entre(clima.bpm))
  const swing = entre(clima.swing)
  const existe = new Set(itens.map(i => i.id))
  const topo: Peca = r() < 0.55 ? 'chimbal' : (['aberto', 'perc', 'prato'] as const)[Math.floor(r() * 3)]
  const pecas: Peca[] = ['bumbo', 'caixa', topo]
  const tipos = Array.from({ length: N_CAMADAS }, (_, i) => mesa.tipos?.[i] ?? 'textura')
  const lugares = vagas(mesa.samples, tipos, pecas.length)

  const samples = [...mesa.samples]
  const camadas = mesa.camadas.map(c => ({ ...c, bpm }))
  const derivas = [...mesa.derivas]
  const frases = Array.from({ length: N_CAMADAS }, (_, i) => mesa.frases?.[i] ?? [])
  // percussão que sobrou de antes brigaria com o kit
  tipos.forEach((t, i) => { if (t === 'percussao' && !lugares.includes(i)) { samples[i] = null; tipos[i] = 'textura' } })
  pecas.forEach((peca, k) => {
    const i = lugares[k]
    const lista = KITS[estilo][peca].filter(id => existe.has(id))
    samples[i] = lista.length ? pesado(lista, r) : null
    tipos[i] = 'percussao'
    frases[i] = []
    derivas[i] = derivaVazia()
    camadas[i] = { ...PADRAO, ...variarPeca(estilo, peca, r), bpm, swing, humano: clima.humano }
  })

  return {
    ...mesa,
    nome: NOME_ESTILO[estilo],
    samples, tipos, camadas, derivas, frases,
    mestre: { ...mesa.mestre, escuro: clima.escuro, sala: clima.sala, wow: clima.wow, estalo: Math.min(mesa.mestre.estalo, 12) },
  }
}
