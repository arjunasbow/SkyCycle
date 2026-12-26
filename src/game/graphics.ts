import { daylightGeometry } from './daylight';
import * as THREE from 'three';
import { AdaptiveResolution, graphicsPixelCap, type GraphicsMode } from './graphics-settings';
import type { Quality, Environment } from './world';
import type { AmberRenderer } from './amber/render';
export interface Graphics {
  renderer: THREE.WebGLRenderer | import('three/webgpu').WebGPURenderer;
  label: string;
  notice: string;
  prepare(scene: THREE.Scene, camera: THREE.Camera, textures?: Promise<THREE.Texture[]>): Promise<void>;
  render(scene: THREE.Scene, camera: THREE.Camera, elapsed: number, reduced: boolean, dt: number): void;
  onFailure?(handler: () => void): void;
  dispose(): void;
}
export async function createGraphics(mode: GraphicsMode, quality: Quality, environment: Environment = 'kaleidoscope'): Promise<Graphics> {
  let notice = '';
  // Akhetaten and Starlight Reach use custom GLSL materials throughout.
  const egypt = environment === 'egypt';
  const space = environment === 'space';
  if (!egypt && !space && mode === 'cinematic') {
    try {
      const { createCinematic } = await import('./cinematic');
      return await createCinematic(quality, environment);
    } catch {
      notice = 'WebGPU could not start in this browser. The ride is using WebGL.';
    }
  }
  const renderer = new THREE.WebGLRenderer({ antialias: quality === 'high', powerPreference: 'high-performance', alpha: false });
  const adaptive = new AdaptiveResolution(Math.min(window.devicePixelRatio, graphicsPixelCap(quality)));
  renderer.setPixelRatio(adaptive.ratio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = egypt ? 1.05 : 1.15;
  const sky = environment === 'road' ? new THREE.Mesh(daylightGeometry(), new THREE.MeshBasicMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, vertexColors: true
  })) : undefined;
  let amber: AmberRenderer | undefined;
  return { renderer, label: 'WebGL', notice,
    async prepare(scene, camera, textures) {
      amber = scene.userData.amber;
      if (amber) {
        const atlases = await textures;
        atlases?.forEach(texture => renderer.initTexture(texture));
        await amber.prepare(renderer, camera as THREE.PerspectiveCamera);
        return;
      }
      if (sky) scene.add(sky);
      if (egypt || space || environment === 'kaleidoscope') {
        // Upload scene textures before the clock starts.
        const [, atlases] = await Promise.all([renderer.compileAsync(scene, camera), textures]);
        atlases?.forEach(texture => renderer.initTexture(texture));
      } else renderer.compile(scene, camera);
    },
    render(scene, camera, _elapsed, _reduced, dt) {
      if ((egypt || space || amber || environment === 'kaleidoscope') && adaptive.sample(dt)) renderer.setPixelRatio(adaptive.ratio);
      if (amber) { amber.render(renderer,camera as THREE.PerspectiveCamera,_elapsed,_reduced); return; }
      sky?.position.copy(camera.position);
      renderer.render(scene, camera);
    },
    dispose() { sky?.geometry.dispose(); sky?.material.dispose(); renderer.dispose(); }
  };
}
