import { describe, expect, it } from 'vitest'
import { MANUAL, MESTRE_PADRAO, N_CAMADAS, PADRAO, agendarGolpes, derivaVazia, padraoPerc, passoS, rng } from './modelo'
import { ESTILOS, KITS, PADROES, CLIMA, comBateria, estiloDaCamada, formaDe, golpesDoCiclo, mascaraDe } from './bateria'
import { sortearMesa, type Preset } from './presets'
import type { ItemBanco } from './motor'

const itens = ESTILOS.flatMap(e => Object.entries(KITS[e]).flatMap(([peca, ids]) =>
  ids.map(id => ({ id, peca, tipo: 'transiente', fonte: 'bateria', dur_s: 1 }) as ItemBanco)))
const mesa: Preset = {
  nome: 'x', fita: null, mestre: MESTRE_PADRAO,
  camadas: Array.from({ length: N_CAMADAS }, () => ({ ...PADRAO })),
  derivas: Array.from({ length: N_CAMADAS }, derivaVazia),
  samples: ['a', 'b', 'c', null, null, null],
}

describe('bateria', () => {
  it('padrões têm 16 passos e a máscara reproduz o desenho', () => {
    for (const e of ESTILOS) for (const lista of Object.values(PADROES[e])) for (const s of lista) {
      expect(s).toHaveLength(16)
      expect(padraoPerc({ ...PADRAO, passos: 16, mascara: mascaraDe(s) })).toEqual([...s].map(c => c === 'x'))
    }
  })

  it('entra nas camadas vazias, mantém as outras e acerta o bpm', () => {
    for (const e of ESTILOS) for (let seed = 0; seed < 20; seed++) {
      const p = comBateria(mesa, e, itens, rng(seed))
      expect(p.samples.slice(0, 3)).toEqual(['a', 'b', 'c'])
      expect(p.tipos!.slice(3)).toEqual(['percussao', 'percussao', 'percussao'])
      expect(p.samples.slice(3).every(Boolean)).toBe(true)
      expect(p.camadas[3].mascara).toBeGreaterThanOrEqual(MANUAL)
      expect(new Set(p.camadas.map(c => c.bpm)).size).toBe(1)
      expect(estiloDaCamada(p.camadas[3])).toBe(e)
      expect(p.camadas[0].bpm).toBeGreaterThanOrEqual(CLIMA[e].bpm[0])
      expect(p.camadas[0].bpm).toBeLessThanOrEqual(CLIMA[e].bpm[1])
    }
  })

  it('com a mesa cheia cede textura, nunca a melodia', () => {
    const cheia: Preset = { ...mesa, samples: ['a', 'b', 'c', 'mel', 'd', 'e'], tipos: ['textura', 'textura', 'textura', 'melodia', 'textura', 'textura'] }
    const p = comBateria(cheia, 'techno', itens, rng(1))
    expect([p.samples[3], p.tipos![3]]).toEqual(['mel', 'melodia'])
  })

  it('trocar de estilo reaproveita as mesmas camadas', () => {
    const a = comBateria(mesa, 'techno', itens, rng(1))
    const b = comBateria(a, 'shoegaze', itens, rng(2))
    expect(b.tipos!.filter(t => t === 'percussao')).toHaveLength(3)
    expect(b.samples.slice(0, 3)).toEqual(['a', 'b', 'c'])
  })

  it('o random geral traz bateria às vezes, sempre com textura e melodia junto', () => {
    const banco = [...itens, { id: 't', tipo: 'textura', fonte: 'iphone', dur_s: 40 }, { id: 'n', tipo: 'tonal', fonte: 'cc0', dur_s: 5 }] as ItemBanco[]
    let com = 0
    for (let seed = 0; seed < 40; seed++) {
      const p = sortearMesa(banco, rng(seed), MESTRE_PADRAO)
      if (p.nome === 'random') continue
      com++
      expect(p.tipos!.filter(t => t === 'percussao')).toHaveLength(3)
      expect(p.tipos).toContain('melodia')
      expect(p.samples.every(Boolean)).toBe(true)
    }
    expect(com).toBeGreaterThan(8)
    expect(com).toBeLessThan(32)
  })

  it('acento enfraquece fora do tempo e a virada só entra no fim do 4º compasso', () => {
    const base = { ...PADRAO, passos: 16, prob: 1, humano: 0, bpm: 120 }
    const ps = passoS(120)
    const g = agendarGolpes({ ...base, mascara: mascaraDe('xxx.............'), acento: 1 }, 1, 0, 0, ps * 3, rng(1))
    expect(g.map(x => x.ganho)).toEqual([0.9, 0.9 * 0.4, 0.9 * 0.65].map(v => expect.closeTo(v, 6)))
    const v = agendarGolpes({ ...base, mascara: mascaraDe(''), virada: 1 }, 1, 0, 0, ps * 64, rng(1))
    expect(v.map(x => Math.round(x.t / ps))).toEqual([60, 61, 62, 63])
  })

  it('o arranjo cala a peça nos compassos desligados', () => {
    const ps = passoS(120)
    const p = { ...PADRAO, passos: 16, prob: 1, humano: 0, bpm: 120, mascara: mascaraDe('x...............'), forma: formaDe('x.x.....') }
    const g = agendarGolpes(p, 1, 0, 0, ps * 16 * 16, rng(1))
    expect(g.map(x => Math.round(x.t / ps / 16))).toEqual([0, 2, 8, 10])
  })

  it('o padrão B toca só nos compassos marcados', () => {
    const ps = passoS(120)
    const p = { ...PADRAO, passos: 16, prob: 1, humano: 0, bpm: 120, mascara: mascaraDe('x...............'), mascaraB: mascaraDe('....x...........'), formaB: formaDe('.x......') }
    const g = agendarGolpes(p, 1, 0, 0, ps * 48, rng(1))
    expect(g.map(x => Math.round(x.t / ps))).toEqual([0, 20, 32])
  })

  it('o ciclo que vai pro editor tem 8 compassos e respeita o arranjo', () => {
    const p = { ...PADRAO, passos: 16, prob: 1, humano: 0, bpm: 120, mascara: mascaraDe('x...x...x...x...'), forma: formaDe('xxxxxxx.') }
    const { ciclo_s, golpes } = golpesDoCiclo(p, 1, 3)
    expect(ciclo_s).toBeCloseTo(16)
    expect(golpes).toHaveLength(28)
    expect(golpes.every(g => g.t < ciclo_s && g.vel > 0 && g.dur > 0)).toBe(true)
  })

  it('swing atrasa só as semicolcheias ímpares', () => {
    const p = { ...PADRAO, mascara: mascaraDe('xxxxxxxxxxxxxxxx'), passos: 16, prob: 1, humano: 0, swing: 1, bpm: 120 }
    const ps = passoS(120)
    const g = agendarGolpes(p, 1, 0, 0, ps * 4, rng(1))
    expect(g.map(x => x.t)).toEqual([0, ps + ps / 3, ps * 2, ps * 3 + ps / 3].map(t => expect.closeTo(t, 6)))
  })
})
