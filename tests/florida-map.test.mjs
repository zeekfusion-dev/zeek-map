import test from 'node:test';
import assert from 'node:assert/strict';
import {FLORIDA_CITIES, FLORIDA_VISITED_COUNTIES, floridaCityMarkers, floridaCountyCollection, floridaCountyMarkers, floridaCountyType, floridaVisitCounts, floridaOutlinePaths} from '../components/florida-map.mjs';

test('Florida city markers include requested places and stay within Florida envelope',()=>{
  assert.equal(new Set(FLORIDA_CITIES.map(city=>city.name)).size,FLORIDA_CITIES.length);
  for(const name of ['Orlando','Tallahassee','Key West','Miami','Tampa','Jacksonville','Pensacola']) assert(FLORIDA_CITIES.some(city=>city.name===name));
  for(const city of FLORIDA_CITIES){assert(city.lat>=24.4&&city.lat<=31);assert(city.lng>=-87.7&&city.lng<=-79.8);}
});
test('Only the seven approved city markers are visited, even without API records',()=>{
  const markers=floridaCityMarkers([{name:'Florida',status:'visited',location:''}]);
  assert.deepEqual(markers.filter(city=>city.status==='visited').map(city=>city.name).sort(),
    ['Fort Lauderdale','Kissimmee','Miami','Orlando','Tallahassee','Tampa','West Palm Beach']);
  assert(markers.filter(city=>city.status==='reference').every(city=>city.entries.length===0));
  assert(markers.filter(city=>city.status==='visited').every(city=>city.entries.length===1));
});
test('Matching records preserve details without granting extra visits or overriding confirmed ones',()=>{
  const markers=floridaCityMarkers([
    {name:'Florida',location:'Orlando, FL',status:'visited',note:'Existing details'},
    {location:'Key West, Florida',status:'upcoming'},
    {location:'West Palm Beach',status:'visited'},
    {location:'Miami',status:'upcoming'},
    {location:'Pensacola',status:'visited'},
    {location:'Broward County',status:'visited'}
  ]);
  assert.equal(markers.find(city=>city.name==='Orlando').entries[0].note,'Existing details');
  assert.equal(markers.find(city=>city.name==='Orlando').entries.length,1);
  assert.equal(markers.find(city=>city.name==='Key West').status,'upcoming');
  assert.equal(markers.find(city=>city.name==='Miami').status,'visited');
  assert.equal(markers.find(city=>city.name==='Pensacola').status,'reference');
  assert.equal(markers.filter(city=>city.status==='visited').length,7);
});
test('County visits use the seven owner-confirmed Census FIPS IDs, with Miami-Dade home',()=>{
  assert.deepEqual(Object.keys(FLORIDA_VISITED_COUNTIES),['12011','12057','12073','12086','12095','12097','12099']);
  const counties=floridaCountyMarkers([
    {id:'12011',name:'Broward County'},{id:12086,name:'Miami-Dade County'},
    {id:'12099',name:'Palm Beach County'},{id:'12097',name:'Osceola County'},
    {id:'12095',name:'Orange County'},{id:'12073',name:'Leon County'},
    {id:'12057',name:'Hillsborough County'},{id:'12001',name:'Alachua County'}
  ],[{location:'Kissimmee',status:'visited'},{location:'Orange County',status:'visited'}, {location:'Alachua County',status:'visited'}]);
  assert.deepEqual(counties.filter(county=>county.isVisited).map(county=>county.id),['12011','12086','12099','12097','12095','12073','12057']);
  assert.equal(counties.find(county=>county.id==='12086').isHome,true);
  assert.equal(floridaCountyType(counties.find(county=>county.id==='12086')),'Home · I live here');
  assert(counties.filter(county=>!county.isVisited).every(county=>county.entries.length===0));
  assert.deepEqual(floridaVisitCounts(),{cities:7,counties:7,total:14});
});
test('Orlando and Kissimmee are separate coordinate anchors with opposite label/button offsets',()=>{
  const orlando=FLORIDA_CITIES.find(city=>city.name==='Orlando');
  const kissimmee=FLORIDA_CITIES.find(city=>city.name==='Kissimmee');
  assert.notEqual(orlando.lat,kissimmee.lat);
  assert.equal(orlando.offset,'east');
  assert.equal(kissimmee.offset,'west');
});
test('County geometry processing selects only the 67 Florida FIPS IDs and fails closed on incomplete data',()=>{
  const geometries=Array.from({length:67},(_,i)=>({id:'12'+String(i*2+1).padStart(3,'0'),properties:{name:'Test '+i}}));
  const topology={objects:{counties:{geometries:[...geometries,{id:'13001'},{id:'01001'}]}}};
  const result=floridaCountyCollection(topology,(source,collection)=>{
    assert.equal(source,topology);
    assert.equal(collection.type,'GeometryCollection');
    return {features:collection.geometries};
  });
  assert.equal(result.length,67);
  assert(result.every(county=>county.placeType==='County'&&county.entries.length===0));
  assert.throws(()=>floridaCountyCollection({objects:{counties:{geometries:[]}}},()=>{}),/67/);
});


test('Florida coastline paths preserve separate outer rings and exclude interior holes',()=>{
  const mainland=[[-87,30],[-81,30],[-80,25],[-87,30]];
  const hole=[[-82,28],[-81,28],[-81,27],[-82,28]];
  const island=[[-82,24.5],[-81.9,24.5],[-81.9,24.6],[-82,24.5]];
  assert.deepEqual(floridaOutlinePaths({geometry:{type:'MultiPolygon',coordinates:[[mainland,hole],[island]]}}),[{points:mainland},{points:island}]);
  assert.deepEqual(floridaOutlinePaths({geometry:{type:'Polygon',coordinates:[mainland,hole]}}),[{points:mainland}]);
  assert.deepEqual(floridaOutlinePaths(null),[]);
});

test('Owner confirmed visit labels remain on the city markers',()=>{
  const markers=floridaCityMarkers([]);
  const kissimmee=markers.find(city=>city.name==='Kissimmee');
  const tampa=markers.find(city=>city.name==='Tampa');
  const fortLauderdale=markers.find(city=>city.name==='Fort Lauderdale');
  assert.equal(kissimmee.note,'Empire X');
  assert.equal(tampa.note,'Gasparilla');
  assert([kissimmee,tampa,fortLauderdale].every(city=>city.status==='visited'));
  assert(fortLauderdale.lat>25.7752274&&fortLauderdale.lat<26.7468466);
});
