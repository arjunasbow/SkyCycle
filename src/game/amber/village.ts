import type * as T from 'three';
import type { Quality } from '../world';
import { Masonry, villagePaint } from './village-masonry';
import { abbey, gateway, highWatch } from './village-landmarks';

/** Marienfels. The same quay, market place and district silhouettes face both rides. */
export function addVillage(scene: T.Scene, quality: Quality, road: boolean): Promise<T.Texture[]> {
  const { material, ready } = villagePaint(quality);
  const monastery = new Masonry(), gate = new Masonry(), watch = new Masonry();
  abbey(monastery);
  gateway(gate);
  highWatch(watch);
  monastery.mesh(scene, 'Stift', material);
  gate.mesh(scene, 'Wassertor', material);
  watch.mesh(scene, 'Alte Warte', material);
  return ready;
}
