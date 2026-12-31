// City point coordinates use U.S. Census TIGERweb 2024 incorporated-place centroids.
// https://tigerweb.geo.census.gov/tigerwebmain/Files/bas26/tigerweb_bas26_incplace_2024_acs24_fl.html
// Remaining reference locations retain their existing approximate city centers.
export const FLORIDA_CITIES = [
  {name:'Pensacola', lat:30.42, lng:-87.22, side:'bottom'},
  {name:'Tallahassee', lat:30.4548171, lng:-84.2523967, side:'top', visited:true},
  {name:'Jacksonville', lat:30.33, lng:-81.66, side:'right'},
  {name:'Gainesville', lat:29.65, lng:-82.32, side:'left', secondary:true},
  {name:'Orlando', lat:28.4770087, lng:-81.3366229, side:'right', offset:'east', visited:true},
  {name:'Kissimmee', lat:28.3040830, lng:-81.4168074, side:'left', offset:'west', visited:true, note:'Empire X'},
  {name:'Tampa', lat:27.95, lng:-82.46, side:'left', visited:true, note:'Gasparilla'},
  {name:'Fort Myers', lat:26.64, lng:-81.87, side:'left', secondary:true},
  {name:'West Palm Beach', lat:26.7468466, lng:-80.1320418, side:'right', visited:true},
  {name:'Fort Lauderdale', lat:26.1224, lng:-80.1373, side:'left', visited:true},
  {name:'Miami', lat:25.7752274, lng:-80.2088142, side:'right', visited:true},
  {name:'Key West', lat:24.56, lng:-81.78, side:'bottom'}
];

// Explicitly confirmed by the map owner. City visits do not imply a county visit.
// County IDs: https://tigerweb.geo.census.gov/tigerwebmain/TIGERweb2020_tabblock_census2020_fl.html
export const FLORIDA_VISITED_COUNTIES = Object.freeze({
  '12011': {name:'Broward County'},
  '12057': {name:'Hillsborough County'},
  '12073': {name:'Leon County'},
  '12086': {name:'Miami-Dade County', home:true},
  '12095': {name:'Orange County'},
  '12097': {name:'Osceola County'},
  '12099': {name:'Palm Beach County'}
});

const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const matchesLocation = (entry,name) => {
  const location=normalize(entry.location);
  const normalizedName=normalize(name);
  return [normalizedName, normalizedName+' fl', normalizedName+' florida'].includes(location);
};

// Keep confirmed visits visible even when the site's live travel records replace
// its initial static content. Do not infer additional visited places from old records.
// Explicit future records are still shown, but cannot hide a confirmed visit.
function markerEntries(stops,name,confirmed,kind) {
  const entries=stops.filter(entry=>matchesLocation(entry,name) &&
    (entry.status==='upcoming'||(confirmed&&entry.status==='visited')));
  if(confirmed&&!entries.some(entry=>entry.status==='visited')){
    entries.unshift({id:'confirmed-florida-'+kind+'-'+normalize(name).replace(/ /g,'-'),location:name,status:'visited'});
  }
  return entries;
}

export function floridaCityMarkers(stops = []) {
  return FLORIDA_CITIES.map(city => {
    const entries=markerEntries(stops,city.name,city.visited===true,'city');
    const status=city.visited?'visited':entries.some(entry=>entry.status==='upcoming')?'upcoming':'reference';
    return {...city,entries,status};
  });
}

// Enrich the independently loaded county geometry by FIPS, never by a city name.
export function floridaCountyMarkers(counties = [], stops = []) {
  return counties.map(county => {
    const id=String(county.id).padStart(5,'0');
    const known=FLORIDA_VISITED_COUNTIES[id];
    const name=known?.name||county.name;
    const entries=markerEntries(stops,name,Boolean(known),'county');
    return {...county,id,name,entries,isVisited:Boolean(known),isHome:known?.home===true,
      isPlanned:!known&&entries.some(entry=>entry.status==='upcoming')};
  });
}

// Counts reflect distinct named places, not travel-record rows or geography inference.
export function floridaVisitCounts() {
  const cities=FLORIDA_CITIES.filter(city=>city.visited).length;
  const counties=Object.keys(FLORIDA_VISITED_COUNTIES).length;
  return {cities,counties,total:cities+counties};
}

export function floridaCountyType(county) {
  return county.isHome?'Home · I live here':county.isVisited?'Visited county':
    county.isPlanned?'Upcoming county':'Florida county';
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
