// Produce the first homepage frame from the same maps and camera as globeScene.
// Surface: NASA Blue Marble, distributed in three-globe's earth-blue-marble.jpg.
// Atlas channels: NASA Blue Marble clouds, Black Marble 2016 night lights, and terrain
// elevation from three-globe's earth-topology.png. The portrait uses the first two.
// NASA originals: https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/
// https://science.nasa.gov/resource/blue-marble/ and https://science.nasa.gov/earth/earth-observatory/earth-at-night/
import sharp from 'sharp';
import { Matrix4, Vector3 } from 'three';

const size = 1000;
const texture = async name => sharp(`src/assets/earth/${name}.webp`).removeAlpha().raw().toBuffer({resolveWithObject: true});
const [surface, weather] = await Promise.all([texture('surface'), texture('weather-lights')]);
const pixels = Buffer.alloc(size * size * 4);
const inverse = new Matrix4().makeRotationX(.3)
  .multiply(new Matrix4().makeRotationZ(-16 * Math.PI / 180))
  .multiply(new Matrix4().makeRotationY(-.62)).invert();
const sun = new Vector3(-.58, .65, .49).normalize();
const point = new Vector3();
const mix = (a, b, t) => a + (b-a)*t;
const smooth = (a, b, x) => {
  const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
function sample({data, info}, u, v, channel) {
  const x = Math.floor((u - Math.floor(u)) * info.width);
  const y = Math.min(info.height-1,Math.max(0,Math.floor(v*info.height)));
  return data[(y*info.width+x)*info.channels+channel]/255;
}
for (let row=0; row<size; row++) {
  for (let col=0; col<size; col++) {
    const x = (col+.5)*2/size-1, y = 1-(row+.5)*2/size;
    const radius = Math.hypot(x,y);
    if (radius > 1) continue;
    const z = Math.sqrt(Math.max(0,1-x*x-y*y));
    const daylight = smooth(-.4,.92,x*sun.x+y*sun.y+z*sun.z);
    point.set(x,y,z).applyMatrix4(inverse);
    const u = .5+Math.atan2(point.x,point.z)/(2*Math.PI), v = .5-Math.asin(point.y)/Math.PI;
    const clouds = smooth(.08,.88,sample(weather,u,v,0));
    const shadow = smooth(.1,.9,sample(weather,u-.0022,v-.0028,0));
    const lights = sample(weather,u,v,1)*(1-daylight)*(1-clouds*.7)*.48;
    const rgb = [0,1,2].map(c => sample(surface,u,v,c));
    const luma = rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
    const rim = Math.pow(1-z,3.3)*(.24+daylight*.5);
    const offset = (row*size+col)*4;
    for (let c=0;c<3;c++) {
      const ground = (mix(luma,rgb[c],.78)*[.92,.99,1.02][c]+[.026,.044,.054][c])*(1-.23*shadow);
      const color = mix(ground,[.93,.95,.94][c],clouds*.9)*mix([.28,.34,.42][c],[1.08,1.06,1.02][c],daylight)
        + [.91,.63,.32][c]*lights;
      pixels[offset+c] = Math.round(255*Math.min(1,mix(color,[.57,.74,.80][c],rim)));
    }
    pixels[offset+3] = Math.round(255*Math.min(1,(1-radius)*size));
  }
}
await sharp(pixels,{raw:{width:size,height:size,channels:4}}).webp({quality:88,alphaQuality:95,effort:5}).toFile('public/orbit/daylight.webp');
