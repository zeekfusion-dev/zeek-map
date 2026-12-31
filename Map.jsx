import TravelVotes from './components/TravelVotes';
import {translate as tr} from './localization/language.mjs';
import {globeProjection, regionCamera} from './components/globe-viewport.mjs';
import {floridaCountyCollection, floridaCountyMarkers, floridaCountyType, floridaCityMarkers, floridaVisitCounts, floridaOutlinePaths} from './components/florida-map.mjs';
import {SiKick} from 'react-icons/si';
import {FaInstagram,FaYoutube,FaXTwitter,FaTiktok,FaTwitch} from 'react-icons/fa6';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import './pages/Map.css';
import useSiteContent from './components/useSiteContent';
import Globe from "react-globe.gl";
import { feature } from "topojson-client";

const US_STATE_NAMES = {
  "01": "Alabama",
  "02": "Alaska",
  "04": "Arizona",
  "05": "Arkansas",
  "06": "California",
  "08": "Colorado",
  "09": "Connecticut",
  "10": "Delaware",
  "11": "District of Columbia",
  "12": "Florida",
  "13": "Georgia",
  "15": "Hawaii",
  "16": "Idaho",
  "17": "Illinois",
  "18": "Indiana",
  "19": "Iowa",
  "20": "Kansas",
  "21": "Kentucky",
  "22": "Louisiana",
  "23": "Maine",
  "24": "Maryland",
  "25": "Massachusetts",
  "26": "Michigan",
  "27": "Minnesota",
  "28": "Mississippi",
  "29": "Missouri",
  "30": "Montana",
  "31": "Nebraska",
  "32": "Nevada",
  "33": "New Hampshire",
  "34": "New Jersey",
  "35": "New Mexico",
  "36": "New York",
  "37": "North Carolina",
  "38": "North Dakota",
  "39": "Ohio",
  "40": "Oklahoma",
  "41": "Oregon",
  "42": "Pennsylvania",
  "44": "Rhode Island",
  "45": "South Carolina",
  "46": "South Dakota",
  "47": "Tennessee",
  "48": "Texas",
  "49": "Utah",
  "50": "Vermont",
  "51": "Virginia",
  "53": "Washington",
  "54": "West Virginia",
  "55": "Wisconsin",
  "56": "Wyoming"
};

function getWorldRegion(countryName) {
  const regionMap = {
    "United States of America": "Americas",
    Canada: "Americas",
    Mexico: "Americas",
    Brazil: "Americas",
    Argentina: "Americas",
    Colombia: "Americas",
    Peru: "Americas",
    Chile: "Americas",
    Austria: "Europe",
    Germany: "Europe",
    Italy: "Europe",
    Spain: "Europe",
    France: "Europe",
    Portugal: "Europe",
    Netherlands: "Europe",
    Belgium: "Europe",
    Switzerland: "Europe",
    "United Kingdom": "Europe",
    Ireland: "Europe",
    Czechia: "Europe",
    Japan: "Asia",
    China: "Asia",
    India: "Asia",
    Thailand: "Asia",
    Vietnam: "Asia",
    "South Korea": "Asia",
    Indonesia: "Asia",
    Philippines: "Asia",
    Australia: "Oceania",
    "New Zealand": "Oceania",
    Egypt: "Africa",
    Morocco: "Africa",
    "South Africa": "Africa",
    UAE: "Middle East",
    Israel: "Middle East",
    Turkey: "Middle East",
    Saudi: "Middle East"
  };

  return regionMap[countryName] || "World";
}

function getUsaRegion(stateName) {
  const west = new Set([
    "Alaska",
    "Arizona",
    "California",
    "Colorado",
    "Hawaii",
    "Idaho",
    "Montana",
    "Nevada",
    "New Mexico",
    "Oregon",
    "Utah",
    "Washington",
    "Wyoming"
  ]);

  const south = new Set([
    "Alabama",
    "Arkansas",
    "Delaware",
    "Florida",
    "Georgia",
    "Kentucky",
    "Louisiana",
    "Maryland",
    "Mississippi",
    "North Carolina",
    "Oklahoma",
    "South Carolina",
    "Tennessee",
    "Texas",
    "Virginia",
    "West Virginia",
    "District of Columbia"
  ]);

  const midwest = new Set([
    "Illinois",
    "Indiana",
    "Iowa",
    "Kansas",
    "Michigan",
    "Minnesota",
    "Missouri",
    "Nebraska",
    "North Dakota",
    "Ohio",
    "South Dakota",
    "Wisconsin"
  ]);

  const northeast = new Set([
    "Connecticut",
    "Maine",
    "Massachusetts",
    "New Hampshire",
    "New Jersey",
    "New York",
    "Pennsylvania",
    "Rhode Island",
    "Vermont"
  ]);

  if (west.has(stateName)) return "West";
  if (south.has(stateName)) return "South";
  if (midwest.has(stateName)) return "Midwest";
  if (northeast.has(stateName)) return "Northeast";
  return "USA";
}

export default function TravelMap() {
  const globeRef = useRef();

  const mapRoot=useRef(null);
  const [mapSize,setMapSize]=useState({width:1,height:1});
  const [globeReady,setGlobeReady]=useState(0);
  const cameraView=useRef(null);
  useLayoutEffect(()=>{const el=mapRoot.current;if(!el)return;let frame;
    const measure=()=>{const r=el.getBoundingClientRect();setMapSize(old=>{const next={width:Math.round(r.width),height:Math.round(r.height)};return Object.keys(next).every(k=>next[k]===old[k])?old:next;})};
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure)};const observer=new ResizeObserver(schedule);observer.observe(el);const header=document.querySelector('.site-header-shell');if(header)observer.observe(header);window.addEventListener('resize',schedule);measure();return()=>{observer.disconnect();cancelAnimationFrame(frame);window.removeEventListener('resize',schedule)};
  },[]);
  const [screen, setScreen] = useState({
    width: typeof window !== "undefined" ? window.innerWidth : 1200,
    height: typeof window !== "undefined" ? window.innerHeight : 800
  });

  const [viewMode, setViewMode] = useState("world");
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [floridaCounties, setFloridaCounties] = useState(null);
  const [countyLoadFailed, setCountyLoadFailed] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [hoveredPlace, setHoveredPlace] = useState(null);

  const isMobile = screen.width <= 768;
  const isTablet = screen.width > 768 && screen.width <= 1100;
  const isTV = screen.width >= 1800;

  const projection=globeProjection(mapSize);
  useLayoutEffect(()=>{const globe=globeRef.current;if(!globe)return;const camera=globe.camera();camera.fov=projection.fov;camera.near=.01;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();globe.controls().minDistance=100.02;
  },[projection.width,projection.height,projection.fov,projection.offsetX,projection.offsetY,isMobile,globeReady,viewMode]);

  const titleFontSize = isMobile ? "18px" : isTablet ? "26px" : isTV ? "44px" : "34px";

  const siteContent=useSiteContent();
  const groups=useMemo(()=>{const result={world:[],usa:[]};for(const entry of siteContent.locations){let group=result[entry.scope].find(x=>x.key===entry.placeId);if(!group){group={key:entry.placeId,id:entry.placeId,name:entry.name,entries:[],visited:false,upcoming:false};result[entry.scope].push(group);}group.entries.push(entry);group[entry.status==='visited'?'visited':'upcoming']=true;}return result;},[siteContent]);
  const visitedCountryData=useMemo(()=>groups.world.filter(x=>x.visited),[groups]);
  const visitedStateData=useMemo(()=>groups.usa.filter(x=>x.visited),[groups]);
  const plannedCountryData=useMemo(()=>groups.world.filter(x=>x.upcoming),[groups]);
  const plannedStateData=useMemo(()=>groups.usa.filter(x=>x.upcoming),[groups]);

  const visitedCountriesMap = useMemo(() => {
    const map = new Map();
    visitedCountryData.forEach((item) => map.set(item.name, item));
    return map;
  }, [visitedCountryData]);

  const visitedStatesMap = useMemo(() => {
    const map = new Map();
    visitedStateData.forEach((item) => map.set(item.id, item));
    return map;
  }, [visitedStateData]);

  const plannedCountriesMap = useMemo(() => {
    const map = new Map();
    plannedCountryData.forEach((item) => map.set(item.name, item));
    return map;
  }, [plannedCountryData]);

  const plannedStatesMap = useMemo(() => {
    const map = new Map();
    plannedStateData.forEach((item) => map.set(item.id, item));
    return map;
  }, [plannedStateData]);

  const socialLinks = {
    kick: "https://kick.com/zeekfusion",
    instagram: "https://instagram.com/zeekfusion",
    youtube: "https://youtube.com/@ZeekFusion",
    x: "https://x.com/zeekfusion",
    tiktok: "https://tiktok.com/@zeekfusion"
  };

  useEffect(() => {
    const handleResize = () => {
      setScreen({
        width: window.innerWidth,
        height: window.innerHeight
      });
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    async function loadMapData() {
      try {
        const worldRes = await fetch("https://unpkg.com/world-atlas@2/countries-110m.json");
        const worldTopo = await worldRes.json();
        const worldGeo = feature(worldTopo, worldTopo.objects.countries);

        const usRes = await fetch("https://unpkg.com/us-atlas@3/states-10m.json");
        const usTopo = await usRes.json();
        const usGeo = feature(usTopo, usTopo.objects.states);

        const mappedCountries = worldGeo.features.map((f) => {
          const name = f.properties?.name || "";
          const visitedInfo = visitedCountriesMap.get(name);
          const plannedInfo = plannedCountriesMap.get(name);

          return {
            ...f,
            name,
            isVisited: Boolean(visitedInfo),
            isPlanned: Boolean(plannedInfo),
            entries: (visitedInfo||plannedInfo)?.entries||[],
            youtube: null,
            note: plannedInfo?.note || null,
            placeType: "Country"
          };
        });

        const mappedStates = usGeo.features.map((f) => {
          const id = String(f.id).padStart(2, "0");
          const visitedInfo = visitedStatesMap.get(id);
          const plannedInfo = plannedStatesMap.get(id);
          const realName = US_STATE_NAMES[id] || `State ${id}`;

          return {
            ...f,
            id,
            name: visitedInfo?.name || plannedInfo?.name || realName,
            isVisited: Boolean(visitedInfo),
            isPlanned: Boolean(plannedInfo),
            entries: (visitedInfo||plannedInfo)?.entries||[],
            youtube: null,
            note: plannedInfo?.note || null,
            placeType: "State"
          };
        });

        setCountries(mappedCountries);
        setStates(mappedStates);
      } catch (error) {
        console.error("Failed loading map data:", error);
      }
    }

    loadMapData();
  }, [visitedCountriesMap, visitedStatesMap, plannedCountriesMap, plannedStatesMap]);

  // The US Atlas county file is derived from the U.S. Census Bureau's cartographic
  // county boundaries. Load only on the Florida view; retain the state outline on failure.
  useEffect(() => {
    if (viewMode !== 'florida' || floridaCounties) return;
    const controller = new AbortController();
    let active = true;
    setCountyLoadFailed(false);
    fetch('https://unpkg.com/us-atlas@3/counties-10m.json',{signal:controller.signal})
      .then(response=>{if(!response.ok)throw new Error('County map unavailable');return response.json();})
      .then(topology=>floridaCountyCollection(topology,feature))
      .then(counties=>{if(active)setFloridaCounties(counties);})
      .catch(error=>{if(active && error.name!=='AbortError'){setCountyLoadFailed(true);console.error('Failed loading Florida counties:',error);}});
    return()=>{active=false;controller.abort();};
  },[viewMode,floridaCounties]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || mapSize.width <= 1 || mapSize.height <= 1) return;
    const controls = globe.controls();
    // Florida stays still until the visitor drags or zooms. Orbiting the
    // globe is geographic panning, unlike translating its center off-screen.
    controls.autoRotate = viewMode === "world" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    controls.autoRotateSpeed = isMobile ? 0.25 : 0.45;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.rotateSpeed = viewMode === "florida" ? 0.35 : 1;
    const preset = regionCamera(viewMode, projection);
    const previous = cameraView.current;
    if (!previous || previous.mode !== viewMode || previous.ready !== globeReady) {
      globe.pointOfView(preset, 650);
    } else {
      // A resize must not jump back to the preset after someone selects a city.
      const current = globe.pointOfView();
      globe.pointOfView({...current, altitude: Math.max(.02, current.altitude * preset.altitude / previous.preset.altitude)}, 0);
    }
    cameraView.current = {mode:viewMode, ready:globeReady, preset};
  }, [viewMode, isMobile, globeReady, projection.width, projection.height]);

  function zoomToPlace(d) {
    if (!globeRef.current || !d?.geometry) return;

    let latSum = 0;
    let lngSum = 0;
    let count = 0;

    const collectCoords = (coords) => {
      if (!Array.isArray(coords)) return;

      if (typeof coords[0] === "number" && typeof coords[1] === "number") {
        latSum += coords[1];
        lngSum += coords[0];
        count += 1;
        return;
      }

      coords.forEach(collectCoords);
    };

    collectCoords(d.geometry.coordinates);

    if (!count) return;

    const lat = latSum / count;
    const lng = lngSum / count;

    globeRef.current.pointOfView(
      {
        lat,
        lng,
        altitude: viewMode === "florida" ? 0.12 : viewMode === "world" ? (isMobile ? 1.25 : 0.8) : isMobile ? 0.85 : 0.55
      },
      1200
    );
  }

  const commonGlobeProps = {
    width: projection.width,
    height: projection.height,
    onGlobeReady: ()=>setGlobeReady(n=>n+1),
    ref: globeRef,
    globeImageUrl: "//unpkg.com/three-globe/example/img/earth-blue-marble.jpg",
    backgroundColor: "rgba(0,0,0,0)",
    atmosphereColor: "#3b82f6",
    atmosphereAltitude: 0.25
  };

  const buttonStyle = (active, activeColor) => ({
    padding: isMobile ? "8px 13px" : isTV ? "13px 24px" : "10px 18px",
    borderRadius: "999px",
    border: "1px solid rgba(96,165,250,0.35)",
    background: active ? activeColor : "rgba(255,255,255,0.08)",
    color: "white",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: isMobile ? "13px" : isTV ? "18px" : "14px",
    boxShadow: active ? "0 0 18px rgba(59,130,246,0.45)" : "none"
  });

  const panelStyle = {
    background: "rgba(0,0,0,0.38)",
    border: "1px solid rgba(96,165,250,0.28)",
    borderRadius: isMobile ? "14px" : "18px",
    backdropFilter: "blur(8px)",
    color: "white",
    boxShadow: "0 0 22px rgba(37,99,235,0.18)"
  };

  const socialIconStyle = {
    width: isMobile ? 28 : isTV ? 42 : 34,
    height: isMobile ? 28 : isTV ? 42 : 34,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "10px",
    fontSize: isMobile ? "13px" : isTV ? "22px" : "18px",
    fontWeight: 900,
    color: "white",
    boxShadow: "0 0 10px rgba(255,255,255,0.15)",
    textDecoration: "none"
  };

  const activeInfoPanel = selectedPlace;
  const floridaStops = useMemo(()=>groups.usa.find(group => group.id === "12")?.entries || [],[groups]);
  const visitedFlorida = floridaVisitCounts();
  const plannedFlorida = floridaStops.filter(entry => entry.location?.trim() && entry.status === "upcoming").length;
  const cityMarkers = useMemo(()=>floridaCityMarkers(floridaStops),[floridaStops]);
  const countyMarkers = useMemo(()=>floridaCounties?floridaCountyMarkers(floridaCounties,floridaStops):null,[floridaCounties,floridaStops]);
  const floridaOutline = useMemo(()=>floridaOutlinePaths(states.find(state=>state.id==='12')),[states]);
  const cityElement = useCallback(city=>{
    const anchor=document.createElement('div');
    anchor.className='map-city-anchor'+(city.offset?' map-city-offset-'+city.offset:'');
    const button=document.createElement('button');
    button.type='button';
    button.dataset.city=city.name;
    button.setAttribute('aria-pressed','false');
    button.className='map-city-marker map-city-'+city.status+' map-city-'+city.side+(city.secondary?' map-city-secondary':'');
    button.setAttribute('aria-label',city.name+(city.status==='reference'?' (map reference)':city.status==='visited'?' (visited)':' (upcoming)'));
    const label=document.createElement('span');
    label.className='map-city-label';
    label.textContent=city.note?`${city.name} · ${city.note}`:city.name;
    button.append(label);
    button.addEventListener('click',event=>{
      event.stopPropagation();
      setSelectedPlace({name:city.name,entries:city.entries,note:city.note,type:city.status==='reference'?'Florida city · map reference':city.status==='visited'?'Visited city':'Upcoming city'});
      globeRef.current?.pointOfView({lat:city.lat,lng:city.lng,altitude:.10},900);
    });
    anchor.append(button);
    return anchor;
  },[]);
  useEffect(()=>{
    // CSS2D elements are owned by the globe renderer, not React's DOM tree.
    for (const marker of mapRoot.current?.querySelectorAll('[data-city]') || []) {
      marker.setAttribute('aria-pressed',String(marker.dataset.city === selectedPlace?.name));
    }
  },[selectedPlace,cityMarkers,globeReady,viewMode]);

  function selectRegion(value) {
    // Selecting Florida again returns to its default framing, without a separate button.
    if (value === 'florida' && value === viewMode) {
      globeRef.current?.pointOfView(regionCamera('florida', projection),650);
    }
    setViewMode(value);
    setSelectedPlace(null);
    setHoveredPlace(null);
  }

  return (
    <div className={"map-page"+(viewMode==="florida"?" map-florida":"")}>
      <aside className="map-info-grid"><header className="map-title"><span>ZEEKFUSION / TRAVEL MAP</span><h1>{tr("Travels ")}<br/>{tr("on stream.")}</h1></header><div className="map-stat map-visited"><span>{viewMode==='world'?'COUNTRIES VISITED':viewMode==='florida'?'FLORIDA PLACES VISITED':'STATES VISITED'}</span><strong>{viewMode==='world'?visitedCountryData.length:viewMode==='florida'?visitedFlorida.total:visitedStateData.length}</strong><small>{viewMode==='world'?'Around the world':viewMode==='florida'?`${visitedFlorida.cities} cities · ${visitedFlorida.counties} counties`:'Across the USA'}</small></div><div className="map-stat map-upcoming"><span>{tr("UPCOMING")}</span><strong>{viewMode==='world'?plannedCountryData.length:viewMode==='florida'?plannedFlorida:plannedStateData.length}</strong><small>{tr("Next on the map")}</small></div></aside>
      <nav className="map-view-controls" aria-label="Map region">{[['world','World'],['usa','USA'],['florida','Florida']].map(([value,label])=><button key={value} aria-pressed={viewMode===value} onClick={()=>selectRegion(value)} style={buttonStyle(viewMode===value,value==='world'?'#3b82f6':'#22d3ee')}>{tr(label)}</button>)}</nav>

      <TravelVotes/>

      {activeInfoPanel && (
        <div className="map-selected-panel"
          style={{
            position: "absolute",
            right: isMobile ? 12 : 24,
            top: isMobile ? 178 : 120,
            zIndex: 25,
            width: isMobile ? "calc(100vw - 24px)" : isTV ? 340 : 290,
            maxWidth: isMobile ? 340 : "none",
            padding: isMobile ? "12px 14px" : "16px 18px",
            ...panelStyle
          }}
        >
          <div style={{ fontSize: isMobile ? 11 : 13, color: "#93c5fd", letterSpacing: "0.08em", fontWeight: 800 }}>
            {selectedPlace ? "SELECTED LOCATION" : "HOVERING"}
          </div>

          <div style={{ marginTop: 8, fontSize: isMobile ? 19 : 24, fontWeight: 800 }}>
            {activeInfoPanel.name}
          </div>

          <div style={{ marginTop: 6, color: "#cbd5e1", fontSize: isMobile ? 13 : 14 }}>
            {activeInfoPanel.type}
          </div>

          {activeInfoPanel.note && (
            <div
              style={{
                marginTop: 10,
                padding: "9px 11px",
                borderRadius: "12px",
                background: "rgba(250,204,21,0.12)",
                border: "1px solid rgba(250,204,21,0.3)",
                color: "#fde68a",
                fontSize: isMobile ? 12 : 14,
                fontWeight: 700
              }}
            >
              {activeInfoPanel.note}
            </div>
          )}

          <div className="map-destination-links">{activeInfoPanel.entries?.length?activeInfoPanel.entries.map(entry=><article key={entry.id}><strong>{entry.location||entry.name}</strong><span>{entry.status==='visited'?'Visited':'Upcoming'}</span>{entry.note&&<p>{entry.note}</p>}{entry.link&&<a href={entry.link} target="_blank" rel="noreferrer">{tr("Destination details ↗")}</a>}{(entry.videos??(entry.video?[{title:'Watch stream / video',url:entry.video}]:[])).map((video,i)=><a key={i} href={video.url} target="_blank" rel="noreferrer">▶ {video.title} ↗</a>)}</article>):<p>{tr("No stops added here yet.")}</p>}</div><button className="map-panel-close" onClick={()=>setSelectedPlace(null)}>{tr("Close")}</button>
        </div>
      )}

      <div ref={mapRoot} className="map-globe-stage"><div className="map-globe-render">{viewMode === "world" ? (
        <Globe
          {...commonGlobeProps}
          polygonsData={countries}
          pathsData={[]}
          htmlElementsData={[]}
          polygonGeoJsonGeometry="geometry"
          polygonCapColor={(d) => {
            if (hoveredPlace?.name === d.name) return "rgba(125,211,252,0.92)";
            if (d.isPlanned) return "rgba(250,204,21,0.72)";
            if (d.isVisited) return "rgba(59,130,246,0.62)";
            return "rgba(255,255,255,0.03)";
          }}
          polygonSideColor={() => "rgba(0,0,0,0)"}
          polygonStrokeColor={(d) => {
            if (hoveredPlace?.name === d.name) return "#e0f2fe";
            if (d.isPlanned) return "#facc15";
            return "#60a5fa";
          }}
          polygonAltitude={(d) => {
            if (hoveredPlace?.name === d.name) return 0.032;
            if (d.isPlanned) return 0.022;
            if (d.isVisited) return 0.02;
            return 0.006;
          }}
          onPolygonHover={(d) => {
            if (!d) {
              setHoveredPlace(null);
              return;
            }

            setHoveredPlace({
              name: d.name,
              entries: d.entries,
              youtube: d.youtube,
              note: d.note,
              type: d.isVisited ? "Visited Country" : d.isPlanned ? "Planned Country" : "Country"
            });
          }}
          onPolygonClick={(d) => {
            if (!d) return;

            setSelectedPlace({
              name: d.name,
              entries: d.entries,
              youtube: d.youtube,
              note: d.note,
              type: d.isVisited ? "Visited Country" : d.isPlanned ? "Planned Country" : "Country"
            });

            zoomToPlace(d);
          }}
          polygonLabel={() => ''}
        />
      ) : (
        <Globe
          {...commonGlobeProps}
          polygonsData={viewMode === "florida" ? (countyMarkers || states.filter(state => state.id === "12")) : states}
          pathsData={viewMode==='florida'?floridaOutline:[]}
          pathPoints="points"
          pathPointLat={coordinate=>coordinate[1]}
          pathPointLng={coordinate=>coordinate[0]}
          pathPointAlt={0.012}
          pathStroke={0.085}
          pathColor={()=>"#c7f1ff"}
          pathLabel={()=>''}
          pathTransitionDuration={0}
          htmlElementsData={viewMode==='florida'?cityMarkers:[]}
          htmlLat="lat"
          htmlLng="lng"
          htmlAltitude={0.012}
          htmlElement={cityElement}
          htmlTransitionDuration={0}
          polygonGeoJsonGeometry="geometry"
          polygonCapColor={(d) => {
            if (viewMode === "florida") {
              if (d.isHome) return "rgba(52,211,153,0.78)";
              if (d.placeType === "County" && d.isVisited) return "rgba(34,211,238,0.68)";
              if (d.placeType === "County" && d.isPlanned) return "rgba(250,204,21,0.65)";
              return (hoveredPlace?.name===d.name || selectedPlace?.name===d.name)?"rgba(103,232,249,0.54)":"rgba(23,68,76,0.48)";
            }
            if (hoveredPlace?.name === d.name) return "rgba(103,232,249,0.96)";
            if (d.isPlanned) return "rgba(250,204,21,0.76)";
            if (d.isVisited) return "rgba(34,211,238,0.7)";
            return "rgba(255,255,255,0.03)";
          }}
          polygonSideColor={() => "rgba(0,0,0,0)"}
          polygonStrokeColor={(d) => {
            if (viewMode === "florida") {
              if (hoveredPlace?.name===d.name || selectedPlace?.name===d.name) return "#ecfeff";
              if (d.isHome) return "#a7f3d0";
              if (d.placeType === "County" && d.isVisited) return "#67e8f9";
              if (d.placeType === "County" && d.isPlanned) return "#facc15";
              return "rgba(129,183,198,0.44)";
            }
            if (hoveredPlace?.name === d.name) return "#ecfeff";
            if (d.isPlanned) return "#facc15";
            return "#22d3ee";
          }}
          polygonAltitude={(d) => {
            if (viewMode === "florida") return (hoveredPlace?.name === d.name || selectedPlace?.name === d.name) ? 0.009 : 0.004;
            if (hoveredPlace?.name === d.name) return 0.038;
            if (d.isPlanned) return 0.028;
            if (d.isVisited) return 0.025;
            return 0.008;
          }}
          onPolygonHover={(d) => {
            if (!d) {
              setHoveredPlace(null);
              return;
            }

            setHoveredPlace({
              name: d.name,
              entries: d.entries,
              youtube: d.youtube,
              note: d.note,
              type: d.placeType === "County" ? floridaCountyType(d) : d.isVisited ? "Visited State" : d.isPlanned ? "Planned State" : "State"
            });
          }}
          onPolygonClick={(d) => {
            if (!d) return;

            setSelectedPlace({
              name: d.name,
              entries: d.entries,
              youtube: d.youtube,
              note: d.note,
              type: d.placeType === "County" ? floridaCountyType(d) : d.isVisited ? "Visited State" : d.isPlanned ? "Planned State" : "State"
            });

            zoomToPlace(d);
          }}
          polygonLabel={d=>viewMode==="florida" && d.isHome ? "Miami-Dade County · Home (I live here)" : ""}
        />
      )}

      </div></div>
      {(
        <div className="map-legend"
          style={{
            position: "absolute",
            bottom: 22,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 20,
            color: "white",
            fontSize: isTV ? "18px" : "14px",
            display: "flex",
            gap: isTV ? "28px" : "20px",
            background: "rgba(0,0,0,0.32)",
            padding: isTV ? "13px 24px" : "10px 18px",
            borderRadius: "999px",
            border: "1px solid rgba(96,165,250,0.18)"
          }}
        >
          <span><span style={{ color: "#3b82f6" }}>{viewMode==='florida'?'●':'■'}</span>{tr(viewMode==='florida'?'Visited city':' Visited Area')}</span>
          {viewMode==='florida'&&<><span><span style={{color:"#22d3ee"}}>■</span> Visited county</span><span><span style={{color:"#34d399"}}>■</span> Home</span></>}
          <span><span style={{ color: "#facc15" }}>■</span>{tr(" Going Soon")}</span>
          {viewMode==='florida'?<><span className="map-reference-legend" title="Reference cities and U.S. Census Bureau county boundaries"><span aria-hidden="true">○</span> City reference</span>{countyLoadFailed?<span role="status">County outlines unavailable</span>:!floridaCounties?<span role="status">Loading counties…</span>:null}</>:<span><span style={{ color: "#93c5fd" }}>{tr("Hover / Click")}</span>{tr(" for info")}</span>}
        </div>
      )}

      <div className="map-socials"
        style={{
          position: "absolute",
          right: isMobile ? 12 : 24,
          bottom: isMobile ? 12 : 24,
          zIndex: 25,
          display: "flex",
          alignItems: "center",
          gap: isMobile ? "6px" : "10px",
          padding: isMobile ? "8px 10px" : "10px 14px",
          borderRadius: "18px",
          background: "rgba(0,0,0,0.4)",
          border: "1px solid rgba(96,165,250,0.25)",
          backdropFilter: "blur(8px)",
          boxShadow: "0 0 20px rgba(37,99,235,0.18)"
        }}
      >
        <a href="https://twitch.tv/zeekfusion" target="_blank" rel="noreferrer" style={{...socialIconStyle,background:"#9146ff"}} aria-label="Twitch"><FaTwitch/></a><a href={socialLinks.kick} target="_blank" rel="noreferrer" style={{ ...socialIconStyle, background: "#22c55e" }} aria-label="Kick"><SiKick/></a>

        <a
          href={socialLinks.instagram}
          target="_blank"
          rel="noreferrer"
          style={{ ...socialIconStyle, background: "linear-gradient(135deg, #f9ce34, #ee2a7b, #6228d7)" }}
        >
          <FaInstagram aria-label="Instagram"/>
        </a>

        <a href={socialLinks.youtube} target="_blank" rel="noreferrer" style={{ ...socialIconStyle, background: "#ef4444" }} aria-label="YouTube"><FaYoutube/></a>

        <a href={socialLinks.x} target="_blank" rel="noreferrer" style={{ ...socialIconStyle, background: "#38bdf8" }} aria-label="X"><FaXTwitter/></a>

        <a
          href={socialLinks.tiktok}
          target="_blank"
          rel="noreferrer"
          style={{ ...socialIconStyle, background: "#111827", border: "1px solid rgba(255,255,255,0.15)" }}
        >
          <FaTiktok aria-label="TikTok"/>
        </a>

        <div
          style={{
            marginLeft: isMobile ? "2px" : "4px",
            color: "#e0f2fe",
            fontSize: isMobile ? "18px" : isTV ? "36px" : "28px",
            fontWeight: 900,
            letterSpacing: "0.02em",
            textShadow: "0 0 10px rgba(56,189,248,0.45)"
          }}
        >
          ZeekFusion
        </div>
      </div>
    </div>
  );
}
