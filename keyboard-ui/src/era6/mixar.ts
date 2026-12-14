/**
 * Master da mesa: cada camada é renderizada sozinha, medida em LUFS (ITU-R BS.1770) e levada ao
 * volume do seu papel; um passa-altas abre espaço pro bumbo; no fim o volume geral é acertado
 * na mistura inteira. Parte sempre da mesma medição, então apertar duas vezes dá o mesmo resultado.
 */
import { MANUAL, derivaVazia, passoS, type NotaFrase, type ParamsCamada, type ParamsMestre, type TipoCamada } from './modelo'
import { renderOffline, type ItemBanco } from './motor'
import type { Peca } from './bateria'

// filtros K da BS.1770 (coeficientes publicados pra 48 kHz): realce de agudos e corte de subgrave
const K1 = { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585] }
const K2 = { b: [1, -2, 1], a: [-1.99004745483398, 0.99007225036621] }

function filtrar(x: Float32Array, { b, a }: typeof K1) {
  const y = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v
    y[i] = v
  }
  return y
}

const lufsDe = (potencia: number) => -0.691 + 10 * Math.log10(potencia + 1e-20)

/** `integrada` (com os portões da norma) e `maxima` (a janela de 400 ms mais forte), em LUFS. */
export function loudness(canais: Float32Array[], sr: number) {
  const k = canais.map(c => filtrar(filtrar(c, K1), K2))
  const janela = Math.round(0.4 * sr), salto = Math.round(0.1 * sr)
  const blocos: number[] = []
  for (let ini = 0; ini + janela <= k[0].length; ini += salto) {
    let p = 0
    for (const c of k) { let s = 0; for (let i = ini; i < ini + janela; i++) s += c[i] * c[i]; p += s / janela }
    blocos.push(p)
  }
  const media = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
  const audiveis = blocos.filter(p => lufsDe(p) > -70)
  const corte = lufsDe(media(audiveis)) - 10
  return {
    integrada: lufsDe(media(audiveis.filter(p => lufsDe(p) > corte))),
    maxima: lufsDe(Math.max(0, ...blocos)),
  }
}

export type Papel = Peca | TipoCamada
/** Volume de cada papel. Golpe é medido pela janela mais forte; som sustentado, pela média. */
export const ALVO_LUFS: Record<Papel, number> = {
  bumbo: -18, caixa: -21, chimbal: -29, aberto: -30, perc: -26, prato: -30,
  textura: -31, ambiente: -33, melodia: -26, percussao: -24,
}
const ALVO_MISTURA = -16
const PICO_DE_MEDIDA = -18   // nível fixo na medição: longe do limitador, e o resultado não depende do knob

/** Passa-altas por papel: com bumbo na mesa, o resto sai do grave dele. */
export function hpDoPapel(papel: Papel, temBumbo: boolean) {
  if (papel === 'bumbo' || papel === 'percussao') return 20
  if (papel === 'caixa') return 90
  if (papel === 'chimbal' || papel === 'aberto' || papel === 'prato') return 300
  if (papel === 'perc') return 140
  if (papel === 'melodia') return temBumbo ? 140 : 80
  return temBumbo ? 180 : 40
}

export type Mesa = {
  camadas: ParamsCamada[]; samples: (string | null)[]; tipos: TipoCamada[]; frases: NotaFrase[][]; mestre: ParamsMestre
}

async function renderizar(m: Mesa, itens: ItemBanco[], quais: number[], dur_s: number) {
  const samples = m.samples.map((s, i) => (quais.includes(i) ? s : null))
  const usados = samples.filter((s): s is string => !!s)
  const buf = await renderOffline({
    seed: 7, dur_s, eventos: [], samples: usados,
    inicial: {
      camadas: m.camadas, derivas: m.camadas.map(derivaVazia), samples, tipos: m.tipos, frases: m.frases,
      mestre: m.mestre, fita: null, desvios: m.camadas.map(() => ({})),
    },
  }, itens, 48000, undefined, false)
  const canais = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c))
  let pico = 0
  for (const c of canais) for (let i = 0; i < c.length; i++) pico = Math.max(pico, Math.abs(c[i]))
  return { ...loudness(canais, buf.sampleRate), pico: 20 * Math.log10(pico + 1e-12) }
}

/**
 * Devolve o que mudar: knobs por camada e no mestre. `pecas[i]` é a peça de bateria da camada.
 * Camada muda ou sem sample fica como está.
 */
export async function masterizar(mesa: Mesa, itens: ItemBanco[], pecas: (Peca | undefined)[], quais: number[],
  faixa: { nivel: [number, number]; volume: [number, number] }) {
  const prende = (v: number, [a, b]: [number, number]) => Math.min(b, Math.max(a, v))
  const papel = (i: number): Papel => pecas[i] ?? mesa.tipos[i]
  const temBumbo = quais.some(i => papel(i) === 'bumbo')
  const mestre: ParamsMestre = { ...mesa.mestre, estalo: 0, chiado: -80, link: 0 }
  // medição sem o que muda com o tempo: chance cheia, todos os compassos, sem respiração
  const paraMedir = mesa.camadas.map((c, i) => ({
    ...c, hp: hpDoPapel(papel(i), temBumbo), nivel: PICO_DE_MEDIDA, respira: 0, prob: 1, forma: 255, humano: 0,
    mascara: c.mascara >= MANUAL || !pecas[i] ? c.mascara : 0,
  }))
  const camadas: Partial<ParamsCamada>[] = mesa.camadas.map(() => ({}))
  for (const i of quais) {
    const golpe = mesa.tipos[i] === 'percussao'
    const dur = golpe ? Math.min(8, 2 * 16 * passoS(mesa.camadas[i].bpm)) : 7
    const m = await renderizar({ ...mesa, camadas: paraMedir, mestre: { ...mestre, volume: 0 } }, itens, [i], dur)
    const medido = golpe ? m.maxima : m.integrada
    if (medido < -69) continue   // não soou na janela: não inventa ganho
    camadas[i] = { nivel: Math.round(prende(PICO_DE_MEDIDA + ALVO_LUFS[papel(i)] - medido, faixa.nivel)), hp: paraMedir[i].hp }
  }

  // mistura inteira já nivelada: acerta o volume geral
  const escuro = temBumbo ? Math.max(mesa.mestre.escuro, 5000) : mesa.mestre.escuro
  const final = mesa.camadas.map((c, i) => ({ ...c, ...camadas[i] }))
  const bumbo = quais.find(i => papel(i) === 'bumbo')
  const dur = bumbo === undefined ? 12 : Math.min(10, 4 * 16 * passoS(mesa.camadas[bumbo].bpm))
  const tudo = await renderizar({ ...mesa, camadas: final, mestre: { ...mestre, escuro, volume: -6 } }, itens, quais, dur)
  const volume = tudo.integrada < -69 ? mesa.mestre.volume
    // até 3 dB do pico ficam por conta do limitador: sem isso um golpe solto segura o volume inteiro
    : prende(-6 + Math.min(ALVO_MISTURA - tudo.integrada, 1.5 - tudo.pico), faixa.volume)
  return { camadas, mestre: { escuro, volume: Math.round(volume * 10) / 10 } }
}
