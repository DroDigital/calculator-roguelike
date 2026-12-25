import { beforeAll, describe, expect, it } from 'vitest';

/** Just enough of an AudioContext to see where the volumes end up. */
class Param { value = 1; setTargetAtTime(v: number) { this.value = v; } }
const gains: { gain: Param; connect: () => void }[] = [];
class FakeAudio {
  state = 'running'; currentTime = 0; sampleRate = 8; destination = {};
  createDynamicsCompressor() { return { threshold: new Param(), ratio: new Param(), connect() {} }; }
  createGain() { const g = { gain: new Param(), connect() {} }; gains.push(g); return g; }
  createBuffer() { return { getChannelData: () => new Float32Array(8) }; }
}

describe('volume', () => {
  let state: typeof import('../src/ui/state.ts');
  beforeAll(async () => {
    Object.assign(globalThis, { AudioContext: FakeAudio });
    state = await import('../src/ui/state.ts');
    const { wake } = await import('../src/ui/sound.ts');
    wake();
  });
  it('starts from the saved settings', () => {
    expect(gains[0]!.gain.value).toBeGreaterThan(0);
    expect(gains[1]!.gain.value).toBeGreaterThan(0);
  });
  it('follows the sliders while the game runs', () => {
    state.set({ sound: 0, music: 0 });
    expect(gains.map((g) => g.gain.value)).toEqual([0, 0]);
    state.set({ sound: 1, music: 0.5 });
    expect(gains[0]!.gain.value).toBeCloseTo(0.9);
    expect(gains[1]!.gain.value).toBeGreaterThan(0);
  });
});
