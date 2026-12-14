/**
 * Ações rápidas pra tocar a mesa como jam: camada nova afinada com o que já soa, e mudanças
 * pequenas na bateria e na melodia (o resto continua igual).
 */
import { alternarPasso, padraoPerc, sortearParams, derivaVazia, PADRAO, type NotaFrase, type ParamsCamada, type Rng, type TipoCamada } from './modelo'

const um = <T,>(xs: readonly T[], r: Rng) => xs[Math.floor(r() * xs.length)]

export function fraseNova(r: Rng): NotaFrase[] {
  const passos = [0, 2, 4, 6, 8, 10, 12, 14].filter(() => r() > 0.55).slice(0, 5)
  return (passos.length ? passos : [0, 8]).map(passo => ({ passo, grau: Math.floor(r() * 6), len: 2 + Math.floor(r() * 3) }))
}

/** Knobs da camada que entra: andamento, tom e escala vêm do que já está tocando. */
export function camadaNova(tipo: TipoCamada, ref: ParamsCamada | null, r: Rng) {
  const base = sortearParams({ ...PADRAO }, r)
  const { bpm, raiz, escala } = ref ?? base
  const params: ParamsCamada = { ...base, bpm, raiz, escala, nivel: tipo === 'melodia' ? -9 : -14 }
  const derivas = derivaVazia()
  for (const p of [um(['pos', 'spray'] as const, r), um(['tam', 'lp'] as const, r)]) derivas[p] = { ligada: true, quanto: 0.3 }
  return { params, derivas, frase: tipo === 'melodia' ? fraseNova(r) : [] }
}

/**
 * Move um golpe fora do tempo forte pra outro lugar (a densidade fica, o chão não sai).
 * Devolve a nova máscara.
 */
export function variarPadrao(p: ParamsCamada, r: Rng): number {
  const pad = padraoPerc(p)
  const fracos = pad.map((_, k) => k).filter(k => k % 4 !== 0)
  const acesos = fracos.filter(k => pad[k])
  const apagados = fracos.filter(k => !pad[k])
  let mascara = p.mascara
  const virar = (k: number) => { mascara = alternarPasso({ ...p, mascara }, k) }
  if (apagados.length) virar(um(apagados, r))
  if (acesos.length) virar(um(acesos, r))
  return mascara
}

/** Mexe numa nota só: sobe ou desce um grau, ou anda dois passos pra um lugar livre. */
export function variarFrase(frase: NotaFrase[], graus: number, r: Rng): NotaFrase[] {
  if (!frase.length) return fraseNova(r)
  const i = Math.floor(r() * frase.length)
  const n = frase[i]
  const passo = (n.passo + (r() < 0.5 ? 2 : 14)) % 16
  const livre = !frase.some(x => x !== n && Math.round(x.passo) === Math.round(passo))
  const sobe = n.grau <= 0 || (n.grau < graus - 1 && r() < 0.5)
  const nova = r() < 0.35 && livre ? { ...n, passo } : { ...n, grau: n.grau + (sobe ? 1 : -1) }
  return frase.map((x, k) => (k === i ? nova : x))
}
