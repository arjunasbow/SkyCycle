import type * as T from 'three';
import type { Quality } from '../world';
import { Masonry, villagePaint } from './village-masonry';
import { abbey, gateway, highWatch } from './village-landmarks';
import { fountain, houses, paving } from './village-streets';
import { quay, townTrees } from './village-quay';
import { mineralMaps } from './fortress-stone';

/** Marienfels. The same quay, market place and district silhouettes face both rides. */
export function addVillage(scene: T.Scene, quality: Quality, road: boolean, canopy?: T.Texture,
    palette=villagePaint(quality)): Promise<T.Texture[]> {
  const { material, ready } = palette;
  const monastery = new Masonry(), gate = new Masonry(), watch = new Masonry();
  abbey(monastery);
  gateway(gate);
  highWatch(watch).mesh(scene, quality, 'Marienfels • watch crags');
  monastery.mesh(scene, 'Stift', material);
  gate.mesh(scene, 'Wassertor', material);
  watch.mesh(scene, 'Alte Warte', material);
  const town = new Masonry(), market = new Masonry(), close = new Masonry();
  const shore = new Masonry(), gardens = new Masonry();
  const shade = paving(scene, material);
  houses(town, close, road);
  fountain(market, close);
  quay(shore, close);
  townTrees(scene, gardens, close, shade, quality, canopy);
  gardens.mesh(scene, 'chestnuts and apricots', material, 970);
  shore.mesh(scene, 'steamer landing', material, 960);
  town.mesh(scene, 'river houses', material);
  market.mesh(scene, 'Marktbrunnen', material, 480);
  close.mesh(scene, 'balconies and inn', material, 205, false);
  return Promise.all([ready, mineralMaps(scene)]).then(([atlas, stone]) => [...atlas, ...stone]);
}
