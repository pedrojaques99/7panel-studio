import { describe, expect, it } from 'vitest'
import { PADRAO, padraoPerc, rng } from './modelo'
import { mascaraDe } from './bateria'
import { camadaNova, variarFrase, variarPadrao } from './jam'

describe('jam', () => {
  it('camada nova entra no tom e no andamento do que já toca', () => {
    const { params, frase } = camadaNova('melodia', { ...PADRAO, bpm: 128, raiz: 5, escala: 2 }, rng(1))
    expect([params.bpm, params.raiz, params.escala]).toEqual([128, 5, 2])
    expect(frase.length).toBeGreaterThan(0)
  })

  it('variar a bateria muda o padrão sem tirar o tempo forte nem a densidade', () => {
    const p = { ...PADRAO, passos: 16, mascara: mascaraDe('x.x.x.x.x.x.x.x.') }
    const antes = padraoPerc(p)
    for (let s = 1; s < 30; s++) {
      const depois = padraoPerc({ ...p, mascara: variarPadrao(p, rng(s)) })
      expect(depois).not.toEqual(antes)
      expect(depois.filter(Boolean)).toHaveLength(8)
      expect([0, 4, 8, 12].map(k => depois[k])).toEqual([0, 4, 8, 12].map(k => antes[k]))
    }
  })

  it('variar a melodia mexe em uma nota só', () => {
    const frase = [{ passo: 0, grau: 0, len: 2 }, { passo: 8, grau: 4, len: 2 }]
    for (let s = 1; s < 30; s++) {
      const nova = variarFrase(frase, 6, rng(s))
      expect(nova.filter((n, i) => n !== frase[i])).toHaveLength(1)
      expect(nova.every(n => n.grau >= 0 && n.grau < 6 && n.passo >= 0 && n.passo < 16)).toBe(true)
    }
  })
})
