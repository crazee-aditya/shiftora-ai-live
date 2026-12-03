import { NoColorSpace, RepeatWrapping, TextureLoader } from 'three';
import surfaceUrl from '../assets/earth/surface.webp';
import atlasUrl from '../assets/earth/weather-lights.webp';

/** Keep satellite colours and measurement data in their original encoding for the shaders. */
export async function loadEarthImagery(atlasSource = atlasUrl) {
  const loader = new TextureLoader();
  const results = await Promise.allSettled([surfaceUrl, atlasSource].map(url => loader.loadAsync(url)));
  const textures = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  const dispose = () => textures.forEach(texture => texture.dispose());
  if (textures.length !== 2) {
    dispose();
    throw new Error('Earth imagery could not load.');
  }
  for (const texture of textures) {
    texture.wrapS = RepeatWrapping;
    texture.colorSpace = NoColorSpace;
  }
  return { surface: textures[0], atlas: textures[1], dispose };
}
