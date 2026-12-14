import { describe, expect, it } from 'vitest'
import { hpDoPapel, loudness } from './mixar'

const seno = (amp: number, s = 2, sr = 48000) => Float32Array.from({ length: s * sr }, (_, i) => amp * Math.sin((2 * Math.PI * 997 * i) / sr))

describe('master', () => {
  // referência da BS.1770: seno de 997 Hz a 0 dBFS num canal = −3,01 LUFS
  it('mede o loudness da norma', () => {
    expect(loudness([seno(1)], 48000).integrada).toBeCloseTo(-3.01, 1)
    expect(loudness([seno(1), seno(1)], 48000).integrada).toBeCloseTo(0, 1)
    expect(loudness([seno(0.1)], 48000).maxima).toBeCloseTo(-23.01, 1)
  })

  it('o silêncio não puxa a média pra baixo', () => {
    const x = new Float32Array(48000 * 4)
    x.set(seno(1, 2))
    expect(loudness([x], 48000).integrada).toBeGreaterThan(-4)
  })

  it('com bumbo na mesa o resto sai do grave', () => {
    expect(hpDoPapel('textura', true)).toBeGreaterThan(hpDoPapel('textura', false))
    expect(hpDoPapel('bumbo', true)).toBe(20)
  })
})
