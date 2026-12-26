import { afterEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
const state = vi.hoisted(() => ({ failGPU: false, disposed: 0, constructed: 0, compiled: 0, uploaded: 0 }));
vi.mock('./cinematic', () => ({ createCinematic: async () => { if (state.failGPU) throw new Error('No adapter'); return { label: 'WebGPU · CINEMATIC' }; } }));
vi.mock('three', async importOriginal => {
  const original = await importOriginal<typeof import('three')>();
  return { ...original, WebGLRenderer: class {
    constructor() { state.constructed++; }
    async compileAsync() { this.compile(); }
    initTexture() { state.uploaded++; }
    setPixelRatio() {} compile() { state.compiled++; } render() {} dispose() { state.disposed++; }
  } };
});
import { createGraphics } from './graphics';
afterEach(() => { vi.unstubAllGlobals(); state.failGPU = false; });
it('uses the requested WebGPU path and falls back honestly when adapter initialisation fails', async () => {
  vi.stubGlobal('window', { devicePixelRatio: 2 });
  const before = state.constructed;
  expect((await createGraphics('cinematic', 'high')).label).toBe('WebGPU · CINEMATIC');
  expect(state.constructed).toBe(before);
  state.failGPU = true;
  const fallback = await createGraphics('cinematic', 'high');
  expect(fallback.label).toBe('WebGL'); expect(fallback.notice).toContain('could not start');
  const uploads = state.uploaded;
  const textures = [new THREE.Texture(), new THREE.Texture()];
  await fallback.prepare(new THREE.Scene(), new THREE.Camera(), Promise.resolve(textures));
  expect(state.compiled).toBeGreaterThan(0);
  expect(state.uploaded).toBe(uploads + textures.length);
  const disposed = state.disposed; fallback.dispose(); expect(state.disposed).toBe(disposed + 1);
});

it('uses the WebGL planetary shaders and preloads Space atlases even when WebGPU is available',async()=>{
  vi.stubGlobal('window',{devicePixelRatio:2});
  const graphics=await createGraphics('cinematic','medium','space');
  expect(graphics.label).toBe('WebGL');
  const uploads=state.uploaded;
  await graphics.prepare(new THREE.Scene(),new THREE.Camera(),Promise.resolve([new THREE.Texture()]));
  expect(state.uploaded).toBe(uploads+1);
  graphics.dispose();
});
