/* SkySnap Weather – resilient astronomy + better rendering + recent chips */

const $ = (s) => document.querySelector(s);

// UI refs
const cityInput=$('#cityInput'), cBtn=$('#cBtn'), fBtn=$('#fBtn'), motionToggle=$('#motionToggle');
const cityName=$('#cityName'), cityMeta=$('#cityMeta'), tempEl=$('#temp'), unitLabel=$('#unitLabel');
const wxIcon=$('#wxIcon'), descEl=$('#desc'), feelsEl=$('#feels'), tmaxEl=$('#tmax'), tminEl=$('#tmin');
const statusEl=$('#status'), updateTime=$('#updateTime'), recentBox=$('#recent');
const dPressure=$('#dPressure'), dHumidity=$('#dHumidity'), dVisibility=$('#dVisibility'), dWind=$('#dWind');
const dDew=$('#dDew'), dUV=$('#dUV'), dAQI=$('#dAQI'), dSunrise=$('#dSunrise'), dSunset=$('#dSunset');
const dMoonrise=$('#dMoonrise'), dMoonset=$('#dMoonset');
const hourlyStrip=$('#hourlyStrip'), fiveDay=$('#fiveDay'), stormEta=$('#stormEta');
const bgVideo=$('#bgVideo'), bgImage=$('#bgImage'), fxLayer=$('#fxLayer');

const K={ UNIT:'wx_unit_v8', RECENT:'wx_recent_v8', CACHE:'wx_cache_v8', MOTION:'wx_motion_v5' };
const state={
  unit: localStorage.getItem(K.UNIT)||'c',
  motion: JSON.parse(localStorage.getItem(K.MOTION) ?? 'true'),
  last:null
};
if(motionToggle) motionToggle.checked = state.motion;

/* ---------- helpers ---------- */
const fmt1=(n)=>new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(n);
const fmt0=(n)=>new Intl.NumberFormat().format(Math.round(n));
const toF=(c)=>c*9/5+32;
const convTemp=(c)=> (c==null || Number.isNaN(c)) ? '—' : (state.unit==='f'?fmt1(toF(c)):fmt1(c));
const dayName=(iso)=>new Date(iso).toLocaleDateString(undefined,{weekday:'short'});
const hhmm=(iso)=> iso ? new Date(iso).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : '—';

function nextTime(arr){
  const now = Date.now();
  const clean = (arr||[]).filter(Boolean);
  for(const t of clean){ if(new Date(t).getTime() >= now) return hhmm(t); }
  return clean.length ? hhmm(clean[clean.length-1]) : '—';
}

let astroTicker;
function startAstronomyTicker(sun, moon){
  if(astroTicker) clearInterval(astroTicker);
  const update = ()=>{
    if(dSunrise)  dSunrise.textContent  = nextTime(sun?.sunrise);
    if(dSunset)   dSunset.textContent   = nextTime(sun?.sunset);
    if(dMoonrise) dMoonrise.textContent = nextTime(moon?.moonrise);
    if(dMoonset)  dMoonset.textContent  = nextTime(moon?.moonset);
  };
  update();
  astroTicker = setInterval(update, 60_000);
}

/* ---------- icons ---------- */
const ICONS = {
  rain: 'assets/icons/rain.svg',
  snow: 'assets/icons/snow.svg',
  wind: 'assets/icons/wind.svg',
  thunder: 'assets/icons/lightning.svg',
  lightning: 'assets/icons/lightning.svg',
  fog: 'assets/icons/fog.svg',
  ice: 'assets/icons/ice.svg',
  heat: 'assets/icons/heat.svg',
  clear: 'assets/icons/sunrise.svg'
};

function safeSetIcon(imgEl, src){
  if(!imgEl) return;
  imgEl.style.opacity = '0';
  imgEl.onload = () => imgEl.style.opacity = '1';
  imgEl.onerror = () => { imgEl.style.opacity = '0'; imgEl.removeAttribute('src'); };
  imgEl.src = src;
}

/* ---------- background manager ---------- */
const BG_BASE = 'assets/';
const BG = {
  thunder: ['bg/thunder'],
  lightning: ['bg/lightning'],
  rain: ['bg/rain'],
  snow: ['bg/snow'],
  fog: ['bg/fog'],
  ice: ['bg/ice'],
  wind: ['bg/wind'],
  heat: ['bg/heat'],
  temp:{ cold:['bg/snow'], cool:['bg/fog'], mild:['bg/wind'], warm:['bg/sunny'], hot:['bg/heat'] }
};

function setImage(bases){
  if(!bgImage) return;
  const candidates=[], exts=['.jpg','.jpeg','.png','.webp'];
  for(const base of bases) for(const ext of exts) candidates.push(`${BG_BASE}${base}${ext}`);
  candidates.push(`${BG_BASE}bg/sunny.jpg`); // hard fallback
  let i=0;
  const probe=new Image();
  probe.onload=()=>{ bgImage.style.backgroundImage=`url("${candidates[i]}")`; bgImage.style.opacity='1'; if(bgVideo && !state.motion) bgVideo.style.opacity='0'; };
  probe.onerror=()=>{ i++; if(i<candidates.length) probe.src=candidates[i]; };
  probe.src=candidates[i];
}
function trySetVideo(bases){
  if(!state.motion || !bgVideo) return;
  const all=[]; for(const b of bases) for(const e of ['.mp4','.webm']) all.push(`${BG_BASE}${b}${e}`);
  let idx=0;
  const go=()=>{
    if(idx>=all.length) return;
    const url=all[idx++]; bgVideo.src=url;
    const ok=()=>{ bgVideo.style.opacity='1'; bgImage&&(bgImage.style.opacity='0'); clean(); };
    const bad=()=>{ clean(); go(); };
    const clean=()=>{ bgVideo.removeEventListener('canplay', ok); bgVideo.removeEventListener('error', bad); };
    bgVideo.addEventListener('canplay', ok); bgVideo.addEventListener('error', bad);
    bgVideo.play?.().catch(()=>{});
  };
  go();
}
function clearFX(){ if(!fxLayer) return; fxLayer.className='fx-layer'; fxLayer.innerHTML=''; if(fxLayer.dataset.lt){ clearInterval(+fxLayer.dataset.lt); delete fxLayer.dataset.lt; } }
function addFX(kind){
  if(!state.motion || !fxLayer) return;
  const d=document.createElement('div'); d.className='fx';
  if(kind==='rain') d.classList.add('fx-rain');
  if(kind==='snow') d.classList.add('fx-snow');
  if(kind==='wind') d.classList.add('fx-wind');
  if(kind==='fog')  d.classList.add('fx-fog');
  if(kind==='heat') d.classList.add('fx-heat');
  if(kind==='thunder' || kind==='lightning'){
    const flash=document.createElement('div'); flash.className='fx fx-lightning';
    fxLayer.appendChild(flash);
    const timer=setInterval(()=>{ flash.classList.add('flash'); setTimeout(()=>flash.classList.remove('flash'),90); }, 2000+Math.random()*1500);
    fxLayer.dataset.lt=String(timer);
    const rain=document.createElement('div'); rain.className='fx fx-rain'; fxLayer.appendChild(rain);
    return;
  }
  fxLayer.appendChild(d);
}
function setBackgroundSmart(bases, fxKey){ clearFX(); setImage(bases); trySetVideo(bases); if(fxKey) addFX(fxKey); }
function pickBackground(tempC, code, wind, uv){
  const rainy=[51,53,55,56,57,61,63,65,66,67,80,81,82];
  const snowy=[71,73,75,77,85,86];
  const foggy=[45,48];
  const thunder=[95,96,99];
  const icy=[56,57,66,67];

  if(thunder.includes(code)) return setBackgroundSmart(BG.thunder, 'thunder');
  if(rainy.includes(code))   return setBackgroundSmart(BG.rain, 'rain');
  if(snowy.includes(code))   return setBackgroundSmart(BG.snow, 'snow');
  if(foggy.includes(code))   return setBackgroundSmart(BG.fog, 'fog');
  if(icy.includes(code))     return setBackgroundSmart(BG.ice, 'snow');
  if(wind!=null && wind>=10) return setBackgroundSmart(BG.wind, 'wind');
  if((tempC!=null && tempC>=38) || (uv!=null && uv>=8)) return setBackgroundSmart(BG.heat, 'heat');

  if(tempC<5)      return setBackgroundSmart(BG.temp.cold, null);
  else if(tempC<15) return setBackgroundSmart(BG.temp.cool, null);
  else if(tempC<25) return setBackgroundSmart(BG.temp.mild, null);
  else if(tempC<32) return setBackgroundSmart(BG.temp.warm, null);
  else              return setBackgroundSmart(BG.temp.hot,  'heat');
}

/* ---------- APIs ---------- */
async function geocodeCity(q){
  const url=new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name',q); url.searchParams.set('count','1'); url.searchParams.set('language','en');
  const r=await fetch(url); if(!r.ok) throw new Error('Geocoding failed');
  const j=await r.json(); if(!j.results?.length) throw new Error('City not found');
  const g=j.results[0]; return { name:g.name, country:g.country, admin1:g.admin1, lat:g.latitude, lon:g.longitude, timezone:g.timezone };
}
async function getForecast(lat,lon,tz){
  const url=new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude',lat); url.searchParams.set('longitude',lon); url.searchParams.set('timezone',tz||'auto');
  url.searchParams.set('current','temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code');
  url.searchParams.set('hourly','temperature_2m,relative_humidity_2m,dew_point_2m,surface_pressure,visibility,uv_index,weather_code,wind_speed_10m');
  url.searchParams.set('daily','temperature_2m_max,temperature_2m_min,uv_index_max,sunrise,sunset');
  url.searchParams.set('forecast_days','7');
  const r=await fetch(url);
  if(!r.ok){ const txt=await r.text().catch(()=> ''); console.error('Forecast error', r.status, txt); throw new Error('Forecast fetch failed'); }
  return r.json();
}
async function getAstronomy(lat, lon, _date, tz){
  const start = new Date(), end = new Date(); end.setDate(start.getDate()+3);
  const fmt = d => d.toISOString().slice(0,10);
  const tryUrl = async (tzParam) => {
    const u = new URL('https://api.open-meteo.com/v1/astronomy');
    u.searchParams.set('latitude', lat);
    u.searchParams.set('longitude', lon);
    u.searchParams.set('timezone', tzParam);
    u.searchParams.set('daily','sunrise,sunset,moonrise,moonset,moon_phase');
    u.searchParams.set('start_date', fmt(start));
    u.searchParams.set('end_date', fmt(end));
    const r = await fetch(u); if (!r.ok) throw 0; return r.json();
  };
  try { return await tryUrl(tz || 'auto'); } catch {}
  try { return await tryUrl('auto'); } catch {}
  try { return await tryUrl('UTC'); } catch {}
  console.warn('Astronomy fallback: returning empties');
  return { daily:{ sunrise:[], sunset:[], moonrise:[], moonset:[], moon_phase:[] } };
}
async function getAirQuality(lat,lon,tz){
  const url=new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  url.searchParams.set('latitude',lat); url.searchParams.set('longitude',lon); url.searchParams.set('timezone',tz||'auto');
  url.searchParams.set('hourly','us_aqi,european_aqi,pm2_5');
  url.searchParams.set('domains','cams_global');
  try{
    const r=await fetch(url);
    if(!r.ok) throw new Error('Air quality fetch failed');
    return r.json();
  }catch{
    return {hourly:{time:[],us_aqi:[],european_aqi:[],pm2_5:[]}};
  }
}
function nearestHourly(hourly, key, iso){
  if(!hourly?.time?.length) return null;
  const idx=hourly.time.indexOf(iso.slice(0,13)+":00");
  if(idx>=0) return hourly[key][idx];
  const d=new Date(iso);
  const keyIso=new Date(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours()).toISOString().slice(0,13)+":00";
  const j=hourly.time.indexOf(keyIso); return j>=0?hourly[key][j]:null;
}

/* ---------- rendering ---------- */
function render(bundle){
  state.last=bundle; saveCache(bundle);
  const { meta, forecast, astronomy, air }=bundle;
  const c=forecast.current, hourly=forecast.hourly, daily=forecast.daily;

  if(cityName) cityName.textContent=meta.name;
  if(cityMeta) cityMeta.textContent=[meta.admin1, meta.country].filter(Boolean).join(', ');

  const code=c.weather_code;
  const groups={ rain:[51,53,55,56,57,61,63,65,66,67,80,81,82], snow:[71,73,75,77,85,86], fog:[45,48], thunder:[95,96,99], ice:[56,57,66,67] };
  let iconSrc=ICONS.clear;
  if(groups.thunder.includes(code)) iconSrc=ICONS.thunder;
  else if(groups.rain.includes(code)) iconSrc=ICONS.rain;
  else if(groups.snow.includes(code)) iconSrc=ICONS.snow;
  else if(groups.fog.includes(code)) iconSrc=ICONS.fog;
  else if(groups.ice.includes(code)) iconSrc=ICONS.ice;
  else if(c.wind_speed_10m>=10) iconSrc=ICONS.wind;
  safeSetIcon(wxIcon, iconSrc);

  if(descEl) descEl.textContent =
      groups.thunder.includes(code) ? 'Thunderstorms'
    : groups.rain.includes(code)    ? 'Rain'
    : groups.snow.includes(code)    ? 'Snow'
    : groups.fog.includes(code)     ? 'Fog'
    : groups.ice.includes(code)     ? 'Icy precipitation'
    : 'Clear / Clouds';

  if(tempEl)   tempEl.textContent=convTemp(c.temperature_2m);
  if(unitLabel)unitLabel.textContent=state.unit==='f'?'°F':'°C';
  if(feelsEl)  feelsEl.textContent=`Feels like ${convTemp(c.apparent_temperature)}°`;
  if(tmaxEl)   tmaxEl.textContent=convTemp(daily.temperature_2m_max?.[0]);
  if(tminEl)   tminEl.textContent=convTemp(daily.temperature_2m_min?.[0]);

  const nowIso=forecast.current.time;
  const vis=nearestHourly(hourly,'visibility',nowIso);
  const press=nearestHourly(hourly,'surface_pressure',nowIso);
  const dew=nearestHourly(hourly,'dew_point_2m',nowIso);
  const uv=nearestHourly(hourly,'uv_index',nowIso);
  const wind=nearestHourly(hourly,'wind_speed_10m',nowIso) ?? c.wind_speed_10m;
  const rh=nearestHourly(hourly,'relative_humidity_2m',nowIso) ?? c.relative_humidity_2m;

  if(dWind)       dWind.textContent     = `${fmt1((wind ?? 0))} m/s`;
  if(dHumidity)   dHumidity.textContent = `${fmt0((rh ?? 0))}%`;
  if(dPressure)   dPressure.textContent = press!=null? `${fmt0(press)} hPa` : '—';
  if(dVisibility) dVisibility.textContent = vis!=null? `${fmt0((vis)/1000)} km` : '—';
  if(dDew)        dDew.textContent      = `${convTemp(dew)}°`;
  if(dUV)         dUV.textContent       = uv!=null ? uv : '—';

  // Build arrays across returned days (sun from forecast, moon from astronomy)
  const days = daily.time?.length || 0;
  const sun = { sunrise:[], sunset:[] };
  for(let i=0;i<days;i++){
    if(daily.sunrise?.[i]) sun.sunrise.push(daily.sunrise[i]);
    if(daily.sunset?.[i])  sun.sunset.push(daily.sunset[i]);
  }
  const moon = { moonrise:[], moonset:[] };
  const mDays = astronomy?.daily?.moonrise?.length || 0;
  for (let i=0;i<mDays;i++){
    if(astronomy.daily.moonrise?.[i]) moon.moonrise.push(astronomy.daily.moonrise[i]);
    if(astronomy.daily.moonset?.[i])  moon.moonset.push(astronomy.daily.moonset[i]);
  }
  startAstronomyTicker(sun, moon);

  const aqiNow = air?.hourly
    ? (nearestHourly(air.hourly,'us_aqi',nowIso) ??
       nearestHourly(air.hourly,'european_aqi',nowIso) ??
       nearestHourly(air.hourly,'pm2_5',nowIso))
    : null;
  if(dAQI) dAQI.textContent = aqiNow ?? '—';

  if(updateTime) updateTime.textContent=`Updated ${new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}`;
  if(statusEl)   statusEl.textContent='Loaded successfully';

  // Backgrounds & FX
  pickBackground(c.temperature_2m, c.weather_code, wind, uv);

  renderHourly(hourly);
  renderFiveDay(daily);
  if(stormEta) stormEta.textContent = calcStormEta(hourly) || '—';

  renderMap(meta.lat, meta.lon, meta.name);

  saveRecent(meta);
  const nameClone = document.getElementById('cityNameClone');
  if (nameClone) nameClone.textContent = cityName.textContent;
  const tClone = document.getElementById('tempClone');
  if (tClone) tClone.textContent = tempEl.textContent;
}

/* ---------- map (Leaflet) ---------- */
let map, mapMarker;

function ensureMapContainer() {
  const el = document.getElementById('leafletMap');
  if (!el) return null;
  if (el._leaflet_id) {
    try { el._leaflet_id = null; el.innerHTML = ''; } catch {}
  }
  return el;
}
function watchMapVisibility() {
  const sec = document.querySelector('#map');
  if (!sec || !window.IntersectionObserver || !window.L) return;
  const io = new IntersectionObserver((entries) => {
    if (entries[0]?.isIntersecting && map) {
      setTimeout(() => map.invalidateSize(), 60);
    }
  }, { threshold: 0.1 });
  io.observe(sec);
}
function renderMap(lat,lon,name){
  if(!window.L) return;
  const target = document.getElementById('leafletMap');
  if(!target) return;

  if(!map){
    if (!target.style.height) target.style.height = '440px';
    ensureMapContainer();

    map = L.map(target,{zoomControl:true, preferCanvas:true}).setView([lat,lon], 9);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap'
    }).addTo(map);
    mapMarker = L.marker([lat,lon]).addTo(map);
    mapMarker.bindPopup(`<b>${name}</b>`).openPopup();

    setTimeout(()=> map.invalidateSize(), 60);
    watchMapVisibility();
    window.addEventListener('hashchange', () => {
      if (location.hash === '#map' && map) setTimeout(() => map.invalidateSize(), 60);
    });
    window.addEventListener('resize', () => {
      if (map) setTimeout(() => map.invalidateSize(), 60);
    });
  }else{
    map.setView([lat,lon], 9);
    if(mapMarker){ mapMarker.setLatLng([lat,lon]).setPopupContent(`<b>${name}</b>`).openPopup(); }
    setTimeout(()=> map.invalidateSize(), 60);
  }
}

/* ---------- hourly & 5-day ---------- */
function renderHourly(hourly){
  if(!hourlyStrip) return;
  hourlyStrip.innerHTML='';
  if(!hourly?.time?.length) return;
  const startIdx = Math.max(0, hourly.time.findIndex(t => new Date(t) >= new Date()));
  for(let i=0;i<8;i++){
    const idx=startIdx + i; if(idx>=hourly.time.length) break;
    const time=new Date(hourly.time[idx]).toLocaleTimeString([], {hour:'2-digit'});
    const tC=hourly.temperature_2m[idx];
    const code=hourly.weather_code[idx];

    let icon = ICONS.clear;
    if([95,96,99].includes(code)) icon = ICONS.thunder;
    else if([51,53,55,56,57,61,63,65,66,67,80,81,82].includes(code)) icon = ICONS.rain;
    else if([71,73,75,77,85,86].includes(code)) icon = ICONS.snow;
    else if([45,48].includes(code)) icon = ICONS.fog;

    const el=document.createElement('div');
    el.className='hour';
    el.innerHTML=`<div class="h">${time}</div><img alt=""><div class="t">${convTemp(tC)}°</div>`;
    hourlyStrip.appendChild(el);
    safeSetIcon(el.querySelector('img'), icon);
  }
}
function renderFiveDay(daily){
  if(!fiveDay) return;
  fiveDay.innerHTML='';
  if(!daily?.time?.length) return;
  for(let i=0;i<Math.min(5, daily.time.length); i++){
    const name = i===0 ? 'Today' : dayName(daily.time[i]);
    const tmin = daily.temperature_2m_min[i];
    const tmax = daily.temperature_2m_max[i];
    const row=document.createElement('div');
    row.className='dayrow';
    row.innerHTML=`<div class="name">${name}</div>
      <div class="tempends"><span>${convTemp(tmin)}°</span><span>${convTemp(tmax)}°</span></div>
      <div class="bar"></div>`;
    fiveDay.appendChild(row);
  }
}
function calcStormEta(hourly){
  if(!hourly?.time?.length) return '';
  const thunder=[95,96,99];
  for(let i=0;i<8 && i<hourly.time.length; i++){
    if(thunder.includes(hourly.weather_code[i])){
      return new Date(hourly.time[i]).toLocaleTimeString([], {hour:'2-digit'});
    }
  }
  return '';
}

/* ---------- recent & cache ---------- */
function getRecent(){ try{ return JSON.parse(localStorage.getItem(K.RECENT)||'[]'); }catch{return []} }
function saveRecent(meta){
  const list=getRecent().filter(x=>x.name.toLowerCase()!==meta.name.toLowerCase());
  list.unshift(meta);
  localStorage.setItem(K.RECENT, JSON.stringify(list.slice(0,7)));
  renderRecent();
}
function renderRecent(){
  const items=getRecent(); if(!recentBox) return;
  recentBox.innerHTML='';
  items.forEach(it=>{
    const b=document.createElement('button');
    b.className='chip';
    b.textContent=it.name;
    b.onclick=()=>fetchByCoords(it.name,it.lat,it.lon,it.country,it.admin1,it.timezone);
    recentBox.appendChild(b);
  });
}
function saveCache(p){ localStorage.setItem(K.CACHE, JSON.stringify(p)); }
function loadCache(){ try{return JSON.parse(localStorage.getItem(K.CACHE)||'null');}catch{return null} }

/* ---------- orchestration ---------- */
async function fetchAll(meta){
  if(statusEl) statusEl.textContent='Loading...';

  const [fc, astro, air] = await Promise.allSettled([
    getForecast(meta.lat, meta.lon, meta.timezone),
    getAstronomy(meta.lat, meta.lon, new Date().toISOString().slice(0,10), meta.timezone),
    getAirQuality(meta.lat, meta.lon, meta.timezone)
  ]);

  const forecast  = fc.status === 'fulfilled'   ? fc.value   : null;
  const astronomy = astro.status === 'fulfilled'? astro.value: {daily:{sunrise:[],sunset:[],moonrise:[],moonset:[],moon_phase:[]}};
  const airq      = air.status === 'fulfilled'  ? air.value  : {hourly:{time:[],us_aqi:[],european_aqi:[],pm2_5:[]}};
  if (!forecast) { if(statusEl) statusEl.textContent = 'Forecast fetch failed'; return; }

  render({ meta, forecast, astronomy, air: airq });
}
async function fetchByCity(q){
  try{ const meta=await geocodeCity(q.trim()); await fetchAll(meta); }
  catch(e){ if(statusEl) statusEl.textContent=e.message||'Something went wrong'; }
}
async function fetchByCoords(label,lat,lon,country,admin1,timezone){
  try{ const meta={name:label,lat,lon,country,admin1,timezone:timezone||'auto'}; await fetchAll(meta); }
  catch(e){ if(statusEl) statusEl.textContent=e.message||'Something went wrong'; }
}

/* ---------- events ---------- */
document.getElementById('searchForm').addEventListener('submit',(e)=>{
  e.preventDefault(); const q=cityInput.value; if(!q.trim()) return; fetchByCity(q);
});
document.getElementById('geoBtn').addEventListener('click', ()=>{
  if(!navigator.geolocation){ if(statusEl) statusEl.textContent='Geolocation not supported'; return; }
  if(statusEl) statusEl.textContent='Getting your location...';
  navigator.geolocation.getCurrentPosition(async pos=>{
    const {latitude:lat, longitude:lon}=pos.coords;
    try{
      const u=new URL('https://geocoding-api.open-meteo.com/v1/reverse');
      u.searchParams.set('latitude',lat); u.searchParams.set('longitude',lon); u.searchParams.set('language','en'); u.searchParams.set('count','1');
      const r=await fetch(u); const j=await r.json(); const hit=j.results?.[0];
      const name=hit?.name||'My location'; const country=hit?.country||''; const admin1=hit?.admin1||''; const tz=hit?.timezone||'auto';
      fetchByCoords(name,lat,lon,country,admin1,tz); location.hash = '#now';
    }catch{ fetchByCoords('My location',lat,lon,'','', 'auto'); }
  }, err=>{ if(statusEl) statusEl.textContent=err.message||'Location permission denied'; }, {enableHighAccuracy:true, timeout:10000, maximumAge:60000});
});
document.getElementById('clearRecent').addEventListener('click', ()=>{ localStorage.removeItem(K.RECENT); renderRecent(); });

cBtn.addEventListener('click', ()=>{ state.unit='c'; localStorage.setItem(K.UNIT,'c'); cBtn.classList.add('active'); fBtn.classList.remove('active'); if(state.last) render(state.last); });
fBtn.addEventListener('click', ()=>{ state.unit='f'; localStorage.setItem(K.UNIT,'f'); fBtn.classList.add('active'); cBtn.classList.remove('active'); if(state.last) render(state.last); });

motionToggle.addEventListener('change', ()=>{
  state.motion = motionToggle.checked; localStorage.setItem(K.MOTION, JSON.stringify(state.motion));
  if(state.last){
    const c=state.last.forecast.current; const h=state.last.forecast.hourly;
    const wind=nearestHourly(h,'wind_speed_10m',state.last.forecast.current.time) ?? c.wind_speed_10m;
    const uv=nearestHourly(h,'uv_index',state.last.forecast.current.time);
    pickBackground(c.temperature_2m, c.weather_code, wind, uv);
  }
});

/* ---------- init ---------- */
renderRecent();
const cached=loadCache(); if(cached) render(cached); else fetchByCity('Hyderabad');
