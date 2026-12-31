import test from 'node:test';
import assert from 'node:assert/strict';
import {globeProjection,regionCamera} from '../components/globe-viewport.mjs';

test('viewport dimensions remain exactly those measured for desktop and mobile',()=>{
  for(const size of [{width:1920,height:930},{width:390,height:650},{width:844,height:305}]){
    const projection=globeProjection(size);
    assert.equal(projection.width,size.width);
    assert.equal(projection.height,size.height);
    assert.equal(projection.offsetX,0);
    assert.equal(projection.offsetY,0);
  }
});
test('world sphere fills the tighter viewport dimension without clipping',()=>{
  for(const size of [{width:1920,height:930},{width:390,height:650},{width:844,height:305}]){
    const projection=globeProjection(size);
    const angle=Math.tan(projection.fov*Math.PI/360)*Math.min(1,size.width/size.height);
    const distance=1+regionCamera('world',projection).altitude;
    const sphereRatio=1/Math.sqrt(distance**2-1)/angle;
    assert(sphereRatio>.90 && sphereRatio<1, `projected diameter fraction ${sphereRatio}`);
  }
});
test('Florida initial camera stays centered in the state at both viewport sizes',()=>{
  for(const size of [{width:1920,height:930},{width:390,height:650}]){
    const camera=regionCamera('florida',globeProjection(size));
    assert.equal(camera.lat,27.9);
    assert.equal(camera.lng,-83.7);
    assert(camera.altitude>=.28);
  }
});
