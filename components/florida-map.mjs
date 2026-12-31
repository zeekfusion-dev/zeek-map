// Florida reference markers are approximate geographic city centers, not inferred travel history.
export const FLORIDA_CITIES = [
  {name:'Pensacola', lat:30.42, lng:-87.22, side:'bottom'},
  {name:'Tallahassee', lat:30.44, lng:-84.28, side:'top'},
  {name:'Jacksonville', lat:30.33, lng:-81.66, side:'right'},
  {name:'Gainesville', lat:29.65, lng:-82.32, side:'left', secondary:true},
  {name:'Orlando', lat:28.54, lng:-81.38, side:'right'},
  {name:'Tampa', lat:27.95, lng:-82.46, side:'left'},
  {name:'Fort Myers', lat:26.64, lng:-81.87, side:'left', secondary:true},
  {name:'Miami', lat:25.76, lng:-80.19, side:'right'},
  {name:'Key West', lat:24.56, lng:-81.78, side:'bottom'}
];

const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

// Only an explicit city-level location qualifies for a travel status.
export function floridaCityMarkers(stops = []) {
  return FLORIDA_CITIES.map(city => {
    const name=normalize(city.name);
    const entries=stops.filter(entry => {
      const location=normalize(entry.location);
      return [name, name+' fl', name+' florida'].includes(location);
    });
    const status=entries.some(entry=>entry.status==='upcoming')?'upcoming':
      entries.some(entry=>entry.status==='visited')?'visited':'reference';
    return {...city,entries,status};
  });
}

// The us-atlas@3 counties-10m source uses five-digit Census FIPS IDs.
// Preserve the topology's transform and arcs, but materialize only Florida's counties.
export function floridaCountyCollection(topology, convert) {
  const counties=topology?.objects?.counties?.geometries;
  if(!Array.isArray(counties)) throw new Error('Missing county geometry collection');
  const geometries=counties.filter(item=>String(item.id).padStart(5,'0').startsWith('12'));
  if(geometries.length!==67) throw new Error('Expected 67 Florida counties, got '+geometries.length);
  return convert(topology,{type:'GeometryCollection',geometries}).features.map(item=>({
    ...item,name:(item.properties?.name || 'Florida')+' County',placeType:'County',entries:[]
  }));
}


// The Census state geometry traces the external boundary independently of
// county lines; retain each island as its own ring, with no artificial joins.
export function floridaOutlinePaths(state) {
  const geometry=state?.geometry;
  const polygons=geometry?.type==='Polygon' ? [geometry.coordinates] :
    geometry?.type==='MultiPolygon' ? geometry.coordinates : [];
  return polygons.flatMap(polygon=>{
    const outer=polygon?.[0];
    if(!Array.isArray(outer)||outer.length<4)return [];
    return [{points:outer}];
  });
}
