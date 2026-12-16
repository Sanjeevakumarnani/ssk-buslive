"use strict";
/* SSK BusLive — Telangana Live Buses. Original app by SANJEEVA (SSK).
   Open data: reclaim.city live files + transit API (credited in-app). */
const API = "https://api.reclaim.city/transit/v1";
const LIVE_URL = "https://maps.reclaim.city/tgsrtc/rt/vehicle_positions.json"; /* GTFS-RT JSON: CORS-enabled (live/vehicles.json has no CORS header, browsers block it) */
const INFO_URL = "https://maps.reclaim.city/tgsrtc/rt/vehicles_info.json";
const STATUS_URL = "https://maps.reclaim.city/tgsrtc/rt/status.json";
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = n => Number(n||0).toLocaleString("en-IN");
const nowS = () => Math.floor(Date.now()/1000);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function haversine(a,b,c,d){const R=6371000,t=x=>x*Math.PI/180;const h=Math.sin(t(c-a)/2)**2+Math.cos(t(a))*Math.cos(t(c))*Math.sin(t(d-b)/2)**2;return 2*R*Math.asin(Math.sqrt(h));}
function ageText(sec){sec=Math.max(0,Math.round(sec));if(sec<60)return sec+"s ago";if(sec<3600)return Math.floor(sec/60)+"m "+(sec%60)+"s ago";return Math.floor(sec/3600)+"h "+Math.floor(sec%3600/60)+"m ago";}
function timeIST(epoch){return new Date(epoch*1000).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",hour12:true,timeZone:"Asia/Kolkata"});}
function todayIST(){return new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"});}
function clockIST(){return new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Kolkata"});}

/* ---------------- services ---------------- */
const SERVICES = [
 {key:"CITY ORDINARY", label:"City Ordinary", color:"#c1272d", cb:"#d55e00", city:true, icon:"C"},
 {key:"METRO EXPRESS", label:"Metro Express", color:"#1455a3", cb:"#0072b2", city:true, icon:"M"},
 {key:"METRO DELUXE", label:"Metro Deluxe", color:"#0e7c86", cb:"#009e73", city:true, icon:"D"},
 {key:"e CITY ORDINARY", label:"Green City Ordinary (electric)", color:"#2e9e4f", cb:"#009e73", city:true, icon:"G"},
 {key:"e-METRO EXPRESS", label:"Green Metro Express (electric)", color:"#57b25e", cb:"#56b4e9", city:true, icon:"G"},
 {key:"e-METRO AC", label:"Green Metro Luxury AC (electric)", color:"#7bc47f", cb:"#f0e442", city:true, icon:"A"},
 {key:"PUSHPAK", label:"Pushpak (airport)", color:"#14532d", cb:"#000000", city:true, icon:"P"},
 {key:"PALLEVELUGU", label:"Pallevelugu", color:"#e07b24", cb:"#e69f00", city:false, icon:"V"},
 {key:"EXPRESS", label:"Express", color:"#1d3f8f", cb:"#0072b2", city:false, icon:"E"},
 {key:"e EXPRESS", label:"Electric Express", color:"#3f9d63", cb:"#009e73", city:false, icon:"E"},
 {key:"DELUXE", label:"Deluxe", color:"#8a5a2b", cb:"#cc79a7", city:false, icon:"D"},
 {key:"e DELUXE", label:"Electric Deluxe", color:"#5da85d", cb:"#56b4e9", city:false, icon:"D"},
 {key:"SEMI DELUXE", label:"Semi Deluxe", color:"#a67c3d", cb:"#e69f00", city:false, icon:"S"},
 {key:"SUPER LUXURY", label:"Super Luxury", color:"#6d3fa0", cb:"#cc79a7", city:false, icon:"S"},
 {key:"e SUPER LUXURY", label:"Electric Super Luxury", color:"#8e6cc0", cb:"#56b4e9", city:false, icon:"S"},
 {key:"RAJADHANI", label:"Rajadhani AC", color:"#9c2b4f", cb:"#d55e00", city:false, icon:"R"},
 {key:"LAHARI", label:"Lahari (sleeper)", color:"#37474f", cb:"#000000", city:false, icon:"L"},
 {key:"GARUDA", label:"Garuda", color:"#5d4037", cb:"#e69f00", city:false, icon:"G"},
 {key:"MINI PALLEVELUGU", label:"Mini Pallevelugu", color:"#e8a04c", cb:"#e69f00", city:false, icon:"V"},
 {key:"LAHARI A/C SLEEPER CUM SEATER", label:"Lahari AC sleeper", color:"#37474f", cb:"#000000", city:false, icon:"L"},
 {key:"LAHARI NON A/C SLEEPER CUM SEATER", label:"Lahari non-AC sleeper", color:"#546e7a", cb:"#999999", city:false, icon:"L"},
 {key:"LAHARI SLEEPER A/C", label:"Lahari AC sleeper", color:"#37474f", cb:"#000000", city:false, icon:"L"},
 {key:"e-GARUDA", label:"e-Garuda (electric)", color:"#43a047", cb:"#009e73", city:false, icon:"G"},
 {key:"GARUDA PLUS", label:"Garuda Plus", color:"#5d4037", cb:"#e69f00", city:false, icon:"G"},
 {key:"Cargo", label:"Cargo", color:"#795548", cb:"#999999", city:false, icon:"C"},
 {key:"BRTS", label:"BRTS corridor", color:"#00838f", cb:"#0072b2", city:true, icon:"B"},
 {key:"OTHER", label:"Other services", color:"#607d6b", cb:"#999999", city:false, icon:"B"},
];
const svcByKey = Object.fromEntries(SERVICES.map(s=>[s.key,s]));
function serviceOf(type){
  const t = String(type||"").trim();
  if (svcByKey[t]) return svcByKey[t];
  if (/LAHARI/i.test(t)) return svcByKey["LAHARI"];
  if (/GARUDA/i.test(t)) return svcByKey["GARUDA"];
  return svcByKey["OTHER"];
}
function isElectric(b){return /^e[\s-]/i.test(b.type||"") || b.info?.electric===true;}
function isAC(b){return /A\/?C/i.test(b.type||"") || b.info?.ac===true || /RAJADHANI|PUSHPAK/i.test(b.type||"");}
function isAccessible(b){return b.info?.low_floor===true;}
function isOffDuty(b){return b.parked && (state.feedT - b.parked) >= 2700;}
function isLive(b){return (state.feedT - b.t) < 300 && !isOffDuty(b);}
const STATUS_LABEL={M:"Moving",T:"Towing",I:"Idle",S:"Stopped",D:"No data",G:"No GPS"};

/* ---------------- i18n ---------------- */
const I18N = {
en:{tagline:"Telangana live buses",live:"LIVE",language:"Language",all:"All",city:"City",district:"District",nearMe:"Near me",layers:"Layers",filters:"Filters",legend:"Legend",navMap:"Map",navSearch:"Search",navJourney:"Journey",navSaved:"Saved",navMore:"More",searchPh:"Route, stop, place or bus no.",searchTitle:"Find your bus",quick:"Popular places",how:"How to track your bus",routes:"Routes",stops:"Stops",places:"Places",liveBuses:"Live buses",noMatches:"No matches. Try a route number like 219, a stop like Koti, or a bus number.",follow:"Follow this bus",following:"Following",share:"Share",save:"Save",saved:"Saved",nextStop:"Next stop",gpsFresh:"GPS updated",speed:"Speed",service:"Service",fromHere:"From here",findBuses:"Find buses",leaveNow:"Leave now",leaveAt:"Leave at",arriveBy:"Arrive by",from:"From",to:"To",swap:"Swap",departures:"Departures board",liveEta:"Live",scheduled:"Scheduled",favourites:"Favourites",recents:"Recent",savedJourneys:"Saved journeys",dashboard:"Fleet dashboard",accessibility:"Accessibility",sources:"Sources & credits",help:"Help",nearby:"Buses & stops near me",alertMe:"Alert me",legendTitle:"Bus colours — name + letter, never colour alone",offDuty:"Off duty (parked)",accessible:"Accessible buses",apply:"Apply",reset:"Reset",close:"Close",back:"Back",loading:"Loading…",retry:"Retry",copied:"Link copied",updated:"Updated",reporting:"buses reporting",feedAge:"feed age"},
te:{tagline:"తెలంగాణ లైవ్ బస్సులు",live:"లైవ్",language:"భాష",all:"అన్నీ",city:"నగరం",district:"జిల్లా",nearMe:"నా దగ్గర",layers:"లేయర్లు",filters:"ఫిల్టర్లు",legend:"రంగులు",navMap:"మ్యాప్",navSearch:"వెతుకు",navJourney:"ప్రయాణం",navSaved:"సేవ్ చేసినవి",navMore:"మరిన్ని",searchPh:"రూట్, స్టాప్, ప్రదేశం, బస్సు నంబర్…",searchTitle:"మీ బస్సును కనుగొనండి",quick:"ప్రసిద్ధ ప్రదేశాలు",how:"మీ బస్సును ఎలా ట్రాక్ చేయాలి",routes:"రూట్లు",stops:"స్టాపులు",places:"ప్రదేశాలు",liveBuses:"లైవ్ బస్సులు",noMatches:"ఫలితాలు లేవు. 219 లాంటి రూట్ నంబర్ లేదా కోటి లాంటి స్టాప్ ప్రయత్నించండి.",follow:"ఈ బస్సును అనుసరించు",following:"అనుసరిస్తున్నారు",share:"షేర్",save:"సేవ్",saved:"సేవ్ అయింది",nextStop:"తదుపరి స్టాప్",gpsFresh:"GPS నవీకరణ",speed:"వేగం",service:"సర్వీస్",fromHere:"ఇక్కడి నుండి",findBuses:"బస్సులు వెతుకు",leaveNow:"ఇప్పుడే బయలుదేరు",leaveAt:"ఈ సమయానికి",arriveBy:"ఈ సమయానికి చేరు",from:"నుండి",to:"వరకు",swap:"మార్చు",departures:"బయలుదేరే బస్సులు",liveEta:"లైవ్",scheduled:"షెడ్యూల్",favourites:"ఇష్టమైనవి",recents:"ఇటీవలివి",savedJourneys:"సేవ్ చేసిన ప్రయాణాలు",dashboard:"ఫ్లీట్ డాష్‌బోర్డ్",accessibility:"యాక్సెసిబిలిటీ",sources:"మూలాలు & క్రెడిట్లు",help:"సహాయం",nearby:"నా దగ్గర బస్సులు & స్టాపులు",alertMe:"నాకు అలర్ట్ ఇవ్వు",legendTitle:"బస్సు రంగులు — పేరు + అక్షరం",offDuty:"డ్యూటీ లేదు (పార్క్ చేసినవి)",accessible:"యాక్సెసిబుల్ బస్సులు",apply:"వర్తించు",reset:"రీసెట్",close:"మూసివేయి",back:"వెనుకకు",loading:"లోడ్ అవుతోంది…",retry:"మళ్లీ ప్రయత్నించు",copied:"లింక్ కాపీ అయింది",updated:"నవీకరించబడింది",reporting:"బస్సులు రిపోర్ట్ చేస్తున్నాయి",feedAge:"ఫీడ్ వయస్సు"},
ur:{tagline:"تلنگانہ لائیو بسیں",live:"لائیو",language:"زبان",all:"تمام",city:"شہر",district:"ضلع",nearMe:"میرے قریب",layers:"تہیں",filters:"فلٹرز",legend:"رنگ",navMap:"نقشہ",navSearch:"تلاش",navJourney:"سفر",navSaved:"محفوظ",navMore:"مزید",searchPh:"روٹ، اسٹاپ، جگہ، بس نمبر…",searchTitle:"اپنی بس تلاش کریں",quick:"مشہور مقامات",how:"اپنی بس کیسے ٹریک کریں",routes:"روٹس",stops:"اسٹاپس",places:"مقامات",liveBuses:"لائیو بسیں",noMatches:"کوئی نتیجہ نہیں۔ 219 جیسا روٹ نمبر یا کوٹی جیسا اسٹاپ آزمائیں۔",follow:"اس بس کو فالو کریں",following:"فالو کر رہے ہیں",share:"شیئر",save:"محفوظ کریں",saved:"محفوظ ہو گیا",nextStop:"اگلا اسٹاپ",gpsFresh:"GPS تازہ کاری",speed:"رفتار",service:"سروس",fromHere:"یہاں سے",findBuses:"بسیں تلاش کریں",leaveNow:"ابھی روانہ ہوں",leaveAt:"اس وقت روانہ ہوں",arriveBy:"اس وقت تک پہنچیں",from:"سے",to:"تک",swap:"تبدیل کریں",departures:"روانگی بورڈ",liveEta:"لائیو",scheduled:"شیڈول",favourites:"پسندیدہ",recents:"حالیہ",savedJourneys:"محفوظ سفر",dashboard:"فلیٹ ڈیش بورڈ",accessibility:"رسائی",sources:"ذرائع و کریڈٹ",help:"مدد",nearby:"میرے قریب بسیں و اسٹاپس",alertMe:"مجھے الرٹ کریں",legendTitle:"بس کے رنگ — نام + حرف",offDuty:"ڈیوٹی سے باہر (پارک)",accessible:"قابل رسائی بسیں",apply:"لاگو کریں",reset:"ری سیٹ",close:"بند کریں",back:"واپس",loading:"لوڈ ہو رہا ہے…",retry:"دوبارہ کوشش",copied:"لنک کاپی ہو گیا",updated:"تازہ کاری",reporting:"بسیں رپورٹ کر رہی ہیں",feedAge:"فیڈ عمر"},
};
const LANG_NAMES={en:"English",te:"తెలుగు",ur:"اردو"};
let lang = localStorage.getItem("buslive-lang") || "en";
const t = k => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
function applyLang(){
  document.documentElement.lang = lang;
  document.documentElement.dir = lang==="ur" ? "rtl" : "ltr";
  $$("[data-i18n]").forEach(el=>{ el.textContent = t(el.dataset.i18n); });
  $("#langCurrent").textContent = LANG_NAMES[lang];
  localStorage.setItem("buslive-lang", lang);
}

/* ---------------- state & storage ---------------- */
const store = {
  get(k,d){ try{ return JSON.parse(localStorage.getItem("buslive-"+k)) ?? d; }catch{ return d; } },
  set(k,v){ try{ localStorage.setItem("buslive-"+k, JSON.stringify(v)); }catch{} }
};
const state = {
  buses: [], byReg: new Map(), feedT: 0, lastFetch: 0, status: null, alerts: [],
  scope: "all",
  serviceOn: new Set(SERVICES.map(s=>s.key)),
  showOffDuty: true, accessibleOnly: false,
  layers: { routes:true, traffic:false, routeNumbers:true, stops:true, termini:true, liveBuses:true, dark:false },
  mapStyle: localStorage.getItem('buslive-mapstyle')||'standard',
  savedPlaces: store.get('places',{}), companion:null,
  a11y: Object.assign({text:"standard", cb:false, contrast:false, motion:false, zoom:false, theme:"auto"}, store.get("a11y",{})),
  view: "home", sheetState: "peek",
  route: null, routeDir: 0, bus: null, stop: null, journey: null,
  followReg: null, myPos: null, alertWatch: null,
  favourites: (v=>Array.isArray(v)?v:[])(store.get("favs",[])), recents: (v=>Array.isArray(v)?v:[])(store.get("recents",[])), savedJourneys: (v=>Array.isArray(v)?v:[])(store.get("journeys",[])),
  counts: {all:0,city:0,district:0,offDuty:0},
  searchSeq: 0, tickTimer: null,
};
function saveFavs(){store.set("favs",state.favourites);}
function isFav(kind,id){return state.favourites.some(f=>f.kind===kind&&f.id===id);}
function toggleFav(kind,id,label){
  if(isFav(kind,id)){ state.favourites=state.favourites.filter(f=>!(f.kind===kind&&f.id===id)); toast("Removed from favourites"); }
  else { state.favourites.unshift({kind,id,label,at:Date.now()}); toast("★ Saved to favourites", true); }
  saveFavs();
}
function pushRecent(kind,id,label){
  state.recents = [{kind,id,label,at:Date.now()}, ...state.recents.filter(r=>!(r.kind===kind&&r.id===id))].slice(0,12);
  store.set("recents", state.recents);
}

/* ---------------- toast & dialog ---------------- */
let toastTimer=null;
function toast(msg, check=false){
  const el=$("#toast"); el.hidden=false;
  el.innerHTML=(check?'<span class="check">✓</span>':"")+esc(msg);
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.hidden=true, 4200);
}
function openDialog(html){
  $("#dialogRoot").innerHTML=`<div class="dialog-backdrop" id="dlgBack"><div class="dialog" role="dialog" aria-modal="true">${html}</div></div>`;
  $("#dlgBack").addEventListener("click",e=>{ if(e.target.id==="dlgBack") closeDialog(); });
}
function closeDialog(){ $("#dialogRoot").innerHTML=""; }
document.addEventListener("click",e=>{
  if(e.target.closest("[data-close-dialog]")) closeDialog();
  const rr=e.target.closest("[data-retry-route]"); if(rr&&state.routeNum) openRoute(state.routeNum);
  if(e.target.closest("[data-retry-stop]")&&state.stop) openStop(state.stop);
});
async function shareLink(title, url){
  try{
    if(navigator.share){ await navigator.share({title, url}); return; }
    throw 0;
  }catch(e){
    if(e && e.name==="AbortError") return;
    try{ await navigator.clipboard.writeText(url); toast(t("copied"), true); }
    catch{ toast(url); }
  }
}
function deepUrl(params){
  const u=new URL(location.href); u.search="";
  Object.entries(params).forEach(([k,v])=>{ if(v!==null&&v!==undefined&&v!=="") u.searchParams.set(k,v); });
  return u.toString();
}
function setUrl(params){ history.replaceState(null,"",deepUrl(params)); }

/* ---------------- API helpers ---------------- */
async function api(path, params={}){
  const u=new URL(API+path); u.searchParams.set("system","tgsrtc");
  Object.entries(params).forEach(([k,v])=>{ if(v!==undefined&&v!==null&&v!=="") u.searchParams.set(k,v); });
  const r=await fetch(u,{signal:AbortSignal.timeout(15000)}); if(!r.ok) throw new Error("API "+r.status);
  return r.json();
}
async function fetchJSON(url){ const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(15000)}); if(!r.ok) throw new Error(r.status); return r.json(); }

/* ---------------- map ---------------- */
let map, tileLayer, routeLine=null, routeStopsLayer=null, journeyLayer=null, stopDotsLayer=null, terminiLayer=null, trafficLayer=null, myMarker=null, busCanvas=null;
const TILES={
  /* Esri basemaps (CARTO basemaps now require an API key — verified 2026-12-16) */
  light:{url:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",maxZoom:19,attr:'Tiles © Esri — Source: Esri, HERE, Garmin, OpenStreetMap contributors'},
  dark:{url:"https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",maxZoom:16,attr:'Tiles © Esri — Esri, HERE, Garmin, OpenStreetMap contributors'},
  satellite:{url:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",maxZoom:19,attr:'Imagery © Esri, Maxar, Earthstar Geographics'},
  fallback:{url:"https://tile.openstreetmap.org/{z}/{x}/{y}.png",maxZoom:19,attr:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}
};
function mapThemeDark(){
  if(state.mapStyle==="satellite") return false;
  if(state.mapStyle==="dark"||state.layers.dark) return true;
  if(state.a11y.theme==="dark") return true;
  if(state.a11y.theme==="light") return false;
  return matchMedia("(prefers-color-scheme: dark)").matches;
}
let tileLabelLayer=null, tileFallbackUsed=false;
function setTiles(){
  /* dark is a real dark basemap now, not a CSS filter over beige tiles */
  document.body.classList.remove("dark-map");
  const th = state.mapStyle==="satellite"?TILES.satellite:(mapThemeDark()?TILES.dark:TILES.light);
  if(tileLayer) map.removeLayer(tileLayer);
  if(tileLabelLayer){ map.removeLayer(tileLabelLayer); tileLabelLayer=null; }
  const mapEl=$("#map"); mapEl.classList.add("tiles-loading");
  tileLayer=L.tileLayer(th.url,{attribution:th.attr+' · Live data <a href="https://maps.reclaim.city/tgsrtc/" target="_blank" rel="noopener">reclaim.city</a>',maxZoom:th.maxZoom||19,subdomains:th.subdomains||"abc",updateWhenIdle:false,keepBuffer:3}).addTo(map);
  tileLayer.on("load",()=>mapEl.classList.remove("tiles-loading")); setTimeout(()=>mapEl.classList.remove("tiles-loading"),9000);
  tileLayer.on("loading",()=>mapEl.classList.add("tiles-loading"));
  let tileErrors=0;
  tileLayer.on("tileerror",()=>{
    tileErrors++;
    if(tileErrors>=6 && !tileFallbackUsed && state.mapStyle!=="satellite"){
      tileFallbackUsed=true;
      const fb=TILES.fallback;
      if(tileLayer) map.removeLayer(tileLayer);
      tileLayer=L.tileLayer(fb.url,{attribution:fb.attr+' · Live data <a href="https://maps.reclaim.city/tgsrtc/" target="_blank" rel="noopener">reclaim.city</a>',maxZoom:fb.maxZoom,keepBuffer:3}).addTo(map);
      tileLayer.on("load",()=>mapEl.classList.remove("tiles-loading")); setTimeout(()=>mapEl.classList.remove("tiles-loading"),9000);
      tileLayer.bringToBack();
    }
  });
  tileLayer.bringToBack();
  if(state.mapStyle==="satellite"||mapThemeDark()){
    tileLabelLayer=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,opacity:.9}).addTo(map);
  }
}
/* Keep the subject in the visible map area above the mobile sheet, not behind it */
function sheetObstructionPx(){
  if(window.innerWidth>=900) return 0; /* desktop obstruction is horizontal: see panelObstructionPx */
  const sheet=$("#sheet"); if(!sheet) return 0;
  return sheet.getBoundingClientRect().height + 64; /* sheet + bottom nav */
}
function panelObstructionPx(){ return window.innerWidth>=900 ? 452 : 0; } /* left panel 424 + margins */
function flyToVisible(latlng,zoom){
  const z=zoom||map.getZoom();
  const obs=sheetObstructionPx(), left=panelObstructionPx();
  if(!obs&&!left){ map.flyTo(latlng,z,{duration:state.a11y.motion?0:0.7}); return; }
  const top=150; /* topbar + scope */
  const dy=Math.max(0,(obs-top)/2);
  const dx=left?-(left/2):0; /* subject sits in visible area right of panel */
  const p=map.project(latlng,z).add([dx,dy]);
  map.flyTo(map.unproject(p,z),z,{duration:state.a11y.motion?0:0.7});
}
function fitVisible(bounds){
  const obs=sheetObstructionPx();
  map.flyToBounds(bounds,{duration:state.a11y.motion?0:0.7,
    paddingTopLeft:[panelObstructionPx()?panelObstructionPx()+18:18,158],
    paddingBottomRight:[84,obs?obs+18:24]});
}
function visibleBuses(){
  return state.buses.filter(b=>{
    const svc=serviceOf(b.type);
    if(state.scope==="city" && !svc.city) return false;
    if(state.scope==="district" && svc.city) return false;
    if(!state.serviceOn.has(svc.key)) return false;
    if(!state.showOffDuty && isOffDuty(b)) return false;
    if(state.accessibleOnly && !isAccessible(b)) return false;
    return true;
  });
}
const BusLayer = L.Layer.extend({
  onAdd(m){
    this._map=m;
    this._canvas=L.DomUtil.create("canvas","bus-canvas");
    this._canvas.style.position="absolute"; this._canvas.style.pointerEvents="none";
    m.getPanes().overlayPane.appendChild(this._canvas);
    m.on("move zoom resize moveend zoomend", this._draw, this);
    this._draw();
  },
  onRemove(m){ m.off("move zoom resize moveend zoomend", this._draw, this); this._canvas.remove(); },
  redraw(){ this._draw(); },
  _draw(){
    const m=this._map; if(!m||!this._canvas) return;
    const size=m.getSize(), dpr=Math.min(2,window.devicePixelRatio||1);
    const topLeft=m.containerPointToLayerPoint([0,0]);
    L.DomUtil.setPosition(this._canvas, topLeft);
    this._canvas.width=size.x*dpr; this._canvas.height=size.y*dpr;
    this._canvas.style.width=size.x+"px"; this._canvas.style.height=size.y+"px";
    const ctx=this._canvas.getContext("2d"); ctx.scale(dpr,dpr); ctx.clearRect(0,0,size.x,size.y);
    this._hits=[];
    if(!state.layers.liveBuses) return;
    const z=m.getZoom(), bounds=m.getBounds().pad(0.08);
    /* Map first, buses second: off-duty grey stays off the low-zoom map
       unless the user explicitly toggled it in Filters. */
    const buses=visibleBuses().filter(b=>bounds.contains([b.lat,b.lon]))
      .filter(b=> z>=14 || state.offDutyExplicit || !isOffDuty(b));
    const colorOf=b=>{ const s=serviceOf(b.type); return isOffDuty(b)?"#9aa39c":(state.a11y.cb?s.cb:s.color); };
    if(z<13){
      const cell = z<=8?110:z<=10?96:z===11?88:68, clusters=new Map();
      for(const b of buses){
        const p=m.latLngToContainerPoint([b.lat,b.lon]);
        const k=Math.floor(p.x/cell)+":"+Math.floor(p.y/cell);
        if(!clusters.has(k)) clusters.set(k,{x:0,y:0,n:0,buses:[]});
        const c=clusters.get(k); c.x+=p.x;c.y+=p.y;c.n++; if(c.buses.length<3)c.buses.push(b);
      }
      for(const c of clusters.values()){
        const x=c.x/c.n, y=c.y/c.n;
        if(c.n===1){ this._dot(ctx,x,y,c.buses[0],colorOf,4.2,z); this._hits.push({x,y,r:22,bus:c.buses[0]}); }
        else{
          const r=clamp(9.5+Math.log10(c.n)*4.2,11,16.5);
          ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle="rgba(11,79,58,.92)";ctx.fill();
          ctx.lineWidth=2;ctx.strokeStyle="#f2a007";ctx.stroke();
          ctx.fillStyle="#fff6e5";ctx.font="800 "+(r>16?12:11)+"px Archivo";ctx.textAlign="center";ctx.textBaseline="middle";
          ctx.fillText(c.n>=1000?(c.n/1000).toFixed(1)+"k":String(c.n),x,y);
          this._hits.push({x,y,r:Math.max(24,r+8),cluster:c});
        }
      }
    } else {
      const r = z>=16?8:z>=15?6.5:z>=14?5:4.2;
      /* draw off-duty/stale first so live buses sit on top */
      buses.sort((a,b)=>(isOffDuty(b)?0:1)-(isOffDuty(a)?0:1));
      for(const b of buses){
        const p=m.latLngToContainerPoint([b.lat,b.lon]);
        this._dot(ctx,p.x,p.y,b,colorOf,r,z);
        this._hits.push({x:p.x,y:p.y,r:Math.max(22,r+10),bus:b});
        if(state.layers.routeNumbers && z>=15 && b.routeLabel){
          ctx.font="800 10px Archivo";ctx.textAlign="center";
          const w=ctx.measureText(b.routeLabel).width+8;
          ctx.fillStyle="#fff6e5";ctx.strokeStyle="#17251f";ctx.lineWidth=1.2;
          ctx.beginPath();ctx.roundRect(p.x-w/2,p.y-r-16,w,13,3);ctx.fill();ctx.stroke();
          ctx.fillStyle="#17251f";ctx.fillText(b.routeLabel,p.x,p.y-r-9.5);
        }
      }
    }
    // followed / selected ring
    const sel = state.followReg || state.bus?.veh;
    if(sel){ const b=state.byReg.get(sel); if(b){ const p=m.latLngToContainerPoint([b.lat,b.lon]);
      ctx.beginPath();ctx.arc(p.x,p.y,19,0,7);ctx.strokeStyle="#f2a007";ctx.lineWidth=4;ctx.stroke();
      ctx.beginPath();ctx.arc(p.x,p.y,25,0,7);ctx.strokeStyle="rgba(242,160,7,.45)";ctx.lineWidth=3;ctx.stroke(); } }
  },
  _dot(ctx,x,y,b,colorOf,r,z=13){
    const col=colorOf(b);
    const off=isOffDuty(b), stale=(state.feedT-b.t)>=300;
    ctx.save();
    ctx.globalAlpha = off?0.5:(stale?0.62:0.96);
    /* direction chevron only when zoomed in enough to read it */
    if(z>=15 && b.brg!==null && b.brg!==undefined && (b.spd||0)>2 && !off){
      const a=(b.brg-90)*Math.PI/180;
      ctx.beginPath();
      ctx.moveTo(x+Math.cos(a)*(r+5), y+Math.sin(a)*(r+5));
      ctx.lineTo(x+Math.cos(a+2.5)*r*0.92, y+Math.sin(a+2.5)*r*0.92);
      ctx.lineTo(x+Math.cos(a-2.5)*r*0.92, y+Math.sin(a-2.5)*r*0.92);
      ctx.closePath(); ctx.fillStyle=col; ctx.fill();
    }
    ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=col;ctx.fill();
    ctx.lineWidth=r>=6?2:1.4;ctx.strokeStyle="rgba(255,255,255,.95)";ctx.stroke();
    if(z>=16 || (state.a11y.cb && z>=15)){
      ctx.fillStyle="#fff";ctx.font="900 "+Math.max(7,r-0.5)+"px Archivo";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(serviceOf(b.type).icon,x,y+0.5);
    }
    ctx.restore();
  },
  hitTest(point){
    if(!this._hits) return null;
    let best=null,bd=1e9;
    for(const h of this._hits){ const d=Math.hypot(h.x-point.x,h.y-point.y); if(d<h.r && d<bd){bd=d;best=h;} }
    return best;
  }
});
function initMap(){
  map=L.map("map",{zoomControl:false,attributionControl:true,preferCanvas:true}).setView([17.42,78.47],11);
  setTiles();
  busCanvas=new BusLayer(); busCanvas.addTo(map);
  map.on("click",e=>{
    const hit=busCanvas.hitTest(e.containerPoint);
    if(hit?.bus){ openBus(hit.bus.veh); return; }
    if(hit?.cluster){ map.flyTo(map.containerPointToLatLng([hit.x,hit.y]), Math.min(15,map.getZoom()+2)); return; }
  });
  let stopTimer=null;
  map.on("moveend",()=>{ clearTimeout(stopTimer); stopTimer=setTimeout(refreshStopDots,450); });
}
async function refreshStopDots(){
  if(!state.layers.stops || map.getZoom()<14){ if(stopDotsLayer){map.removeLayer(stopDotsLayer);stopDotsLayer=null;} return; }
  const c=map.getCenter();
  try{
    const d=await api("/stops",{lat:c.lat.toFixed(5),lon:c.lng.toFixed(5),limit:25});
    if(stopDotsLayer) map.removeLayer(stopDotsLayer);
    stopDotsLayer=L.layerGroup((d.stops||[]).map(s=>{
      const mk=L.circleMarker([s.lat,s.lon],{radius:6,color:"#0b4f3a",weight:2.5,fillColor:"#fff6e5",fillOpacity:1});
      mk.on("click",()=>openStop({name:s.name,lat:s.lat,lon:s.lon,id:s.id}));
      mk.bindTooltip(s.name,{direction:"top",offset:[0,-8]});
      return mk;
    })).addTo(map);
  }catch{}
}
function drawTermini(stops){
  if(terminiLayer){map.removeLayer(terminiLayer);terminiLayer=null;}
  if(!state.layers.termini || !stops?.length) return;
  terminiLayer=L.layerGroup([stops[0],stops[stops.length-1]].map((s,i)=>
    L.marker([s.lat,s.lon],{icon:L.divIcon({className:"",html:`<div style="background:${i?"#c1272d":"#0d7a43"};color:#fff;font-weight:900;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4);width:30px;height:30px;border-radius:50% 50% 50% 4px;transform:rotate(-45deg);display:grid;place-items:center"><span style="transform:rotate(45deg)">${i?"B":"A"}</span></div>`,iconSize:[30,30],iconAnchor:[15,28]})})
      .bindTooltip(esc(s.name))
  )).addTo(map);
}
function drawRouteLine(stops){
  if(routeLine){map.removeLayer(routeLine);routeLine=null;}
  if(routeStopsLayer){map.removeLayer(routeStopsLayer);routeStopsLayer=null;}
  if(!state.layers.routes || !stops?.length){ drawTermini(stops); return; }
  const pts=stops.map(s=>[s.lat,s.lon]);
  routeLine=L.polyline(pts,{color:"#0b4f3a",weight:7,opacity:.28}).addTo(map);
  const anim=L.polyline([],{color:"#f2a007",weight:4.5,opacity:1}).addTo(map);
  routeLine=L.layerGroup([routeLine,anim]);
  if(state.a11y.motion){ anim.setLatLngs(pts); }
  else{
    let i=0; const step=()=>{ i+=Math.max(1,Math.ceil(pts.length/26)); anim.setLatLngs(pts.slice(0,i)); if(i<pts.length) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  routeStopsLayer=L.layerGroup(stops.map(s=>{
    const mk=L.circleMarker([s.lat,s.lon],{radius:5,color:"#0b4f3a",weight:2,fillColor:"#fff",fillOpacity:1});
    mk.on("click",()=>openStop({name:s.name,lat:s.lat,lon:s.lon,id:s.id}));
    mk.bindTooltip(s.name,{direction:"top"});
    return mk;
  })).addTo(map);
  drawTermini(stops);
}
function clearRouteDrawing(){
  [routeLine,routeStopsLayer,terminiLayer,journeyLayer].forEach(l=>{if(l)map.removeLayer(l);});
  routeLine=routeStopsLayer=terminiLayer=journeyLayer=null;
}

/* ---------------- live data ---------------- */
let liveRetryTimer=null, liveRetryDelay=5000;
async function loadLive(first=false){
  try{
    const [veh,info,status] = await Promise.all([
      fetchJSON(LIVE_URL),
      fetchJSON(INFO_URL).catch(()=>null),
      fetchJSON(STATUS_URL).catch(()=>null),
    ]);
    const prev=state.byReg;
    state.feedT=Number(veh.header?.timestamp)||nowS(); state.lastFetch=Date.now(); state.status=status;
    const infoV=info?.v||{};
    state.buses=(veh.entity||[]).map(e=>{
      const v=e.vehicle||{}, p=v.position||{}, inf=infoV[e.id]||{};
      const spdKmh=p.speed!=null?Math.round(p.speed*3.6):null;
      const b={id:e.id,veh:String(v.vehicle?.label||v.vehicle?.licensePlate||""),lat:p.latitude,lon:p.longitude,brg:p.bearing,spd:spdKmh,t:Number(v.timestamp)||state.feedT,type:inf.service||"",depot:inf.depot||"",st:(spdKmh>1?"M":"S"),parked:null,info:inf,routeLabel:inf.route||undefined};
      const old=prev.get(b.veh);
      if(old){ b.routeLabel=b.routeLabel||old.routeLabel; b.derivedSpeed=old.derivedSpeed;
        if(old.t!==b.t && old.lat!==undefined){
          const dt=b.t-old.t, dist=haversine(old.lat,old.lon,b.lat,b.lon);
          if(dt>5&&dt<900&&dist<20000) b.derivedSpeed=Math.round(dist/dt*3.6);
        }
      }
      return b;
    }).filter(b=>b.veh && isFinite(b.lat) && isFinite(b.lon));
    if(!state.buses.length) throw new Error("empty feed");
    state.byReg=new Map(state.buses.map(b=>[b.veh,b]));
    updateCounts(); busCanvas?.redraw(); updateHealth();
    if(state.followReg){ const b=state.byReg.get(state.followReg); if(b) map.panTo([b.lat,b.lon],{animate:!state.a11y.motion}); }
    checkAlertWatch();
    $("#staleBanner").hidden=true;
    liveRetryDelay=5000; clearTimeout(liveRetryTimer);
    return true;
  }catch(e){
    showStale("Could not load live buses yet — retrying automatically. "+(state.lastFetch?("Showing last update from "+new Date(state.lastFetch).toLocaleTimeString("en-IN")+"."):"Check your connection."));
    clearTimeout(liveRetryTimer);
    liveRetryTimer=setTimeout(()=>loadLive(),liveRetryDelay);
    liveRetryDelay=Math.min(liveRetryDelay*2,60000);
    return false;
  }
}
async function loadInfo(){
  try{
    const d=await fetchJSON(INFO_URL);
    const v=d.v||{};
    for(const b of state.buses){ if(v[b.id]) b.info=v[b.id]; }
    busCanvas?.redraw();
  }catch{}
}
function updateCounts(){
  const live=state.buses.filter(isLive);
  state.counts={
    all:live.length,
    city:live.filter(b=>serviceOf(b.type).city).length,
    district:live.filter(b=>!serviceOf(b.type).city).length,
    offDuty:state.buses.filter(isOffDuty).length,
    reporting:state.buses.length,
  };
  const el=$("#liveCount"); el.textContent=fmt(state.counts.all);
  const pill=$("#livePill"); pill.classList.remove("pop"); void pill.offsetWidth; pill.classList.add("pop");
  $("#countAll").textContent=fmt(state.counts.all);
  $("#countCity").textContent=fmt(state.counts.city);
  $("#countDistrict").textContent=fmt(state.counts.district);
}
function showStale(msg){
  const b=$("#staleBanner"); b.hidden=false;
  b.innerHTML=esc(msg)+' <button type="button" id="staleRetry" style="min-height:40px;border-radius:9px;border:0;font-weight:900;padding:4px 12px">'+esc(t("retry"))+"</button>";
  $("#staleRetry").onclick=()=>loadLive();
}
function updateHealth(){
  const el=$("#healthStrip"); if(!el) return;
  const age=state.status?state.status.newest_fix_age_s:(state.feedT?Math.max(0,nowS()-state.feedT):"—");
  el.innerHTML=`<span>● <b>${fmt(state.counts.all)}</b> ${esc(t("liveBuses").toLowerCase())}</span><span><b>${fmt(state.counts.reporting)}</b> ${esc(t("reporting"))}</span><span>${esc(t("updated"))} <b>${state.feedT?esc(timeIST(state.feedT)):"—"}</b></span><span>${esc(t("feedAge"))} <b>${esc(age)}s</b></span>`;
}
async function loadAlerts(){
  try{
    const d=await api("/alerts",{});
    state.alerts=(d.features||[]).map(f=>({...(f.properties||{}),geometry:f.geometry}));
    renderAdvisoryBanner(); drawTraffic();
  }catch{ state.alerts=[]; }
}
function renderAdvisoryBanner(){ if(typeof checkNotifySubs==="function") checkNotifySubs();
  const b=$("#advisoryBanner");
  if(!state.alerts.length){ b.hidden=true; return; }
  const sig=state.alerts.length+":"+(state.alerts[0].place||"");
  if(sessionStorage.getItem("buslive-adv-dismissed")===sig){ b.hidden=true; return; }
  b.hidden=false;
  b.innerHTML=`<button type="button" class="adv-main" aria-label="Show road advisories">⚠ <b>${state.alerts.length}</b> road ${state.alerts.length>1?"advisories":"advisory"}</button><button type="button" class="adv-x" aria-label="Dismiss advisories for now">✕</button>`;
  b.querySelector(".adv-main").onclick=()=>showAdvisories();
  b.querySelector(".adv-x").onclick=()=>{ sessionStorage.setItem("buslive-adv-dismissed",sig); b.hidden=true; };
}
function drawTraffic(){
  if(trafficLayer){map.removeLayer(trafficLayer);trafficLayer=null;}
  if(!state.layers.traffic) return;
  const layers=[];
  for(const a of state.alerts){
    const g=a.geometry; if(!g) continue;
    const pts=[];
    const collect=c=>{ if(Array.isArray(c)&&typeof c[0]==="number") pts.push([c[1],c[0]]); else if(Array.isArray(c)) c.forEach(collect); };
    if(g.type==="GeometryCollection") (g.geometries||[]).forEach(x=>collect(x.coordinates)); else collect(g.coordinates);
    if(pts.length===1) layers.push(L.circleMarker(pts[0],{radius:11,color:"#8a5a00",weight:3,fillColor:"#f2a007",fillOpacity:.75}).bindTooltip(a.place||"Advisory"));
    else if(pts.length>1) layers.push(L.polyline(pts,{color:"#d97706",weight:6,opacity:.75,dashArray:"2 8"}).bindTooltip(a.place||"Advisory"));
  }
  trafficLayer=L.layerGroup(layers).addTo(map);
}
function advisoriesForRoute(route){
  if(!route) return [];
  return state.alerts.filter(a=>(a.route_ids||[]).map(String).includes(String(route)));
}
function advisoryCardHTML(list){
  if(!list?.length) return "";
  return list.map(a=>`<div class="advisory-card"><b>⚠ Road advisory — ${esc(a.place||"Hyderabad")}</b><br>${esc(String(a.text||"").replace(/\s+/g," ").slice(0,340))}${String(a.text||"").length>340?"…":""}<br><small>${esc(a.agency||"Hyderabad Traffic Police")}</small>${a.source_url?` · <a href="${/^https:/.test(a.source_url||"")?esc(a.source_url):"#"}" target="_blank" rel="noopener">Official post</a>`:""}</div>`).join("");
}

/* ---------------- sheet & navigation ---------------- */
const sheetBody=()=>$("#sheetBody");
function setSheet(stateName){
  state.sheetState=stateName;
  $("#sheet").dataset.state=stateName;
  const mob=window.innerWidth<900;
  document.body.classList.toggle("sheet-full", stateName==="full" && mob);
  document.body.classList.toggle("sheet-half", stateName==="half" && mob);
  document.body.classList.toggle("sheet-peek", stateName==="peek" && mob);
}
function setNav(name){
  $$("#bottomNav button").forEach(b=>b.classList.toggle("active",b.dataset.nav===name));
}
function view(html,{sheet="half",nav=null,scrollTop=true}={}){
  sheetBody().innerHTML=html;
  if(window.innerWidth<900) setSheet(sheet);
  if(nav) setNav(nav);
  if(scrollTop) sheetBody().scrollTop=0;
}
function headHTML(title,sub="",actions=""){
  return `<div class="sheet-head"><div class="grow" style="flex:1;min-width:0"><h2>${title}</h2>${sub?`<p>${sub}</p>`:""}</div><div class="head-actions">${actions}<button type="button" class="icon-btn" data-act="collapse" aria-label="${esc(t("close"))}">✕</button></div></div>`;
}
function favBtn(kind,id,label){
  const on=isFav(kind,id);
  return `<button type="button" class="icon-btn ${on?"fav-on":""}" data-fav="${esc(kind)}|${esc(id)}|${esc(label)}" aria-label="${esc(t("save"))}">${on?"★":"☆"} ${esc(on?t("saved"):t("save"))}</button>`;
}
function shareBtn(title,params){
  return `<button type="button" class="icon-btn" data-share="${esc(title)}" data-params='${esc(JSON.stringify(params))}'>↗ ${esc(t("share"))}</button>`;
}
document.addEventListener("click",e=>{
  const fav=e.target.closest("[data-fav]");
  if(fav){ const [kind,id,...rest]=fav.dataset.fav.split("|"); toggleFav(kind,id,rest.join("|")); refreshCurrent(); return; }
  const sh=e.target.closest("[data-share]");
  if(sh){ shareLink(sh.dataset.share, deepUrl(JSON.parse(sh.dataset.params))); return; }
  if(e.target.closest("[data-act='collapse']")){ goHome(); return; }
});
function refreshCurrent(){
  if(state.view==="route"&&state.route) openRoute(state.route.route,{keepUrl:true});
  else if(state.view==="bus"&&state.bus) openBus(state.bus.veh,{keepUrl:true});
  else if(state.view==="stop"&&state.stop) openStop(state.stop,{keepUrl:true});
  else if(state.view==="saved") showSaved();
  else if(state.view==="more") showMore();
  else if(state.view==="dashboard") showDashboard();
  else if(state.view==="filters") showFilters();
  else if(state.view==="layers") showLayers();
  else if(state.view==="a11y") showA11y();
  else if(state.view==="advisories") showAdvisories();
  else if(state.view==="journey") showJourney($("#jFrom")?.value||"",$("#jTo")?.value||"");
  else if(state.view==="home") goHome(true);
}
const QUICK=[["Koti","కోటి"],["Charminar","చార్మినార్"],["Secunderabad","సికింద్రాబాద్"],["Hitech City","హైటెక్ సిటీ"],["Miyapur","మియాపూర్"],["LB Nagar","ఎల్‌బి నగర్"],["Uppal","ఉప్పల్"],["Mehdipatnam","మెహదీపట్నం"],["Airport Pushpak","ఎయిర్‌పోర్ట్"]];
function searchBoxHTML(value=""){
  return `<div class="search-wrap"><label class="search-box"><span class="s-ico" aria-hidden="true">⌕</span><input id="mainSearch" type="search" autocomplete="off" enterkeyhint="search" placeholder="${esc(t("searchPh"))}" value="${esc(value)}" aria-label="${esc(t("searchTitle"))}"><button type="button" class="search-clear" id="searchClear" aria-label="Clear">✕</button></label></div>`;
}
function goHome(keepSheet=false){
  $("#focusDone").hidden=true;
  state.view="home"; state.route=null; state.bus=null; state.stop=null;
  clearRouteDrawing(); setUrl({});
  const favs=state.favourites.slice(0,4), recs=state.recents.slice(0,4);
  view(`
    <div class="sheet-head"><div style="flex:1;min-width:0"><h2>${esc(t("searchTitle"))}</h2><p>Route · stop · place · bus number · “Koti to Hitech City”</p></div></div>
    ${searchBoxHTML()}
    <div class="quick-chips" aria-label="Categories">
      <button type="button" class="chip" data-cat="near">◎ Near me</button>
      <button type="button" class="chip" data-cat="stops">⌖ Bus stops</button>
      <button type="button" class="chip" data-cat="routes">▦ Routes</button>
      <button type="button" class="chip" data-cat="stations">⬢ Stations</button>
    </div>
    <div class="quick-chips" aria-label="${esc(t("quick"))}">${QUICK.map(([en,te])=>`<button type="button" class="chip" data-quick="${esc(en)}">${esc(en)} <small>${esc(te)}</small></button>`).join("")}</div>
    <div id="favWidget"></div>
    <div class="place-chips" id="placeChips">${placeChipsHTML()}</div>
    <div class="health-strip" id="healthStrip"></div>
    <div id="searchResults"></div>
    ${favs.length?`<h3 class="section-title">★ ${esc(t("favourites"))}</h3>${favs.map(f=>savedRowHTML(f)).join("")}`:""}
    ${recs.length?`<h3 class="section-title">Today · ${esc(t("recents"))}</h3>${recs.map(f=>savedRowHTML(f)).join("")}<button type="button" class="btn" id="clearRecentsHome">Clear recents</button>`:""}
    <button type="button" class="row" id="howBtn"><span class="route-badge">?</span><span class="grow"><span class="title">${esc(t("how"))}</span><span class="sub" style="display:block">By bus number, route, stop or journey — free, no app, no login.</span></span><span class="end">›</span></button>
    <button type="button" class="row" id="dashBtnHome"><span class="route-badge">▦</span><span class="grow"><span class="title">${esc(t("dashboard"))}</span><span class="sub" style="display:block">Fleet out now, services, GPS freshness — live.</span></span><span class="end">›</span></button>
    <p class="home-note">Independent map by <b>SANJEEVA (SSK)</b>. Live data credited to <a href="https://maps.reclaim.city/tgsrtc/" target="_blank" rel="noopener">reclaim.city</a> / TGSRTC open data. Not the official Gamyam app.</p>
  `,{sheet:keepSheet?state.sheetState:"peek",nav:"map"});
  updateHealth(); bindSearch(); bindSavedRows(); bindPlaceChips();
  const crh=$("#clearRecentsHome"); if(crh) crh.onclick=()=>{ state.recents=[]; store.set("recents",[]); goHome(true); };
  $("#howBtn").onclick=showHelp;
  $("#dashBtnHome").onclick=showDashboard;
  $$("[data-quick]").forEach(b=>b.onclick=()=>{ const q=b.dataset.quick==="Airport Pushpak"?"Pushpak":b.dataset.quick; $("#mainSearch").value=q; runSearch(q); });
  $$("[data-cat]").forEach(b=>b.onclick=()=>{
    const c=b.dataset.cat;
    if(c==="near") showNearby();
    else if(c==="departures") showNearbyDepartures();
    else { $("#mainSearch").value=c==="routes"?"219":c==="stations"?"Secunderabad":"Koti"; runSearch($("#mainSearch").value); }
  });
  loadFavWidget();
}
function savedRowHTML(f){
  const icon=f.kind==="route"?"R":f.kind==="bus"?"🚌":f.kind==="journey"?"⇄":"⌖";
  return `<button type="button" class="row" data-saved="${esc(f.kind)}|${esc(f.id)}|${esc(f.label)}"><span class="route-badge">${icon}</span><span class="grow"><span class="title">${esc(f.label)}</span><span class="sub" style="display:block;text-transform:capitalize">${esc(f.kind)}</span></span><span class="end">›</span></button>`;
}
function bindSavedRows(){
  $$("[data-saved]").forEach(b=>b.onclick=()=>{
    const [kind,id,...rest]=b.dataset.saved.split("|"); const label=rest.join("|");
    if(kind==="route") openRoute(id);
    else if(kind==="bus") openBus(id);
    else if(kind==="journey"){ const [from,to]=id.split("→"); showJourney(from,to); }
    else if(kind==="stop"){ const [lat,lon]=id.split(",").map(Number); openStop({name:label,lat,lon}); }
  });
}
function bindSearch(){
  const input=$("#mainSearch"); if(!input) return;
  let deb=null;
  input.addEventListener("input",()=>{ clearTimeout(deb); deb=setTimeout(()=>runSearch(input.value.trim()),320); });
  input.addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); runSearch(input.value.trim(),true); } });
  input.addEventListener("focus",()=>{ if(window.innerWidth<900 && state.sheetState==="peek") setSheet("half"); });
  $("#searchClear").onclick=()=>{ input.value=""; $("#searchResults").innerHTML=""; input.focus(); };
}
const REG_RE=/^(TS|TG|AP)\d{2}[A-Z]{1,2}\d{3,4}$/i;
const ROUTE_RE=/^[A-Za-z]{0,3}\d{1,3}[A-Za-z]{0,3}(\/[A-Za-z0-9]+)?$/;
async function runSearch(q,submit=false){
  const box=$("#searchResults"); if(!box) return;
  if(!q){ box.innerHTML=""; return; }
  if(window.innerWidth<900) setSheet("full");
  const seq=++state.searchSeq;
  box.innerHTML=`<div class="skeleton"></div><div class="skeleton"></div>`;
  // journey text: "Koti to Hitech City" / "Koti to Hitech City at 9 am"
  const jm=q.match(/^(.+?)\s+to\s+(.+?)(?:\s+at\s+(.+))?$/i);
  const jobs=[];
  const isReg=REG_RE.test(q.replace(/\s/g,""));
  const isRoute=ROUTE_RE.test(q.replace(/\s/g,"")) && /\d/.test(q) && !/^(TS|TG|AP)\d/i.test(q.replace(/\s/g,""));
  if(isRoute) jobs.push(api("/route",{route:q.toUpperCase()}).then(d=>({route:d})).catch(()=>({})));
  if(isReg) jobs.push(api("/buses",{bus:q.replace(/\s/g,"").toUpperCase()}).then(d=>({busApi:d})).catch(()=>({})));
  jobs.push(api("/stops",{q,limit:10}).then(d=>({stops:d})).catch(()=>({})));
  const parts=await Promise.all(jobs);
  if(seq!==state.searchSeq) return;
  const merged=Object.assign({},...parts);
  const localBuses=state.buses.filter(b=>b.veh.toUpperCase().includes(q.replace(/\s/g,"").toUpperCase())).slice(0,6);
  const places=merged.stops?.places||[];
  const stopRows=places.filter(p=>p.kind==="stop");
  const placeRows=places.filter(p=>p.kind!=="stop");
  let html="";
  if(jm && !isReg){
    html+=`<h3 class="group-title">${esc(t("navJourney"))}</h3>
      <button type="button" class="row" id="journeyHit"><span class="route-badge">⇄</span><span class="grow"><span class="title">${esc(jm[1])} → ${esc(jm[2])}</span><span class="sub" style="display:block">Plan this journey${jm[3]?" at "+esc(jm[3]):" now"}</span></span><span class="end">›</span></button>`;
  }
  if(merged.route?.directions?.length){
    const dirs=[...merged.route.directions].sort((a,b)=>(b.trips_a_day||0)-(a.trips_a_day||0));
    const main=dirs[0], live=merged.route.live?.buses_now;
    html+=`<h3 class="group-title">${esc(t("routes"))}</h3>
      <button type="button" class="row" data-open-route="${esc(merged.route.route)}"><span class="route-badge">${esc(merged.route.route)}</span>
      <span class="grow"><span class="title">${esc(main.stops?.[0]?.name||"")} → ${esc(main.towards||"")}</span>
      <span class="sub" style="display:block">${dirs.length} direction${dirs.length>1?"s / variants":""} · ${main.stops_count||main.stops?.length||""} stops · first ${esc(main.first||"—")} · last ${esc(main.last||"—")}</span></span>
      <span class="end">${live!==undefined?fmt(live):"—"}<small>live now</small></span></button>`;
  }
  if(stopRows.length){
    html+=`<h3 class="group-title">${esc(t("stops"))}</h3>`+stopRows.map(p=>`
      <button type="button" class="row" data-open-stop='${esc(JSON.stringify({name:p.name,lat:p.lat,lon:p.lon,id:p.stop_ids?.[0]}))}'>
      <span class="route-badge">⌖</span><span class="grow"><span class="title">${esc(p.name)}</span>
      <span class="sub" style="display:block">Bus stop · ${fmt(p.trips_a_day)} trips a day</span></span><span class="mini-chip" style="background:var(--green);color:#fff6e5;border-color:var(--green)">◷ Next buses</span></button>`).join("");
  }
  if(placeRows.length){
    html+=`<h3 class="group-title">${esc(t("places"))}</h3>`+placeRows.map(p=>`
      <div class="row" style="cursor:default"><span class="route-badge">◎</span><span class="grow"><span class="title">${esc(p.name)}</span>
      <span class="sub" style="display:block">Place · ${fmt(p.trips_a_day)} trips a day nearby</span></span>
      <button type="button" class="btn" data-place-stop='${esc(JSON.stringify({name:p.name,lat:p.lat,lon:p.lon,id:p.stop_ids?.[0]}))}'>Stop panel</button>
      <button type="button" class="btn primary" data-from-here="${esc(p.name)}">${esc(t("fromHere"))}</button></div>`).join("");
  }
  const busRows=localBuses.length?localBuses:(merged.busApi?.buses||[]).map(x=>state.byReg.get(x.bus)).filter(Boolean);
  if(busRows.length){
    html+=`<h3 class="group-title">${esc(t("liveBuses"))}</h3>`+busRows.map(b=>busRowHTML(b)).join("");
  }
  if(!html) html=`<div class="empty">${esc(t("noMatches"))}</div>`;
  box.innerHTML=html;
  const jh=$("#journeyHit"); if(jh) jh.onclick=()=>showJourney(jm[1],jm[2],jm[3]);
  $$("[data-open-route]",box).forEach(b=>b.onclick=()=>openRoute(b.dataset.openRoute));
  $$("[data-open-stop]",box).forEach(b=>b.onclick=()=>openStop(JSON.parse(b.dataset.openStop)));
  $$("[data-from-here]",box).forEach(b=>b.onclick=()=>showJourney(b.dataset.fromHere,""));
  $$("[data-place-stop]",box).forEach(b=>b.onclick=()=>openStop(JSON.parse(b.dataset.placeStop)));
  // partial plate: buses in ledger but not on road now
  if(/^[A-Za-z]{2}\d/.test(q)){
    loadArchive().then(A=>{
      if(seq!==state.searchSeq||!A?.fleet) return;
      const qUp=q.replace(/\s/g,"").toUpperCase();
      const hits=Object.entries(A.fleet.b).filter(([plate])=>plate.toUpperCase().includes(qUp)&&!state.byReg.has(plate)).slice(0,6);
      if(hits.length) box.insertAdjacentHTML("beforeend",`<h3 class="group-title">Not on the road now</h3>`+hits.map(([plate,v])=>`
        <div class="row"><span class="plate">${esc(plate)}</span><span class="grow"><span class="title">${esc(v[0])} · ${esc(v[1])}</span>
        <span class="sub" style="display:block">Last seen ${fmtDate8(v[5])} · ran ${esc(v[6])} days · not reporting GPS now</span></span></div>`).join(""));
    }).catch(()=>{});
  }
  bindBusRows(box);
  if(submit && merged.route?.directions?.length && isRoute) openRoute(merged.route.route);
}
function busRowHTML(b){
  const svc=serviceOf(b.type), age=state.feedT-b.t;
  return `<button type="button" class="row" data-open-bus="${esc(b.veh)}">
    <span class="legend-dot" style="background:${state.a11y.cb?svc.cb:svc.color};width:34px;height:34px;font-size:.95rem">${svc.icon}</span>
    <span class="grow"><span class="title">${esc(b.veh)}${b.routeLabel?" · "+esc(b.routeLabel):""}</span>
    <span class="sub" style="display:block">${esc(svc.label)} · ${esc(STATUS_LABEL[b.st]||b.st||"")} · GPS ${esc(ageText(age))}</span></span>
    <span class="end">${b.spd?Math.round(b.spd)+" km/h":"—"}<small>${isOffDuty(b)?"off duty":"live"}</small></span></button>`;
}
function bindBusRows(root=document){
  $$("[data-open-bus]",root).forEach(b=>b.onclick=()=>openBus(b.dataset.openBus));
}


async function loadFavWidget(){
  const el=$("#favWidget"); if(!el) return;
  const favStop=state.favourites.find(f=>f.kind==="stop");
  const favRoute=state.favourites.find(f=>f.kind==="route");
  if(!favStop&&!favRoute){ el.innerHTML=""; return; }
  el.innerHTML=`<div class="skeleton" style="height:52px"></div>`;
  let html="";
  if(favStop){
    try{
      const d=await api("/departures",{stop:favStop.label,limit:20,window_min:60});
      const live=d.live?.buses?.[0], sched=d.timetable?.departures?.[0];
      html+=`<button type="button" class="row" data-fav-stop><span class="route-badge">★</span><span class="grow"><span class="title">${esc(favStop.label)}</span>
        <span class="sub" style="display:block">${live?`● LIVE ${esc(live.route)} → ${esc(live.towards)} in ${live.in_min} min`:sched?`Next scheduled ${esc(sched.route)} → ${esc(sched.towards)} at ${esc(sched.at)}`:"No departures in the next hour"}</span></span><span class="end">›</span></button>`;
    }catch{}
  }
  if(favRoute){
    try{
      const d=await api("/buses",{route:favRoute.id,limit:50});
      html+=`<button type="button" class="row" data-fav-route="${esc(favRoute.id)}"><span class="route-badge">${esc(favRoute.id)}</span><span class="grow"><span class="title">Route ${esc(favRoute.id)}</span>
        <span class="sub" style="display:block">${d.matched?fmt(d.matched)+" live buses matched now":"No GPS-matched bus right now — timetable inside"}</span></span><span class="end">›</span></button>`;
    }catch{}
  }
  el.innerHTML=html?`<h3 class="section-title">★ Your next bus</h3>`+html:"";
  const fs=$("[data-fav-stop]",el); if(fs) fs.onclick=()=>{ const [lat,lon]=favStop.id.split(",").map(Number); openStop({name:favStop.label,lat,lon}); };
  const fr=$("[data-fav-route]",el); if(fr) fr.onclick=()=>openRoute(fr.dataset.favRoute);
}
/* ---------------- route panel ---------------- */
async function openRoute(routeNum,{keepUrl=false}={}){
  state.view="route"; state.routeNum=routeNum; state.routeLive=null;
  view(`<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>`,{sheet:"half",nav:"search"});
  let d;
  try{ d=await api("/route",{route:String(routeNum).toUpperCase()}); }
  catch{ view(headHTML("Route "+esc(routeNum),"Could not load this route.")+`<div class="empty">Route not found or network problem.<br><button class="btn primary" style="margin-top:10px" data-retry-route>${esc(t("retry"))}</button></div>`,{sheet:"half"}); return; }
  if(!d.directions?.length){ view(headHTML("Route "+esc(routeNum))+`<div class="empty">${esc(t("noMatches"))}</div>`,{sheet:"half"}); return; }
  d.directions.sort((a,b)=>(b.trips_a_day||0)-(a.trips_a_day||0));
  state.route=d; if(!keepUrl) state.routeDir=0;
  pushRecent("route",d.route,"Route "+d.route);
  setUrl({route:d.route});
  renderRoute();
  // live buses on route (API) — often sparse; label honestly
  api("/buses",{route:d.route,limit:50}).then(lb=>{
    if(state.view!=="route"||state.route!==d) return;
    state.routeLive=(lb.buses||[]).map(x=>state.byReg.get(x.bus)).filter(Boolean);
    state.routeLive.forEach(b=>b.routeLabel=d.route);
    renderRouteLive(); busCanvas.redraw();
  }).catch(()=>{});
}
function renderRoute(){
  $("#focusDone").hidden=false;
  const d=state.route, dir=d.directions[state.routeDir]||d.directions[0];
  const stops=dir.stops||[];
  const liveCount=state.routeLive?.length;
  const adv=advisoriesForRoute(d.route);
  const hourBars=dir.trips_by_hour?Object.entries(dir.trips_by_hour):[];
  const maxH=Math.max(1,...hourBars.map(([,v])=>v));
  view(`
    <div class="sheet-head"><div style="flex:1;min-width:0">
      <div class="route-head-row"><span class="route-badge big">${esc(d.route)}</span><h2>→ ${esc(dir.towards)}</h2></div>
      <p>${esc(stops[0]?.name||"")} → ${esc(dir.towards)}</p></div>
      <div class="head-actions"><button type="button" class="icon-btn" data-act="collapse" aria-label="${esc(t("close"))}">✕</button></div></div>
    <div class="btn-row" style="margin-top:0">${favBtn("route",d.route,"Route "+d.route)}${shareBtn("SSK BusLive route "+d.route,{route:d.route})}${notifyBtnHTML("route",d.route,"Route "+d.route)}</div>
    <p class="home-note">${fmt(dir.stops_count||stops.length)} stops · ${d.directions.length} workings · ${fmt(dir.trips_a_day)} trips/day</p>
    <div class="keyfacts">
      <div class="keyfact"><small>Live buses on route</small><strong id="routeLiveCount">${liveCount!==undefined?fmt(liveCount):"…"}</strong><span>GPS reporting now</span></div>
      <div class="keyfact marigold"><small>First · Last bus</small><strong>${esc(dir.first||"—")} · ${esc(dir.last||"—")}</strong><span>${fmt(dir.trips_a_day)} trips a day · ~${esc(dir.run_min||"—")} min ride</span></div>
    </div>
    <div class="btn-row">
      <button type="button" class="btn primary wide" id="swapDir">⇄ ${esc(t("swap"))} direction</button>
      <button type="button" class="btn" id="towardsMe">◎ Buses towards me</button>
      <button type="button" class="btn" id="routeCorrect">Suggest correction</button>
    </div>
    ${advisoryCardHTML(adv)}
    <div class="fact-chips">
      <span class="fact-chip"><small>Stops</small>${fmt(dir.stops_count||stops.length)}</span>
      <span class="fact-chip"><small>Directions / variants</small>${d.directions.length} (grouped below)</span>
      <span class="fact-chip"><small>Depot</small>Loading archive…</span>
    </div>
    <div class="fact-chips" id="routeLedger"></div>
    <div class="btn-row"><button type="button" class="btn" id="routeNearest">◎ Nearest stop to me on this route</button>
    <button type="button" class="btn" id="routeTimingsBtn">◷ Show route timings</button></div>
    <div id="routeNearestOut"></div><div id="routeTimings" hidden></div>
    <h3 class="section-title">${esc(t("liveBuses"))}</h3>
    <div id="routeLiveList"><div class="skeleton"></div></div>
    <h3 class="section-title">${state.routeDir===0?"Going":"Coming back"} — stops in order</h3>
    <p class="home-note">Tap any stop for live departures. Times are scheduled minutes from the start.</p>
    <div class="timeline">${stops.map((s,i)=>`
      <button type="button" class="tl-stop" data-tl-stop='${esc(JSON.stringify({name:s.name,lat:s.lat,lon:s.lon,id:s.id}))}'>
        <span class="tl-dot"></span><span class="grow"><span class="nm">${esc(s.name)}</span>${i===0?'<span class="mini-chip">Start</span>':i===stops.length-1?'<span class="mini-chip">End</span>':""}</span>
        <span class="tm">+${esc(s.min_from_start)} min<small>from start</small></span></button>`).join("")}
    </div>
    ${d.directions.length>1?`<h3 class="section-title">All directions & variants</h3>${d.directions.map((x,i)=>`
      <button type="button" class="row" data-dir="${i}"><span class="route-badge">${esc(d.route)}</span>
      <span class="grow"><span class="title">→ ${esc(x.towards)}</span><span class="sub" style="display:block">${fmt(x.trips_a_day)} trips/day · ${esc(x.first)}–${esc(x.last)} · ${x.stops_count} stops</span></span>
      <span class="end">${i===state.routeDir?"●":"›"}</span></button>`).join("")}`:""}
    ${hourBars.length?`<h3 class="section-title">Buses by hour</h3>
      <div class="crowd-chart">${Array.from({length:24},(_,h)=>{const v=dir.trips_by_hour[h]||dir.trips_by_hour[String(h)]||0;return `<i class="${h===new Date().getHours()?"now":""}" style="height:${Math.max(4,v/maxH*100)}%" title="${h}:00 — ${v} trips"></i>`;}).join("")}</div>
      <div class="crowd-hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>`:""}
  `,{sheet:"half",nav:"search"});
  drawRouteLine(stops);
  enrichRoutePanel();
  const rtBtn=$("#routeTimingsBtn");
  if(rtBtn) rtBtn.onclick=()=>{
    const box=$("#routeTimings"); box.hidden=!box.hidden;
    if(!box.hidden) box.innerHTML=`<h3 class="section-title">Route timings — this working</h3>
      <div class="fact-chips"><span class="fact-chip"><small>First</small>${esc(dir.first||"—")}</span>
      <span class="fact-chip"><small>Last</small>${esc(dir.last||"—")}</span>
      <span class="fact-chip"><small>Frequency</small>${dir.every_min?"every ~"+dir.every_min+" min":"scheduled"}</span>
      <span class="fact-chip"><small>Trips/day</small>${fmt(dir.trips_a_day)}</span></div>
      ${radialChartHTML(dir)}`;
  };
  const rnBtn=$("#routeNearest");
  if(rnBtn) rnBtn.onclick=()=>requestLocation(pos=>{
    let best=null,bd=1e18;
    stops.forEach(st=>{const dd=haversine(pos.lat,pos.lon,st.lat,st.lon);if(dd<bd){bd=dd;best=st;}});
    const out=$("#routeNearestOut");
    if(out&&best) out.innerHTML=`<button type="button" class="row" data-nearest-stop='${esc(JSON.stringify({name:best.name,lat:best.lat,lon:best.lon,id:best.id}))}'>
      <span class="route-badge">◎</span><span class="grow"><span class="title">Nearest: ${esc(best.name)}</span>
      <span class="sub" style="display:block">${bd<1000?Math.round(bd)+" m":(bd/1000).toFixed(1)+" km"} away · tap for departures</span></span><span class="end">›</span></button>`;
    const nb=$("[data-nearest-stop]",out||document); if(nb) nb.onclick=()=>openStop(JSON.parse(nb.dataset.nearestStop));
  });
  if(stops.length) fitVisible(L.latLngBounds(stops.map(s=>[s.lat,s.lon])).pad(0.06));
  renderRouteLive();
  $("#swapDir").onclick=()=>{ state.routeDir=(state.routeDir+1)%Math.min(2,d.directions.length); setUrl({route:d.route,w:state.routeDir}); renderRoute(); toast("Direction: → "+d.directions[state.routeDir].towards); };
  $$("[data-dir]").forEach(b=>b.onclick=()=>{ state.routeDir=Number(b.dataset.dir); setUrl({route:d.route,w:state.routeDir}); renderRoute(); });
  $$("[data-tl-stop]").forEach(b=>b.onclick=()=>openStop(JSON.parse(b.dataset.tlStop)));
  $("#routeCorrect").onclick=()=>suggestCorrection("Route "+d.route);
  $("#towardsMe").onclick=()=>{
    if(!state.myPos){ requestLocation(()=>renderRouteLive(true)); return; }
    renderRouteLive(true);
  };
}
function renderRouteLive(sortByMe=false){
  const box=$("#routeLiveList"); if(!box) return;
  const list=[...(state.routeLive||[])];
  const cnt=$("#routeLiveCount"); if(cnt) cnt.textContent=fmt(list.length);
  if(!list.length){
    box.innerHTML=`<div class="empty">No bus on this route is matched to live GPS right now.<br><small>Many buses report GPS without a route match in the open feed — the timetable and stops below are still exact.</small></div>`;
    return;
  }
  if(sortByMe&&state.myPos) list.sort((a,b)=>haversine(state.myPos.lat,state.myPos.lon,a.lat,a.lon)-haversine(state.myPos.lat,state.myPos.lon,b.lat,b.lon));
  box.innerHTML=`<div class="plate-cards">${list.map(b=>`<button type="button" class="plate-card" data-open-bus="${esc(b.veh)}">${esc(b.veh)}<small>${b.brg!==null&&b.brg!==undefined?"➤ "+Math.round(b.brg)+"° · ":""}${esc(STATUS_LABEL[b.st]||"")} · GPS ${esc(ageText(state.feedT-b.t))}</small></button>`).join("")}</div>`
    +list.map(b=>{
    const dist=state.myPos?haversine(state.myPos.lat,state.myPos.lon,b.lat,b.lon):null;
    return busRowHTML(b).replace("</button>", dist!==null?`<span class="end" style="margin-inline-start:8px">${dist<1000?Math.round(dist)+" m":(dist/1000).toFixed(1)+" km"}<small>from you</small></span></button>`:"</button>");
  }).join("");
  bindBusRows(box);
}

/* ---------------- bus panel ---------------- */
async function openBus(reg,{keepUrl=false}={}){
  reg=String(reg).toUpperCase();
  let b=state.byReg.get(reg);
  if(!b){
    view(`<div class="skeleton"></div><div class="skeleton"></div>`,{sheet:"half",nav:"search"});
    try{
      const d=await api("/buses",{bus:reg});
      const x=d.buses?.[0];
      if(x){ b={veh:x.bus,lat:x.lat,lon:x.lon,brg:x.bearing,spd:x.speed_kmh,t:nowS()-(x.fix_age_s||0),type:"OTHER",st:"M",routeLabel:x.route||null}; }
    }catch{}
  }
  if(!b){ view(headHTML(esc(reg))+`<div class="empty">This bus is not reporting GPS right now. It may be off duty or between fixes.</div>`,{sheet:"half"}); return; }
  state.view="bus"; state.bus=b;
  pushRecent("bus",b.veh,"Bus "+b.veh);
  setUrl({bus:b.veh});
  renderBus();
  // nearby stops for next-stop context
  api("/stops",{lat:b.lat.toFixed(5),lon:b.lon.toFixed(5),limit:6}).then(d=>{
    if(state.view!=="bus"||state.bus?.veh!==b.veh) return;
    state.busNearbyStops=d.stops||[];
    const el=$("#busNearby"); if(el) el.innerHTML=busNearbyHTML();
    bindStopRows(el);
  }).catch(()=>{});
  if(b.routeLabel) api("/buses",{route:b.routeLabel,limit:30}).then(d=>{
    if(state.view!=="bus") return;
    const others=(d.buses||[]).map(x=>state.byReg.get(x.bus)).filter(x=>x&&x.veh!==b.veh);
    const el=$("#alsoOnRoute"); if(el&&others.length){ el.innerHTML=`<h3 class="section-title">Also on route ${esc(b.routeLabel)}</h3><div class="quick-chips">${others.map(o=>`<button type="button" class="chip" data-open-bus="${esc(o.veh)}">➤ ${esc(o.veh)} <small>${esc(STATUS_LABEL[o.st]||"")} · ${esc(ageText(state.feedT-o.t))}</small></button>`).join("")}</div>`; bindBusRows(el); }
  }).catch(()=>{});
}
function busNearbyHTML(){
  const list=state.busNearbyStops||[];
  if(!list.length) return `<div class="empty">No stop data near this bus.</div>`;
  return list.map(s=>`<button type="button" class="row" data-open-stop='${esc(JSON.stringify({name:s.name,lat:s.lat,lon:s.lon,id:s.id}))}'>
    <span class="route-badge">⌖</span><span class="grow"><span class="title">${esc(s.name)}</span>
    <span class="sub" style="display:block">${s.walk_m} m from bus · routes ${(s.routes||[]).slice(0,6).join(", ")}</span></span><span class="end">›</span></button>`).join("");
}
function bindStopRows(root=document){
  if(!root) return;
  $$("[data-open-stop]",root).forEach(b=>b.onclick=()=>openStop(JSON.parse(b.dataset.openStop)));
}
function crowdHTML(b){
  const hour=new Date(new Date().toLocaleString("en-US",{timeZone:"Asia/Kolkata"})).getHours();
  const peak=[7,8,9,17,18,19,20].includes(hour);
  const profile=[8,5,4,4,6,12,24,42,55,48,38,34,36,34,33,36,44,58,66,60,48,36,24,14];
  return `<h3 class="section-title">Crowding</h3>
  <div class="advisory-card" style="background:#eef6ef;border-color:var(--green)"><b>Live occupancy is not published</b> in the open TGSRTC feed, so BusLive does not invent a seat count. ${peak?"It is peak hour now — city buses are usually crowded; the next bus may be emptier.":"Outside peak hours, seats are usually easier to get."}<br><small>Typical day pattern (general guidance, estimated — not this bus's live load). Reference credit: Hyderabad Urban Observatory (IIIT-H) occupancy research.</small>
  <div class="crowd-chart">${profile.map((v,h)=>`<i class="${h===hour?"now":""}" style="height:${v}%" title="${h}:00 typical"></i>`).join("")}</div>
  <div class="crowd-hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></div>`;
}
function busVisualHTML(b){
  const svc=serviceOf(b.type), col=state.a11y.cb?svc.cb:svc.color;
  return `<div class="bus-visual"><div class="bus-stage" id="busStage">
    <svg class="bus-3d" id="busSvg" viewBox="0 0 320 150" width="min(320px,86vw)" role="img" aria-label="Stylised ${esc(svc.label)} bus">
      <rect x="18" y="22" width="284" height="92" rx="18" fill="${col}"/>
      <rect x="18" y="22" width="284" height="26" rx="13" fill="rgba(255,255,255,.22)"/>
      ${Array.from({length:6},(_,i)=>`<rect x="${34+i*44}" y="56" width="34" height="30" rx="6" fill="#dff3ff" stroke="rgba(0,0,0,.25)"/>`).join("")}
      <rect x="30" y="30" width="120" height="17" rx="4" fill="#17251f"/>
      <text x="38" y="43" fill="#ffd98a" font-family="Archivo" font-weight="900" font-size="13">${esc(b.routeLabel||svc.label.toUpperCase())}</text>
      <rect x="18" y="96" width="284" height="9" fill="#f2a007"/>
      <circle cx="74" cy="122" r="21" fill="#17251f"/><circle cx="74" cy="122" r="10" fill="#fff6e5"/>
      <circle cx="246" cy="122" r="21" fill="#17251f"/><circle cx="246" cy="122" r="10" fill="#fff6e5"/>
      <rect x="128" y="88" width="64" height="20" rx="4" fill="#fff" stroke="#17251f" stroke-width="2"/>
      <text x="160" y="102" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="12" fill="#17251f">${esc(b.veh)}</text>
    </svg></div>
    <p>Drag the bus to turn it · ${esc(svc.label)} colours</p></div>`;
}
function renderBus(){
  const b=state.byReg.get(state.bus.veh)||state.bus; state.bus=b;
  const svc=serviceOf(b.type), age=Math.max(0,state.feedT-b.t);
  const freshCls=age<120?"ok":age<600?"warn":"bad";
  const speed=b.spd?Math.round(b.spd):(b.derivedSpeed||0);
  const speedNote=b.spd?"reported by bus":(b.derivedSpeed?"derived from GPS movement (bus sent no speed)":"bus is stopped or sent no speed");
  const following=state.followReg===b.veh;
  const adv=b.routeLabel?advisoriesForRoute(b.routeLabel):[];
  view(`
    ${headHTML(`<span class="plate">${esc(b.veh)}</span>`,
      `${esc(svc.label)}${b.routeLabel?" · Route "+esc(b.routeLabel):" · route not matched in open feed"}`)}
    <div class="btn-row" style="margin-top:0"><button type="button" class="icon-btn" id="busBack">← Back</button>${favBtn("bus",b.veh,"Bus "+b.veh)}${shareBtn("SSK BusLive bus "+b.veh,{bus:b.veh})}${notifyBtnHTML("bus",b.veh,"Bus "+b.veh)}</div>
    <p class="home-note">${b.routeLabel?"● Tracked trip — route matched in open feed.":"○ Untracked trip — position is real GPS, but the trip/route is not read in the open feed, so no invented timeline or crowding count."}</p>
    <div class="keyfacts">
      <div class="keyfact"><small>${esc(t("gpsFresh"))}</small><strong class="fresh ${freshCls}" style="color:inherit" id="busAge">${esc(ageText(age))}</strong><span>${esc(STATUS_LABEL[b.st]||b.st||"")} · ${esc(timeIST(b.t))} IST</span></div>
      <div class="keyfact marigold"><small>${esc(t("speed"))}</small><strong>${speed} km/h</strong><span>${esc(speedNote)}</span></div>
    </div>
    <div class="btn-row">
      <button type="button" class="btn ${following?"accent":"primary"} wide" id="followBtn">${following?"● "+esc(t("following")):"◎ "+esc(t("follow"))}</button>
      <button type="button" class="btn" id="alertBtn">🔔 ${esc(t("alertMe"))}</button>
      <button type="button" class="btn" id="shareEtaBtn">↗ Share live trip</button>
      <button type="button" class="btn" id="busReport">Report</button>
    </div>
    ${advisoryCardHTML(adv)}
    <div class="fact-chips">
      <span class="fact-chip"><small>${esc(t("service"))}</small>${esc(svc.label)}</span>
      ${isAC(b)?`<span class="fact-chip"><small>AC</small>Yes</span>`:""}
      ${isElectric(b)?`<span class="fact-chip"><small>Electric</small>Yes</span>`:""}
      ${isAccessible(b)?`<span class="fact-chip"><small>Accessible</small>Low floor / ramp</span>`:""}
      <span class="fact-chip" id="busLedgerChip"><small>Depot · Make</small>Loading archive…</span>
      <span class="fact-chip"><small>Position</small>${b.lat.toFixed(5)}, ${b.lon.toFixed(5)}</span>
      ${isOffDuty(b)?`<span class="fact-chip"><small>Status</small>Off duty — parked 45+ min</span>`:""}
    </div>
    <div id="busTimeline"></div>
    <h3 class="section-title">Stops near this bus</h3>
    <div id="busNearby"><div class="skeleton"></div></div>
    <div id="alsoOnRoute"></div>
    ${crowdHTML(b)}
    <h3 class="section-title">Your bus</h3>
    ${busVisualHTML(b)}
    <div class="btn-row">
      <button type="button" class="btn" id="trafficToggle">${state.layers.traffic?"Hide":"Show"} traffic alerts on map</button>
      <button type="button" class="btn" id="busCorrect">Suggest correction</button>
      ${b.routeLabel?`<button type="button" class="btn primary" id="busRouteBtn">Open route ${esc(b.routeLabel)}</button>`:""}
    </div>
  `,{sheet:"half",nav:"search"});
  flyToVisible([b.lat,b.lon],Math.max(map.getZoom(),14));
  busCanvas.redraw();
  const bb=$("#busBack"); if(bb) bb.onclick=()=>{ if(state.route) renderRoute(); else goHome(); };
  loadArchive().then(A=>{
    const v=A?.fleet?.b?.[b.veh]; const chip=$("#busLedgerChip");
    if(chip) chip.innerHTML=v?`<small>Depot · Make (archive)</small>${esc(v[1]||"—")}${v[2]?" · "+esc(v[2]):""} · ran ${esc(v[6])} days`:`<small>Depot · Make</small>Not in fleet ledger`;
  }).catch(()=>{});
  if(b.routeLabel) loadBusTimeline(b);
  $("#followBtn").onclick=()=>{
    if(state.followReg===b.veh){ state.followReg=null; toast("Stopped following "+b.veh); }
    else{ state.followReg=b.veh; map.panTo([b.lat,b.lon]); toast("Following "+b.veh+" — map will move with it",true); }
    renderBus();
  };
  $("#alertBtn").onclick=()=>alertDialog(b);
  $("#shareEtaBtn").onclick=()=>shareLink(`Live bus ${b.veh} (${svc.label}) — GPS ${ageText(age)}, ${speed} km/h — SSK BusLive`,deepUrl({bus:b.veh}));
  $("#busReport").onclick=()=>suggestCorrection("Bus "+b.veh,true);
  $("#busCorrect").onclick=()=>suggestCorrection("Bus "+b.veh);
  $("#trafficToggle").onclick=()=>{ state.layers.traffic=!state.layers.traffic; drawTraffic(); renderBus(); };
  const rb=$("#busRouteBtn"); if(rb) rb.onclick=()=>openRoute(b.routeLabel);
  // drag to turn bus visual
  const stage=$("#busStage"), svg=$("#busSvg");
  if(stage&&svg){
    let down=false,startX=0,rot=0;
    stage.addEventListener("pointerdown",e=>{down=true;startX=e.clientX;stage.setPointerCapture(e.pointerId);});
    stage.addEventListener("pointermove",e=>{ if(!down)return; rot=clamp((e.clientX-startX)/2.2,-52,52); svg.style.transform=`rotateY(${rot}deg)`; });
    stage.addEventListener("pointerup",()=>{down=false; svg.style.transform="rotateY(0deg)";});
  }
  startAgeTicker();
}
function startAgeTicker(){
  clearInterval(state.tickTimer);
  state.tickTimer=setInterval(()=>{
    const el=$("#busAge");
    if(el&&state.bus){ el.textContent=ageText(nowS()-state.bus.t); }
    const cd=$("#leaveCountdown");
    if(cd&&state.journeyLeaveEpoch){
      const s=Math.max(0,state.journeyLeaveEpoch-nowS());
      cd.textContent=Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
    }
  },1000);
}

/* ---------------- stop panel ---------------- */
async function openStop(stop,{keepUrl=false}={}){
  state.view="stop"; state.stop=stop;
  pushRecent("stop",stop.lat+","+stop.lon,stop.name);
  setUrl({stop:stop.lat+","+stop.lon});
  view(headHTML("⌖ "+esc(stop.name),`${Number(stop.lat).toFixed(5)}, ${Number(stop.lon).toFixed(5)}`,
    favBtn("stop",stop.lat+","+stop.lon,stop.name)+shareBtn("SSK BusLive stop "+stop.name,{stop:stop.lat+","+stop.lon}))
    +`<button type="button" class="btn primary" id="fromHereBtn" style="width:100%;min-height:58px;font-size:1.05rem">⇄ Plan journey from here</button>
     <div class="btn-row">${notifyBtnHTML("stop",stop.lat+","+stop.lon,stop.name)}</div>
     <div id="stopDirection"></div>
     <div class="circle-actions">
       <button type="button" id="toHereBtn"><span>◎</span>To here</button>
       <button type="button" id="depJumpBtn"><span>◷</span>Departures</button>
       <button type="button" id="stopNotifyBtn"><span>🔔</span>Notify</button>
       <button type="button" id="stopShareBtn"><span>↗</span>${esc(t("share"))}</button>
     </div>
      <div id="twinStops"></div>
      <h3 class="section-title">${esc(t("departures"))}</h3><div id="depBoard"><div class="skeleton"></div><div class="skeleton"></div></div>`,
    {sheet:"half",nav:"search"});
  flyToVisible([stop.lat,stop.lon],Math.max(map.getZoom(),15));
  $("#fromHereBtn").onclick=()=>showJourney(stop.name,"");
  $("#toHereBtn").onclick=()=>showJourney("",stop.name);
  $("#depJumpBtn").onclick=()=>$("#depBoard")?.scrollIntoView({behavior:state.a11y.motion?"auto":"smooth"});
  $("#stopShareBtn").onclick=()=>shareLink("SSK BusLive stop "+stop.name,deepUrl({stop:stop.lat+","+stop.lon}));
  $("#stopNotifyBtn").onclick=()=>toast("Pick a live bus below, then Alert me — we will ping you before it reaches "+stop.name);
  try{
    const d=await api("/departures",{stop:stop.id||stop.name,limit:40,window_min:90});
    if(state.view!=="stop") return;
    renderDepartures(d,stop);
  }catch{
    const el=$("#depBoard"); if(el) el.innerHTML=`<div class="empty">Departures could not load. <button class="btn" data-retry-stop>${esc(t("retry"))}</button></div>`;
  }
}
function renderDepartures(d,stop){
  const el=$("#depBoard"); if(!el) return;
  const live=d.live?.buses||[];
  const routes=d.timetable?.routes||[];
  const deps=d.timetable?.departures||[];
  const liveByRoute={};
  live.forEach(x=>{ (liveByRoute[x.route]=liveByRoute[x.route]||[]).push(x); });
  let html="";
  if(live.length){
    html+=`<div class="dep-hero"><h4>● ${esc(t("liveEta"))} — real buses coming</h4>`+live
      .sort((a,b)=>(a.in_min??999)-(b.in_min??999)).slice(0,5).map(x=>`
      <button type="button" class="row" data-open-bus="${esc(x.bus)}"><span class="route-badge">${esc(x.route)}</span>
      <span class="grow"><span class="title">→ ${esc(x.towards)}</span>
      <span class="sub" style="display:block">Bus ${esc(x.bus)} · ${x.delay_min>0?`<span class="delay-late">${x.delay_min} min late</span>`:x.delay_min<0?`<span class="delay-early">${-x.delay_min} min early</span>`:"on time"} · LIVE</span></span>
      <span class="end"><span class="eta-big eta-pulse">${x.in_min!==undefined?x.in_min+" min":esc(x.at)}</span><small>${esc(x.at)}</small></span></button>`).join("")+"</div>";
  } else {
    html+=`<div class="empty">No live-matched bus is predicted at this stop right now. Scheduled departures below are from the timetable.</div>`;
  }
  if(deps.length){
    html+=`<h4 class="group-title">${esc(t("scheduled"))} — next departures</h4>`+deps.slice(0,14).map(x=>`
      <button type="button" class="row" data-dep-route="${esc(x.route)}"><span class="route-badge">${esc(x.route)}</span>
      <span class="grow"><span class="title">→ ${esc(x.towards)}</span>
      <span class="sub" style="display:block">Scheduled · ${x.ride_to_last_stop_min} min to last stop</span></span>
      <span class="end">${esc(x.at)}</span></button>`).join("");
  }
  if(routes.length){
    const byDir={};
    routes.forEach(r=>{ (byDir[r.towards]=byDir[r.towards]||[]).push(r); });
    html+=`<h3 class="section-title">Routes from here, by direction</h3>
      <label class="search-box" style="min-height:50px"><span class="s-ico">⌕</span><input id="routeFilter" placeholder="Filter routes…" aria-label="Filter routes"></label>
      <div id="routeGroups">`+Object.entries(byDir).map(([towards,rs])=>`
        <h4 class="group-title">→ ${esc(towards)}</h4>`+rs.map(r=>`
        <button type="button" class="row" data-dep-route="${esc(r.route)}" data-route-search="${esc((r.route+" "+r.towards).toLowerCase())}">
        <span class="route-badge">${esc(r.route)}</span>
        <span class="grow"><span class="title">→ ${esc(r.towards)}</span>
        <span class="sub" style="display:block">${r.every_min?"every ~"+r.every_min+" min":"scheduled"} · ${esc(r.first)}–${esc(r.last)}${liveByRoute[r.route]?" · ● LIVE "+liveByRoute[r.route][0].in_min+" min":""}</span></span>
        <span class="end">›</span></button>`).join("")).join("")+"</div>";
  }
  if(d.time?.day_note) html+=`<p class="home-note">${esc(d.time.day_note)}</p>`;
  el.innerHTML=html;
  bindBusRows(el);
  $$("[data-dep-route]",el).forEach(b=>b.onclick=()=>openRoute(b.dataset.depRoute));
  const rf=$("#routeFilter",el);
  if(rf) rf.addEventListener("input",()=>{
    const q=rf.value.trim().toLowerCase();
    $$("[data-route-search]",el).forEach(row=>{ row.style.display=!q||row.dataset.routeSearch.includes(q)?"":"none"; });
  });
}

/* ---------------- journey planner ---------------- */
function showJourney(from="",to="",atText=""){
  state.view="journey";
  view(`
    ${headHTML("⇄ "+esc(t("navJourney")),"Simple From → To. Live buses where GPS matches, timetable otherwise.")}
    <div class="journey-form">
      <label class="j-field"><span class="dotA"></span><input id="jFrom" placeholder="${esc(t("from"))} — e.g. Koti" value="${esc(from)}" autocomplete="off"></label>
      <div class="swap-row"><button type="button" class="swap-btn" id="jSwap">⇅ ${esc(t("swap"))}</button></div>
      <label class="j-field"><span class="dotB"></span><input id="jTo" placeholder="${esc(t("to"))} — e.g. Hitech City" value="${esc(to)}" autocomplete="off"></label>
      <div id="jSuggest"></div>
      <div class="mode-seg" role="tablist">
        <button type="button" data-jmode="now" class="active">${esc(t("leaveNow"))}</button>
        <button type="button" data-jmode="leave">${esc(t("leaveAt"))}</button>
        <button type="button" data-jmode="arrive">${esc(t("arriveBy"))}</button>
      </div>
      <div class="j-datetime" id="jDateTime" hidden>
        <input type="date" id="jDate" value="${todayIST()}"><input type="time" id="jTime" value="${clockIST()}">
      </div>
      <div class="btn-row"><button type="button" class="btn primary wide" id="jFind" style="min-height:58px;font-size:1.08rem">${esc(t("findBuses"))}</button></div>
      <div class="btn-row">
        <button type="button" class="btn wide" id="jMyLoc">◎ My location as start</button>
        <button type="button" class="btn wide" id="jChooseMap">⌖ Choose destination on map</button>
      </div>
      <button type="button" class="btn" id="jNearby" style="width:100%">◎ Stops near me — start here</button>
      <p class="home-note">Timetable is for today (weekday pattern); Sundays/holidays may run fewer buses. Fare is not published in open data.</p>
    </div>
    <div id="jResults"></div>
  `,{sheet:"full",nav:"journey"});
  let mode="now";
  $$("[data-jmode]").forEach(b=>b.onclick=()=>{
    mode=b.dataset.jmode;
    $$("[data-jmode]").forEach(x=>x.classList.toggle("active",x===b));
    $("#jDateTime").hidden = mode==="now";
  });
  $("#jSwap").onclick=()=>{ const a=$("#jFrom"),c=$("#jTo"); [a.value,c.value]=[c.value,a.value]; toast("Swapped From and To");
    if(a.value.trim()&&c.value.trim()) runJourney(mode); };
  $("#jMyLoc").onclick=()=>requestLocation(async pos=>{
    try{ const d=await api("/stops",{lat:pos.lat.toFixed(5),lon:pos.lon.toFixed(5),limit:3});
      $("#jFrom").value=d.stops?.[0]?.name||"My location"; toast("Start: "+$("#jFrom").value,true);
    }catch{ $("#jFrom").value="My location"; }
  });
  $("#jChooseMap").onclick=()=>{
    setSheet("peek"); toast("Tap the map where you want to go");
    const handler=async e=>{
      map.off("click",handler);
      try{ const d=await api("/stops",{lat:e.latlng.lat.toFixed(5),lon:e.latlng.lng.toFixed(5),limit:3});
        const name=d.stops?.[0]?.name||"Chosen place";
        showJourney($("#jFrom")?.value||"",name);
      }catch{ showJourney("","Chosen place"); }
    };
    map.on("click",handler);
  };
  const suggestFor=(input)=>{
    let deb=null;
    input.addEventListener("input",()=>{ clearTimeout(deb); deb=setTimeout(async()=>{
      const q=input.value.trim(); const box=$("#jSuggest"); if(document.activeElement!==input){box.innerHTML="";return;}
      if(q.length<2){ box.innerHTML=""; return; }
      try{
        const d=await api("/stops",{q,limit:7});
        box.innerHTML=`<div class="suggest-list">`+(d.places||[]).map(p=>`
          <button type="button" class="row" data-sug="${esc(p.name)}"><span class="route-badge">${p.kind==="stop"?"⌖":"◎"}</span>
          <span class="grow"><span class="title">${esc(p.name)}</span><span class="sub" style="display:block">${p.kind==="stop"?"Bus stop":"Place"} · ${fmt(p.trips_a_day)} trips/day</span></span></button>`).join("")+"</div>";
        $$("[data-sug]",box).forEach(b=>b.onclick=()=>{ input.value=b.dataset.sug; box.innerHTML=""; });
      }catch{}
    },300); });
  };
  suggestFor($("#jFrom")); suggestFor($("#jTo"));
  $("#jNearby").onclick=()=>requestLocation(async pos=>{
    const box=$("#jResults"); box.innerHTML=`<div class="skeleton"></div>`;
    try{
      const d=await api("/stops",{lat:pos.lat.toFixed(5),lon:pos.lon.toFixed(5),limit:8});
      box.innerHTML=`<h3 class="section-title">Stops within walking distance</h3>`+(d.stops||[]).map(s=>`
        <div class="row"><span class="route-badge">⌖</span><span class="grow"><span class="title">${esc(s.name)}</span>
        <span class="sub" style="display:block">${s.walk_m} m · ${s.walk_min} min walk · routes ${(s.routes||[]).slice(0,5).join(", ")}</span></span>
        <button type="button" class="btn primary" data-start-here="${esc(s.name)}">Start here</button></div>`).join("");
      $$("[data-start-here]",box).forEach(b=>b.onclick=()=>{ $("#jFrom").value=b.dataset.startHere; toast("From: "+b.dataset.startHere,true); });
    }catch{ box.innerHTML=`<div class="empty">Nearby stops could not load.</div>`; }
  });
  $("#jFind").onclick=()=>runJourney(mode);
  if(from&&to){ if(atText){ const m=String(atText).match(/(\d{1,2})[:.](\d{2})/); if(m){ mode="leave"; $$("[data-jmode]").forEach(x=>x.classList.toggle("active",x.dataset.jmode==="leave")); $("#jDateTime").hidden=false; $("#jTime").value=String(m[1]).padStart(2,"0")+":"+m[2]; } } runJourney(mode); }
}
async function runJourney(mode="now"){
  const from=$("#jFrom").value.trim(), to=$("#jTo").value.trim();
  const sug=$("#jSuggest"); if(sug) sug.innerHTML=""; if(document.activeElement) document.activeElement.blur();
  const box=$("#jResults");
  if(!from||!to){ toast("Type both From and To"); return; }
  box.innerHTML=`<div class="skeleton"></div><div class="skeleton"></div>`;
  const params={from,to,max:5};
  if(mode!=="now"){ params.time=$("#jTime").value; if(mode==="arrive") params.arrive_by=true; }
  try{
    const d=await api("/plan",params);
    state.journey=d;
    setUrl({plan:from+" to "+to});
    pushRecent("journey",from+"→"+to,from+" → "+to);
    renderJourney(d,from,to);
  }catch{
    clearRouteDrawing();
    box.innerHTML=`<div class="empty">Journey could not be planned — one of those places was not recognised. Check the names (try a main stop like Koti or Secunderabad) and try again.</div>`;
  }
}
function leaveEpoch(hhmm){
  const [h,m]=String(hhmm||"").split(":").map(Number);
  if(isNaN(h)) return null;
  const now=new Date(new Date().toLocaleString("en-US",{timeZone:"Asia/Kolkata"}));
  const target=new Date(now); target.setHours(h,m||0,0,0);
  let diff=(target-now)/1000; if(diff<-3600) diff+=86400;
  return nowS()+diff;
}
function renderJourney(d,from,to){
  const box=$("#jResults"); if(!box) return;
  const opts=d.options||[];
  if(!opts.length){ clearRouteDrawing(); box.innerHTML=`<div class="empty">No buses for this journey at this time. Try Leave now, an earlier time, or a nearby main stop.</div>`; return; }
  const first=opts[0];
  state.journeyLeaveEpoch=leaveEpoch(first.leave);
  const advRoutes=[...new Set(opts.flatMap(o=>(o.legs||[]).filter(l=>l.bus).map(l=>l.bus)))];
  const adv=state.alerts.filter(a=>(a.route_ids||[]).some(r=>advRoutes.includes(String(r))));
  state.journeyOpts=opts; state.journeyFilter="best"; state.journeySel=0;
  const renderOpts=()=>{
    let list=opts.map((o,i)=>({o,i}));
    if(state.journeyFilter==="direct") list=list.filter(x=>x.o.changes===0).sort((a,b)=>a.o.total_min-b.o.total_min);
    else if(state.journeyFilter==="arrives") list.sort((a,b)=>String(a.o.arrive).localeCompare(String(b.o.arrive)));
    else if(state.journeyFilter==="onechange") list=list.filter(x=>x.o.changes<=1).sort((a,b)=>a.o.changes-b.o.changes||a.o.total_min-b.o.total_min);
    else if(state.journeyFilter==="transfers") list.sort((a,b)=>a.o.changes-b.o.changes||a.o.total_min-b.o.total_min);
    else if(state.journeyFilter==="walking") list.sort((a,b)=>a.o.walk_min-b.o.walk_min||a.o.total_min-b.o.total_min);
    else if(state.journeyFilter==="fastest") list.sort((a,b)=>a.o.total_min-b.o.total_min);
    if(!list.length) list=opts.map((o,i)=>({o,i}));
    const sel=opts[state.journeySel]||opts[0];
    const badges=(sel.legs||[]).filter(l=>l.bus).map(l=>l.bus).join(" → ");
    const firstBoard=(sel.legs||[]).find(l=>l.bus);
    box.innerHTML=`
    <div class="sticky-itin"><div style="font-weight:900;color:var(--green)">🚌 Available buses: ${opts.length} option${opts.length>1?"s":""} · Next bus: ${esc(firstBoard?.bus||"")} from ${esc(firstBoard?.board||"")} at ${esc(firstBoard?.board_at||"")}${leaveEpoch(firstBoard?.board_at)?" (in "+Math.max(0,Math.round((leaveEpoch(firstBoard.board_at)-nowS())/60))+" min)":""}</div><div class="itin-summary-top"><b>${sel.total_min} min</b><span>${esc(sel.leave)}–${esc(sel.arrive)}</span><span class="route-badge itin-badge">${esc(badges)}</span></div>
      <div class="itin-summary-sub">Board ${esc(firstBoard?.board||"")} at ${esc(firstBoard?.board_at||"")} · walk ${sel.walk_min} min total${firstBoard?.every_min?" · every ~"+firstBoard.every_min+" min":""} · fare not published in open data</div>
      <div class="btn-row" style="margin:8px 0 0">
        <button type="button" class="btn" id="jSave">★ Save</button>
        <button type="button" class="btn" id="jShare">↗ Share trip</button>
        <button type="button" class="btn" id="jCalendar">📅 Calendar hold</button>
      </div></div>
    <div class="filter-chips">${[["best","Best"],["direct","Direct"],["arrives","Arrives first"],["onechange","1 change"],["walking","Less walking"],["fastest","Fastest"]].map(([v,l])=>`<button type="button" class="chip ${state.journeyFilter===v?"on":""}" data-jfilter="${v}">${l}</button>`).join("")}</div>
    ${advisoryCardHTML(adv)}
    ${list.map(({o,i})=>ticketHTML(o,i)).join("")}
    <p class="home-note">Service run by TGSRTC. Times are timetable-based (weekday); live prediction appears at the stop board when a GPS-matched bus is coming. Fare is not published in the open feed, so BusLive does not invent one — carry small change / pass as usual.</p>`;
    $$("[data-jfilter]",box).forEach(b=>b.onclick=()=>{ state.journeyFilter=b.dataset.jfilter; renderOpts(); });
    $$("[data-j-route]",box).forEach(b=>b.onclick=()=>openRoute(b.dataset.jRoute));
    $$("[data-select-opt]",box).forEach(b=>b.onclick=()=>{ state.journeySel=Number(b.dataset.selectOpt); renderOpts(); drawJourneyMap(d,opts[state.journeySel]); });
    $$("[data-expand-leg]",box).forEach(b=>b.onclick=()=>expandLeg(b));
    const sc=$("#startCompanion"); if(sc) sc.onclick=()=>startCompanion(d,opts[state.journeySel],from,to);
    $("#jSave").onclick=()=>{
      const id=from+"→"+to;
      if(!state.savedJourneys.some(j=>j.id===id)) state.savedJourneys.unshift({id,from,to,at:Date.now()});
      store.set("journeys",state.savedJourneys); toast("Journey saved",true);
    };
    $("#jShare").onclick=()=>{
      const sel2=opts[state.journeySel]||opts[0];
      const fb=(sel2.legs||[]).find(l=>l.bus);
      const text=`${sel2.leave} · ${fb?fb.bus+" from "+fb.board:"Bus"} · arrive ${sel2.arrive} (${to}) · Service run by TGSRTC · SSK BusLive: ${deepUrl({plan:from+" to "+to})}`;
      shareLink(text,deepUrl({plan:from+" to "+to}));
    };
    $("#jCalendar").onclick=()=>{
      const sel2=opts[state.journeySel]||opts[0];
      const dt=new Date(); const [h,m]=String(sel2.leave).split(":").map(Number); dt.setHours(h,m||0,0,0);
      const end=new Date(dt.getTime()+sel2.total_min*60000);
      const f=x=>x.toISOString().replace(/[-:]/g,"").split(".")[0]+"Z";
      const ics=["BEGIN:VCALENDAR","VERSION:2.0","BEGIN:VEVENT","DTSTART:"+f(dt),"DTEND:"+f(end),
        "SUMMARY:Bus "+from+" to "+to,"DESCRIPTION:SSK BusLive journey. Service run by TGSRTC.","END:VEVENT","END:VCALENDAR"].join("\r\n");
      const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([ics],{type:"text/calendar"}));
      a.download="ssk-buslive-trip.ics"; a.click(); URL.revokeObjectURL(a.href);
      toast("Calendar hold downloaded",true);
    };
  };
  renderOpts();
  drawJourneyMap(d,opts[0]);
  startAgeTicker();
  /* no auto-scroll: the summary + first ticket must never overlap */
}
function ticketHTML(o,i){
  const busLegs=(o.legs||[]).filter(l=>l.bus);
  return `<article class="ticket" ${i===state.journeySel?'style="outline:3px solid var(--marigold)"':""}>
    <div class="ticket-top"><div class="ticket-route">
      ${busLegs.map(l=>`<button type="button" class="route-badge" data-j-route="${esc(l.bus)}" title="Open route">${esc(l.bus)}</button>`).join('<span style="font-weight:900">→</span>')}
      ${o.label?`<span class="mini-chip">${esc(o.label)}</span>`:""}
      <button type="button" class="chip ${i===state.journeySel?"on":""}" data-select-opt="${i}">${i===state.journeySel?"● Selected":"Select"}</button>
      <span class="leave-count"><small>${i===state.journeySel?"Leave in":"Leave"}</small><strong ${i===state.journeySel?'id="leaveCountdown"':""}>${i===state.journeySel?"--:--":esc(o.leave)}</strong></span>
    </div>
    <div style="font-weight:800;margin-top:7px">${esc(o.leave)} → ${esc(o.arrive)} · Wait ${esc(o.wait_min??"—")} min · Ride ${o.ride_min} min · Total ${o.total_min} min · ${o.changes===0?"direct":o.changes+" change"+(o.changes>1?"s":"")} · walk ${o.walk_min} min</div>
    <div class="mini-chips"><span class="mini-chip">${crowdWord()}</span>${leaveEpoch(o.leave)&&leaveEpoch(o.leave)<nowS()-60?'<span class="mini-chip" style="background:#fde8e8;border-color:var(--red);color:var(--red)">⚠ This bus has left — next one below</span>':""}</div></div>
    <div class="ticket-perf"></div>
    <div class="ticket-legs"><div class="itin">${(o.legs||[]).map(l=>{
      if(l.walk_min!==undefined&&!l.bus) return `<div class="itin-step"><span class="itin-dot"></span><span class="grow"><b>Walk about ${l.walk_min} min, ${l.walk_m} m</b><small style="display:block;color:var(--muted);font-weight:700">${l.role==="access"?"to your boarding stop":l.role==="egress"?"to your destination":"change of bus"} · follow the dashed line on the map</small></span></div>`;
      return `<div class="itin-step bus"><span class="itin-dot"></span><span class="grow"><span class="route-badge" style="min-width:48px">${esc(l.bus)}</span> <b>Board ${esc(l.board)}</b> at ${esc(l.board_at)}
        <small style="display:block;color:var(--muted);font-weight:700">towards ${esc(l.towards)} · ${l.stops} stops${l.every_min?" · every ~"+l.every_min+" min":""}${l.other_routes_same_stretch?.length?" · also "+l.other_routes_same_stretch.join(", "):""}</small>
        <button type="button" class="expand-btn" data-expand-leg='${esc(JSON.stringify({bus:l.bus,board:l.board,alight:l.alight}))}'>⌄ Show stops on this ride</button>
        <span class="leg-stops-slot"></span></span></div>
        <div class="itin-step getoff"><span class="itin-dot"></span><span class="grow"><b>Get off at ${esc(l.alight)}</b> · ${esc(l.arrive_at)}<small style="display:block;color:var(--red);font-weight:800">Your stop — be ready near the door</small></span></div>`;
    }).join("")}</div>
    ${i===state.journeySel?`<div class="btn-row"><button type="button" class="btn primary wide" id="startCompanion">▶ GO — start trip companion</button></div>`:""}
    </div></article>`;
}

async function expandLeg(btn){
  const slot=btn.parentElement.querySelector(".leg-stops-slot");
  if(slot.innerHTML){ slot.innerHTML=""; btn.textContent="⌄ Show stops on this ride"; return; }
  btn.textContent="Loading stops…";
  try{
    const {bus,board,alight}=JSON.parse(btn.dataset.expandLeg);
    const d=await api("/route",{route:bus});
    let best=null;
    for(const dir of d.directions||[]){
      const names=(dir.stops||[]).map(s=>s.name);
      const bi=names.findIndex(n=>n.toLowerCase().includes(board.toLowerCase().split(" ")[0]));
      const ai=names.findIndex(n=>n.toLowerCase().includes(alight.toLowerCase().split(" ")[0]));
      if(bi>=0&&ai>bi){ best=dir.stops.slice(bi,ai+1); break; }
    }
    if(!best) throw 0;
    slot.innerHTML=`<span class="leg-stops" style="display:block">${best.map((s,i)=>`<div>${i===0?"●":i===best.length-1?"◎":"○"} ${esc(s.name)}${i===best.length-2?' <b style="color:var(--red)">— one stop before yours, get ready</b>':""}</div>`).join("")}</span>`;
    btn.textContent="⌃ Hide stops";
  }catch{ slot.innerHTML=`<span class="leg-stops" style="display:block"><div>Stop list could not be matched for this leg.</div></span>`; btn.textContent="⌄ Show stops on this ride"; }
}
async function drawJourneyMap(d,opt){
  if(journeyLayer){map.removeLayer(journeyLayer);journeyLayer=null;}
  const layers=[], bounds=[];
  const A=[d.from.lat,d.from.lon], B=[d.to.lat,d.to.lon];
  bounds.push(A,B);
  const pin=(p,label,color)=>L.marker(p,{icon:L.divIcon({className:"",html:`<div style="background:${color};color:#fff;font-weight:900;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4);width:32px;height:32px;border-radius:50% 50% 50% 4px;transform:rotate(-45deg);display:grid;place-items:center"><span style="transform:rotate(45deg)">${label}</span></div>`,iconSize:[32,32],iconAnchor:[16,30]})});
  layers.push(pin(A,"A","#0d7a43").bindTooltip(esc(d.from.name)), pin(B,"B","#c1272d").bindTooltip(esc(d.to.name)));
  // resolve board/alight coords for solid leg lines (straight-line guide, labelled in UI copy)
  const busLegs=(opt.legs||[]).filter(l=>l.bus);
  for(const leg of busLegs){
    try{
      const [bs,as]=await Promise.all([
        api("/stops",{q:leg.board,limit:3}).then(x=>x.places?.[0]).catch(()=>null),
        api("/stops",{q:leg.alight,limit:3}).then(x=>x.places?.[0]).catch(()=>null),
      ]);
      if(bs&&as){
        layers.push(L.polyline([[bs.lat,bs.lon],[as.lat,as.lon]],{color:"#0b4f3a",weight:6,opacity:.85}));
        layers.push(L.marker([(bs.lat+as.lat)/2,(bs.lon+as.lon)/2],{icon:L.divIcon({className:"",html:`<div style="background:#0b4f3a;color:#fff6e5;border:2.5px solid #17251f;box-shadow:2px 2px 0 #f2a007;border-radius:9px;padding:5px 9px;font-weight:900;font-family:Archivo;white-space:nowrap">${esc(leg.bus)}</div>`,iconSize:null})}).bindTooltip(esc(leg.bus+" · "+leg.board+" → "+leg.alight)));
        layers.push(L.polyline([A,[bs.lat,bs.lon]],{color:"#5c6b62",weight:4,dashArray:"2 9"}));
        layers.push(L.polyline([[as.lat,as.lon],B],{color:"#5c6b62",weight:4,dashArray:"2 9"}));
        bounds.push([bs.lat,bs.lon],[as.lat,as.lon]);
      }
    }catch{}
  }
  journeyLayer=L.layerGroup(layers).addTo(map);
  if(bounds.length>1) fitVisible(L.latLngBounds(bounds).pad(0.1));
}

/* ---------------- saved / more ---------------- */
function showSaved(){
  state.view="saved";
  view(headHTML("★ "+esc(t("navSaved")),"Favourites, recents and saved journeys — stored only on this device.")
    +`<h3 class="section-title">${esc(t("favourites"))}</h3>${state.favourites.length?state.favourites.map(f=>savedRowHTML(f)).join(""):`<div class="empty">No favourites yet. Tap ☆ Save on any route, bus or stop.</div>`}
      <h3 class="section-title">${esc(t("savedJourneys"))}</h3>${state.savedJourneys.length?state.savedJourneys.map(j=>savedRowHTML({kind:"journey",id:j.id,label:j.from+" → "+j.to})).join(""):`<div class="empty">No saved journeys yet.</div>`}
      <h3 class="section-title">${esc(t("recents"))}</h3>${state.recents.length?state.recents.map(f=>savedRowHTML(f)).join(""):`<div class="empty">Nothing yet — search a route or stop.</div>`}
      ${state.recents.length?`<button type="button" class="btn" id="clearRecents">Clear recents</button>`:""}`,
    {sheet:"full",nav:"saved"});
  bindSavedRows();
  const c=$("#clearRecents"); if(c) c.onclick=()=>{ state.recents=[]; store.set("recents",[]); showSaved(); };
}
function showMore(){
  state.view="more";
  const items=[
    ["dashboard","▦",t("dashboard"),"Fleet out, services, GPS freshness"],
    ["nearby","◎",t("nearby"),"Live buses and stops around you"],
    ["departures","◷","Departures near me","Next buses from your nearest stop"],
    ["places","⌂","Home · Work · College","Saved places for one-tap journeys"],
    ["filters","⛃",t("filters"),"Services, accessible, off duty"],
    ["layers","▦",t("layers"),"Routes, traffic, stops, dark map"],
    ["a11y","♿",t("accessibility"),"Text size, colours, motion, theme"],
    ["lang","文","Language / భాష / زبان","English · తెలుగు · اردو (RTL)"],
    ["advisories","⚠","Road advisories","Closures & diversions (Traffic Police)"],
    ["help","?",t("help"),"How to track your bus"],
    ["sources","§",t("sources"),"Data credits and licences"],
  ];
  view(headHTML("☰ "+esc(t("navMore")),"Everything else, labelled — nothing hidden.")
    +`<div class="menu-list">${items.map(([id,ico,title,sub])=>`
      <button type="button" class="row" data-more="${id}"><span class="route-badge">${ico}</span>
      <span class="grow"><span class="title">${esc(title)}</span><span class="sub" style="display:block">${esc(sub)}</span></span><span class="end">›</span></button>`).join("")}</div>
      <div class="place-chips" id="placeChips">${placeChipsHTML()}</div>
    <div class="health-strip" id="healthStrip"></div>
      <p class="home-note">SSK BusLive by <b>SANJEEVA</b> · free, no login · works offline for the app shell; live data needs internet and is marked stale when old.</p>`,
    {sheet:"full",nav:"more"});
  updateHealth();
  bindPlaceChips();
  $$("[data-more]").forEach(b=>b.onclick=()=>{
    ({dashboard:showDashboard,nearby:showNearby,departures:showNearbyDepartures,places:showSavedPlaces,filters:showFilters,layers:showLayers,a11y:showA11y,lang:showLanguage,advisories:showAdvisories,help:showHelp,sources:showSources})[b.dataset.more]?.();
  });
}
function showDashboard(){
  state.view="dashboard";
  const buses=state.buses, live=buses.filter(isLive);
  const byService=SERVICES.map(s=>({s,n:live.filter(b=>serviceOf(b.type).key===s.key).length})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n);
  const maxS=Math.max(1,...byService.map(x=>x.n));
  const byStatus=Object.entries(STATUS_LABEL).map(([k,label])=>({label,n:buses.filter(b=>b.st===k).length}));
  const fresh=[["< 1 min",buses.filter(b=>state.feedT-b.t<60).length],["1–5 min",buses.filter(b=>{const a=state.feedT-b.t;return a>=60&&a<300;}).length],["5–15 min",buses.filter(b=>{const a=state.feedT-b.t;return a>=300&&a<900;}).length],["> 15 min",buses.filter(b=>state.feedT-b.t>=900).length]];
  const moving=buses.filter(b=>b.st==="M").length;
  view(headHTML("▦ "+esc(t("dashboard")),"Live fleet picture — every number from the current feed, nothing invented.")
    +`<div class="kpi-grid">
      <div class="kpi"><small>Live now (GPS &lt;5 min)</small><strong>${fmt(live.length)}</strong></div>
      <div class="kpi"><small>Buses reporting</small><strong>${fmt(buses.length)}</strong></div>
      <div class="kpi"><small>Moving</small><strong>${fmt(moving)}</strong></div>
      <div class="kpi"><small>Off duty (parked 45+ min)</small><strong>${fmt(state.counts.offDuty)}</strong></div>
      <div class="kpi"><small>City live</small><strong>${fmt(state.counts.city)}</strong></div>
      <div class="kpi"><small>District live</small><strong>${fmt(state.counts.district)}</strong></div>
      <div class="kpi"><small>Feed updated</small><strong style="font-size:1.1rem">${esc(timeIST(state.feedT))} IST</strong></div>
      <div class="kpi"><small>Newest GPS age</small><strong>${esc(state.status?.newest_fix_age_s??"—")}s</strong></div>
    </div>
    <h3 class="section-title">Live buses by service</h3>
    ${byService.map(({s,n})=>`<div class="bar-row"><span class="lbl"><span class="legend-dot" style="background:${state.a11y.cb?s.cb:s.color};display:inline-grid;vertical-align:-4px;margin-inline-end:6px">${s.icon}</span>${esc(s.label)}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${n/maxS*100}%;background:${state.a11y.cb?s.cb:s.color}"></span></span><b>${fmt(n)}</b></div>`).join("")}
    <h3 class="section-title">GPS freshness</h3>
    ${fresh.map(([label,n])=>`<div class="bar-row"><span class="lbl">${label}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${n/Math.max(1,buses.length)*100}%;background:var(--green)"></span></span><b>${fmt(n)}</b></div>`).join("")}
    <h3 class="section-title">Bus status</h3>
    <div class="fact-chips">${byStatus.map(x=>`<span class="fact-chip"><small>${esc(x.label)}</small>${fmt(x.n)}</span>`).join("")}</div>
    <h3 class="section-title">Network (timetable)</h3>
    <div class="fact-chips">
      <span class="fact-chip"><small>Routes</small>7,881</span>
      <span class="fact-chip"><small>Stops</small>14,811</span>
      <span class="fact-chip"><small>Trips</small>56,977</span>
      <span class="fact-chip"><small>Timetable</small>TGSRTC GTFS, Sep 2026</span>
      <span class="fact-chip"><small>Depot chart</small>Depot not published in open feed</span>
    </div>
    <p class="home-note">Source: reclaim.city live feed + TGSRTC open data. <button type="button" class="btn" id="dashRefresh">↻ Refresh now</button></p>`,
    {sheet:"full",nav:"more"});
  $("#dashRefresh").onclick=async()=>{ await loadLive(); showDashboard(); toast("Dashboard refreshed",true); };
}
function showFilters(){
  state.view="filters";
  const live=state.buses.filter(isLive);
  const counts=Object.fromEntries(SERVICES.map(s=>[s.key,live.filter(b=>serviceOf(b.type).key===s.key).length]));
  const accessibleN=state.buses.filter(isAccessible).length;
  view(headHTML("⛃ "+esc(t("filters")),"Show only the buses you want. Counts are live now.")
    +SERVICES.map(s=>`
      <button type="button" class="setting-row" role="switch" aria-checked="${state.serviceOn.has(s.key)}" data-svc="${esc(s.key)}">
        <span class="legend-dot" style="background:${state.a11y.cb?s.cb:s.color};width:30px;height:30px">${s.icon}</span>
        <span class="grow"><span class="title">${esc(s.label)}</span><span class="sub" style="display:block">${s.city?"Hyderabad city":"District"} · ${fmt(counts[s.key])} live</span></span>
        <span class="switch"></span></button>`).join("")
    +`<button type="button" class="setting-row" role="switch" aria-checked="${state.accessibleOnly}" id="fAccessible">
        <span class="grow"><span class="title">♿ ${esc(t("accessible"))}</span><span class="sub" style="display:block">${accessibleN?fmt(accessibleN)+" low-floor buses in feed":"Low-floor flag not published in the current feed"}</span></span><span class="switch"></span></button>
      <button type="button" class="setting-row" role="switch" aria-checked="${state.showOffDuty}" id="fOffDuty">
        <span class="grow"><span class="title">${esc(t("offDuty"))}</span><span class="sub" style="display:block">Grey buses parked 45+ min · ${fmt(state.counts.offDuty)} now</span></span><span class="switch"></span></button>
      <div class="btn-row" style="position:sticky;bottom:0;background:var(--paper2);padding:10px 0">
        <button type="button" class="btn wide" id="fReset">${esc(t("reset"))}</button>
        <button type="button" class="btn primary wide" id="fApply">${esc(t("apply"))}</button></div>`,
    {sheet:"full",nav:"more"});
  $$("[data-svc]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.svc;
    state.serviceOn.has(k)?state.serviceOn.delete(k):state.serviceOn.add(k);
    b.setAttribute("aria-checked",state.serviceOn.has(k)); busCanvas.redraw();
  });
  $("#fAccessible").onclick=e=>{ state.accessibleOnly=!state.accessibleOnly; e.currentTarget.setAttribute("aria-checked",state.accessibleOnly); busCanvas.redraw();
    if(state.accessibleOnly&&!accessibleN) toast("No accessible flag in feed right now — showing none is honest, not a bug"); };
  $("#fOffDuty").onclick=e=>{ state.offDutyExplicit=true; state.showOffDuty=!state.showOffDuty; e.currentTarget.setAttribute("aria-checked",state.showOffDuty); busCanvas.redraw(); };
  $("#fReset").onclick=()=>{ state.serviceOn=new Set(SERVICES.map(s=>s.key)); state.accessibleOnly=false; state.showOffDuty=true; busCanvas.redraw(); showFilters(); toast("Filters reset",true); };
  $("#fApply").onclick=()=>{ goHome(); toast("Filters applied — "+fmt(visibleBuses().length)+" buses on map",true); };
}
function showLayers(){
  state.view="layers";
  const rows=[
    ["liveBuses","Live buses","Every reporting bus, coloured by service"],
    ["routes","Bus routes","Selected route line on the map"],
    ["traffic","Traffic (observed)","Road advisories & diversions layer"],
    ["routeNumbers","Route numbers","Labels where the route is known"],
    ["stops","Bus stops","Stop dots when zoomed in (tap a stop)"],
    ["termini","Termini","A/B end pins of the open route/journey"],
    ["dark","Dark map","Dark basemap (or set Auto in Accessibility)"],
  ];
  view(headHTML("▦ "+esc(t("layers")),"Map layers, labelled.")
    +rows.map(([k,title,sub])=>`
      <button type="button" class="setting-row" role="switch" aria-checked="${!!state.layers[k]}" data-layer="${k}">
      <span class="grow"><span class="title">${esc(title)}</span><span class="sub" style="display:block">${esc(sub)}</span></span><span class="switch"></span></button>`).join("")
    +`<button type="button" class="row" id="layerDash"><span class="route-badge">▦</span><span class="grow"><span class="title">${esc(t("dashboard"))}</span></span><span class="end">›</span></button>
      <button type="button" class="setting-row" role="switch" aria-checked="${state.autoRefresh!==false}" id="autoRefreshRow">
      <span class="grow"><span class="title">Auto-refresh live buses</span><span class="sub" style="display:block">Every 12 seconds while the page is visible</span></span><span class="switch"></span></button>
      <button type="button" class="btn primary" id="refreshTimetables" style="width:100%">↻ Refresh timetables & live data</button>`,
    {sheet:"full",nav:"more"});
  $$("[data-layer]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.layer; state.layers[k]=!state.layers[k];
    b.setAttribute("aria-checked",state.layers[k]);
    if(k==="dark") setTiles();
    if(k==="traffic") drawTraffic();
    if(k==="stops") refreshStopDots();
    if(k==="routes"&&state.route) drawRouteLine(state.route.directions[state.routeDir].stops);
    busCanvas.redraw();
  });
  $("#layerDash").onclick=showDashboard;
  $("#autoRefreshRow").onclick=e=>{ state.autoRefresh=state.autoRefresh===false?true:false; e.currentTarget.setAttribute("aria-checked",state.autoRefresh); toast("Auto-refresh "+(state.autoRefresh?"on":"off")); };
  $("#refreshTimetables").onclick=async()=>{ await Promise.all([loadLive(true),loadAlerts()]); toast("Live data & timetables refreshed",true); };
}
function showA11y(){
  state.view="a11y"; const a=state.a11y;
  view(headHTML("♿ "+esc(t("accessibility")),"Saved on this device.")
    +`<h3 class="section-title">Text size</h3><div class="seg3" id="aText">
        ${[["standard","Standard"],["large","Large"],["xlarge","Extra large"]].map(([v,l])=>`<button type="button" data-v="${v}" class="${a.text===v?"active":""}">${l}</button>`).join("")}</div>
      ${[["cb","Colour-blind-safe bus colours","Okabe–Ito palette + letter on every bus"],
         ["contrast","Stronger contrast","Darker text, thicker borders"],
         ["motion","Reduce motion","No pulsing or flying animations"],
         ["zoom","Show zoom buttons","＋ / − buttons on the map"]].map(([k,title,sub])=>`
        <button type="button" class="setting-row" role="switch" aria-checked="${!!a[k]}" data-a11y="${k}">
        <span class="grow"><span class="title">${esc(title)}</span><span class="sub" style="display:block">${esc(sub)}</span></span><span class="switch"></span></button>`).join("")}
      <h3 class="section-title">Map theme</h3><div class="seg3" id="aTheme">
        ${[["auto","Auto"],["light","Light"],["dark","Dark"]].map(([v,l])=>`<button type="button" data-v="${v}" class="${a.theme===v?"active":""}">${l}</button>`).join("")}</div>`,
    {sheet:"full",nav:"more"});
  $$("#aText button").forEach(b=>b.onclick=()=>{ a.text=b.dataset.v; saveA11y(); showA11y(); });
  $$("#aTheme button").forEach(b=>b.onclick=()=>{ a.theme=b.dataset.v; saveA11y(); setTiles(); showA11y(); });
  $$("[data-a11y]").forEach(b=>b.onclick=()=>{ const k=b.dataset.a11y; a[k]=!a[k]; b.setAttribute("aria-checked",a[k]); saveA11y(); busCanvas.redraw(); });
}
function saveA11y(){
  store.set("a11y",state.a11y); applyA11y();
}
function applyA11y(){
  const a=state.a11y;
  document.documentElement.style.setProperty("--font-scale",a.text==="large"?1.14:a.text==="xlarge"?1.28:1);
  document.body.classList.toggle("contrast",!!a.contrast);
  document.body.classList.toggle("reduce-motion",!!a.motion);
  $("#zoomCtl").hidden=!a.zoom;
}
function showLanguage(){
  openDialog(`<h2>Language / భాష / زبان</h2><p>UI language. Stop and route names stay as printed on the bus.</p>
    <div class="lang-menu">${Object.entries(LANG_NAMES).map(([code,name])=>`
      <button type="button" class="row" data-lang="${code}"><span class="route-badge">${code==="en"?"EN":code==="te"?"తె":"اردو"}</span>
      <span class="grow"><span class="title">${esc(name)}</span><span class="sub" style="display:block">${code==="ur"?"Full right-to-left layout":code==="te"?"తెలుగు ఇంటర్‌ఫేస్":"English interface"}</span></span>
      <span class="end">${lang===code?"●":"›"}</span></button>`).join("")}</div>
    <div class="btn-row"><button type="button" class="btn wide" data-close-dialog>${esc(t("close"))}</button></div>`);
  $$("[data-lang]").forEach(b=>b.onclick=()=>{ lang=b.dataset.lang; applyLang(); closeDialog(); refreshCurrent(); toast(LANG_NAMES[lang],true); });
}
function showAdvisories(){
  state.view="advisories";
  view(headHTML("⚠ Road advisories","Hyderabad Traffic Police closures & diversions affecting buses.")
    +(state.alerts.length?state.alerts.map(a=>`
      <div class="advisory-card"><b>${esc(a.place||"Hyderabad")} — ${esc(a.type||"advisory")}</b><br>
      ${esc(String(a.text||"").replace(/\s+/g," ").slice(0,700))}<br>
      <small>${esc(a.agency||"")} · affects ${(a.route_ids||[]).length} routes</small>
      ${a.source_url?` · <a href="${/^https:/.test(a.source_url||"")?esc(a.source_url):"#"}" target="_blank" rel="noopener">Official post</a>`:""}
      <div class="btn-row"><button type="button" class="btn" data-adv-map>Show on map (traffic layer)</button></div></div>`).join("")
      :`<div class="empty">No active road advisories in the feed right now.</div>`),
    {sheet:"full",nav:"more"});
  $$("[data-adv-map]").forEach(b=>b.onclick=()=>{ state.layers.traffic=true; drawTraffic(); goHome(); toast("Traffic layer on",true); });
}
function showHelp(){
  openDialog(`<h2>${esc(t("how"))}</h2>
    <ul>
      <li><b>By bus number:</b> type the number painted on the bus, e.g. TS08Z0291, then tap it to follow it.</li>
      <li><b>By route:</b> type 219, 8A or 10H for the route, its stops and live buses.</li>
      <li><b>By stop:</b> type Charminar, Koti or Secunderabad — or tap a stop dot when zoomed in — for the departures board.</li>
      <li><b>By journey:</b> type “Koti to Hitech City” or use the Journey tab.</li>
      <li>Bus colour = service (see Legend — name + letter, never colour alone). Grey = off duty, parked.</li>
      <li>All / City / District switches between Hyderabad city buses and district services.</li>
      <li>★ Save favourites, share any route/bus/stop/journey link, and set an alert for your bus.</li>
    </ul>
    <p>Free, no app, no login. Positions come from TGSRTC live tracking via open data. This is an independent SSK map, not TGSRTC's Gamyam app.</p>
    <div class="btn-row"><button type="button" class="btn primary wide" data-close-dialog>Got it</button></div>`);
}
function showSources(){
  openDialog(`<h2>${esc(t("sources"))}</h2>
    <ul>
      <li>Live bus GPS, bus details, feed health & transit API: <a href="https://maps.reclaim.city/tgsrtc/" target="_blank" rel="noopener">reclaim.city</a> (credited as requested), built on TGSRTC open data.</li>
      <li>Timetable: TGSRTC GTFS (Sep 2026) — 7,881 routes · 14,811 stops · 56,977 trips.</li>
      <li>Basemap: © OpenStreetMap contributors, Reference map credits also include Survey of India / DataMeet (CC BY), OpenFreeMap and OpenMapTiles.</li>
      <li>Road advisories: Hyderabad / Cyberabad / Malkajgiri Traffic Police via reclaim.city traffic feed.</li>
      <li>Crowding research reference: Hyderabad Urban Observatory (IIIT-H). Live occupancy is not in the open feed and is never invented here.</li>
    </ul>
    <p><b>Honest limits:</b> many buses report GPS without a matched route in the open feed; depot, make, fare and live occupancy are not published there. BusLive labels scheduled vs live, derived speed, and stale data instead of guessing.</p>
    <div class="btn-row"><button type="button" class="btn primary wide" data-close-dialog>${esc(t("close"))}</button></div>`);
}
function suggestCorrection(subject,isReport=false){
  openDialog(`<h2>${isReport?"Report a problem":"Suggest a correction"}</h2>
    <p>About: <b>${esc(subject)}</b>. Write what is wrong. It is saved on this device and you can share it — BusLive has no server, so nothing is sent silently.</p>
    <textarea id="corrText" placeholder="e.g. This stop name board says… / bus was not at the shown place…"></textarea>
    <div class="btn-row">
      <button type="button" class="btn wide" data-close-dialog>${esc(t("close"))}</button>
      <button type="button" class="btn primary wide" id="corrSend">Save & share</button>
    </div>`);
  $("#corrSend").onclick=async()=>{
    const text=$("#corrText").value.trim();
    if(!text){ toast("Write the correction first"); return; }
    const list=store.get("corrections",[]); list.unshift({subject,text,at:Date.now()}); store.set("corrections",list);
    closeDialog();
    await shareLink("SSK BusLive correction: "+subject, location.href);
    toast("Saved on device — thank you",true);
  };
}

/* ---------------- location & nearby ---------------- */
function requestLocation(onOk){
  if(!navigator.geolocation){ toast("Location is not available in this browser"); return; }
  toast("Finding your location… allow permission if asked");
  navigator.geolocation.getCurrentPosition(
    pos=>{
      state.myPos={lat:pos.coords.latitude,lon:pos.coords.longitude};
      if(myMarker) map.removeLayer(myMarker);
      myMarker=L.circleMarker([state.myPos.lat,state.myPos.lon],{radius:10,color:"#fff",weight:3,fillColor:"#1455a3",fillOpacity:1}).addTo(map).bindTooltip("You are here");
      map.flyTo([state.myPos.lat,state.myPos.lon],15,{duration:state.a11y.motion?0:0.7});
      toast("Location found",true);
      onOk?.(state.myPos);
    },
    err=>{
      const msg=err.code===1?"Location permission denied. Enable it in browser settings, or search a stop by name — everything else still works."
        :err.code===2?"Location unavailable right now. Try again outdoors, or search by name."
        :"Location timed out. Try again, or search by name.";
      toast(msg);
      const box=$("#nearbyResults"); if(box) box.innerHTML=`<div class="empty">${esc(msg)}</div>`;
    },
    {enableHighAccuracy:true,timeout:12000,maximumAge:60000}
  );
}
function showNearby(){
  state.view="nearby";
  view(headHTML("◎ "+esc(t("nearby")),"Live buses and stops around you, with walking distance.")
    +`<button type="button" class="btn primary" id="nearbyGo" style="width:100%;min-height:58px">◎ Use my location</button>
      <div id="nearbyResults">${state.myPos?"":`<div class="empty">Tap the button — we will ask permission and tell you clearly if it is denied.</div>`}</div>`,
    {sheet:"full",nav:"more"});
  const run=async pos=>{
    const box=$("#nearbyResults"); box.innerHTML=`<div class="skeleton"></div><div class="skeleton"></div>`;
    const nearBuses=state.buses.filter(isLive)
      .map(b=>({b,d:haversine(pos.lat,pos.lon,b.lat,b.lon)}))
      .filter(x=>x.d<3000).sort((a,b)=>a.d-b.d).slice(0,10);
    let stopsHTML="";
    try{
      const d=await api("/stops",{lat:pos.lat.toFixed(5),lon:pos.lon.toFixed(5),limit:8});
      stopsHTML=`<h3 class="section-title">Stops near you</h3>`+(d.stops||[]).map(s=>`
        <button type="button" class="row" data-open-stop='${esc(JSON.stringify({name:s.name,lat:s.lat,lon:s.lon,id:s.id}))}'>
        <span class="route-badge">⌖</span><span class="grow"><span class="title">${esc(s.name)}</span>
        <span class="sub" style="display:block">${s.walk_m} m · ${s.walk_min} min walk · routes ${(s.routes||[]).slice(0,6).join(", ")}</span></span><span class="end">›</span></button>`).join("");
    }catch{ stopsHTML=`<div class="empty">Nearby stops could not load.</div>`; }
    box.innerHTML=stopsHTML+`<h3 class="section-title">Live buses near you (3 km)</h3>`+
      (nearBuses.length?nearBuses.map(({b,d})=>busRowHTML(b).replace("</button>",`<span class="end" style="margin-inline-start:8px">${d<1000?Math.round(d)+" m":(d/1000).toFixed(1)+" km"}<small>away</small></span></button>`)).join("")
        :`<div class="empty">No live bus within 3 km right now.</div>`);
    bindBusRows(box); bindStopRows(box);
  };
  $("#nearbyGo").onclick=()=>requestLocation(run);
  if(state.myPos) run(state.myPos);
}

/* ---------------- alert me ---------------- */
function alertDialog(b){
  openDialog(`<h2>🔔 Alert me — ${esc(b.veh)}</h2>
    <p>Get an in-app alert (and a browser notification if you allow it) when this bus is close to your stop. Works while this page stays open — that limit is stated honestly.</p>
    <label class="j-field"><span class="dotB"></span><input id="alertStop" placeholder="Your stop — e.g. Koti" autocomplete="off"></label>
    <h3 class="section-title">Alert when within</h3>
    <div class="seg3" id="alertMins">${[3,5,10].map(m=>`<button type="button" data-m="${m}" class="${m===5?"active":""}">${m} min</button>`).join("")}</div>
    <div class="btn-row"><button type="button" class="btn wide" data-close-dialog>${esc(t("close"))}</button>
    <button type="button" class="btn primary wide" id="alertSet">Set alert</button></div>`);
  let mins=5;
  $$("#alertMins button").forEach(x=>x.onclick=()=>{ mins=Number(x.dataset.m); $$("#alertMins button").forEach(y=>y.classList.toggle("active",y===x)); });
  $("#alertSet").onclick=async()=>{
    const stopName=$("#alertStop").value.trim();
    if(!stopName){ toast("Type your stop first"); return; }
    try{
      const d=await api("/stops",{q:stopName,limit:3});
      const s=d.places?.[0]; if(!s) throw 0;
      state.alertWatch={reg:b.veh,stopName:s.name,lat:s.lat,lon:s.lon,mins,fired:false};
      if("Notification" in window && Notification.permission==="default") Notification.requestPermission().catch(()=>{});
      closeDialog();
      toast(`Alert set: ${b.veh} within ~${mins} min of ${s.name}`,true);
      checkAlertWatch();
    }catch{ toast("Stop not found — check the name"); }
  };
}
function checkAlertWatch(){
  const w=state.alertWatch; if(!w||w.fired) return;
  const b=state.byReg.get(w.reg); if(!b) return;
  const dist=haversine(b.lat,b.lon,w.lat,w.lon);
  const speedKmh=Math.max(8,b.spd||b.derivedSpeed||18);
  const etaMin=dist/1000/speedKmh*60;
  if(etaMin<=w.mins){
    w.fired=true;
    const msg=`🚌 ${w.reg} is about ${Math.max(1,Math.round(etaMin))} min from ${w.stopName} (estimated from GPS distance & speed). Get ready!`;
    toast(msg,true);
    if("Notification" in window && Notification.permission==="granted"){
      try{ new Notification("SSK BusLive alert",{body:msg}); }catch{}
    }
  }
}


/* ---------------- Apple-Maps-class patterns (original implementation) ---------------- */
function showMapStyle(){
  openDialog(`<h2>Map style</h2><p>Standard, satellite or dark — your choice is saved.</p>
    ${[["standard","Standard","Streets & labels, warm paper"],["satellite","Satellite","Aerial imagery (Esri)"],["dark","Dark","Night-friendly dark map"]].map(([v,l,s])=>`
    <button type="button" class="row" data-style="${v}"><span class="route-badge">${v==="satellite"?"◉":v==="dark"?"☾":"☀"}</span>
    <span class="grow"><span class="title">${l}</span><span class="sub" style="display:block">${s}</span></span><span class="end">${state.mapStyle===v?"●":"›"}</span></button>`).join("")}
    <div class="btn-row"><button type="button" class="btn wide" data-close-dialog>${esc(t("close"))}</button></div>`);
  $$("[data-style]").forEach(b=>b.onclick=()=>{
    state.mapStyle=b.dataset.style; localStorage.setItem("buslive-mapstyle",state.mapStyle);
    setTiles(); closeDialog(); toast("Map style: "+b.dataset.style,true);
  });
}
const PLACE_DEFS=[["home","⌂ Home"],["work","▣ Work"],["college","🎓 College"]];
function placeChipsHTML(){
  return PLACE_DEFS.map(([k,label])=>{
    const p=state.savedPlaces[k];
    return `<button type="button" class="chip" data-place="${k}">${label}${p?` <small>${esc(p.name)}</small>`:` <small>set</small>`}</button>`;
  }).join("");
}
function bindPlaceChips(){
  $$("[data-place]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.place, p=state.savedPlaces[k];
    if(p) showJourney("",p.name); else setSavedPlace(k);
  });
}
function setSavedPlace(kind){
  const label=PLACE_DEFS.find(x=>x[0]===kind)[1];
  openDialog(`<h2>${label}</h2><p>Type the stop or place name. One tap later plans a journey there.</p>
    <label class="j-field"><span class="dotB"></span><input id="placeInput" placeholder="e.g. Koti / Miyapur / your college stop" autocomplete="off"></label>
    <div class="btn-row"><button type="button" class="btn wide" data-close-dialog>${esc(t("close"))}</button>
    <button type="button" class="btn primary wide" id="placeSave">Save place</button></div>`);
  $("#placeSave").onclick=async()=>{
    const name=$("#placeInput").value.trim(); if(!name){ toast("Type a place first"); return; }
    let resolved=name;
    try{ const d=await api("/stops",{q:name,limit:3}); if(d.places?.[0]) resolved=d.places[0].name; }catch{}
    state.savedPlaces[kind]={name:resolved}; store.set("places",state.savedPlaces);
    closeDialog(); toast(label+" saved: "+resolved,true); refreshCurrent();
  };
}
function showSavedPlaces(){
  state.view="places";
  view(headHTML("⌂ Home · Work · College","Saved places — one tap plans the journey. Stored only on this device.")
    +PLACE_DEFS.map(([k,label])=>{const p=state.savedPlaces[k];return `
      <div class="row"><span class="route-badge">${label.split(" ")[0]}</span>
      <span class="grow"><span class="title">${esc(label)}</span><span class="sub" style="display:block">${p?esc(p.name):"Not set yet"}</span></span>
      ${p?`<button type="button" class="btn primary" data-place-go="${k}">Journey</button>`:""}
      <button type="button" class="btn" data-place-set="${k}">${p?"Change":"Set"}</button></div>`;}).join("")
    +`<h3 class="section-title">My stops</h3>${state.favourites.filter(f=>f.kind==="stop").map(f=>savedRowHTML(f)).join("")||`<div class="empty">Save a stop with ☆ to build your collection.</div>`}
      <h3 class="section-title">My routes</h3>${state.favourites.filter(f=>f.kind==="route").map(f=>savedRowHTML(f)).join("")||`<div class="empty">Save a route with ☆ to build your collection.</div>`}`,
    {sheet:"full",nav:"more"});
  bindSavedRows();
  $$("[data-place-set]").forEach(b=>b.onclick=()=>setSavedPlace(b.dataset.placeSet));
  $$("[data-place-go]").forEach(b=>b.onclick=()=>showJourney("",state.savedPlaces[b.dataset.placeGo].name));
}
function showNearbyDepartures(){
  state.view="departures";
  view(headHTML("◷ Departures near me","Next buses from your nearest stop — live first, scheduled labelled.")
    +`<button type="button" class="btn primary" id="depGo" style="width:100%;min-height:58px">◎ Use my location</button><div id="depNear"></div>`,
    {sheet:"full",nav:"more"});
  const run=async pos=>{
    const box=$("#depNear"); box.innerHTML=`<div class="skeleton"></div>`;
    try{
      const d=await api("/stops",{lat:pos.lat.toFixed(5),lon:pos.lon.toFixed(5),limit:5});
      const s=d.stops?.[0]; if(!s) throw 0;
      box.innerHTML=`<p class="home-note">Nearest stop: <b>${esc(s.name)}</b> · ${s.walk_m} m · ${s.walk_min} min walk</p><div id="depBoard"><div class="skeleton"></div></div>`;
      const dep=await api("/departures",{stop:s.id||s.name,limit:40,window_min:90});
      renderDepartures(dep,s);
    }catch{ box.innerHTML=`<div class="empty">Departures could not load. Search your stop by name instead.</div>`; }
  };
  $("#depGo").onclick=()=>requestLocation(run);
  if(state.myPos) run(state.myPos);
}
function startCompanion(d,opt,from,to){
  const legs=opt.legs||[];
  const steps=[];
  legs.forEach(l=>{
    if(l.walk_min!==undefined&&!l.bus) steps.push({kind:"walk",title:`Walk ${l.walk_min} min (${l.walk_m} m)`,sub:l.role==="egress"?"to "+to:"to your boarding stop"});
    else if(l.bus){
      steps.push({kind:"board",title:`Board ${l.bus} at ${l.board}`,sub:`${l.board_at} · towards ${l.towards}`});
      steps.push({kind:"ride",title:`Ride ${l.stops} stops`,sub:`get off at ${l.alight} · ${l.arrive_at}`,alight:l.alight});
    }
  });
  state.companion={steps,i:0,from,to,leave:opt.leave,arrive:opt.arrive,watchId:null,alerted:false};
  state.journeyLeaveEpoch=leaveEpoch(opt.leave);
  renderCompanion();
}
function renderCompanion(){
  const c=state.companion; if(!c) return;
  state.view="companion";
  const step=c.steps[c.i];
  view(headHTML("▶ Trip companion",`${esc(c.from)} → ${esc(c.to)} · leave ${esc(c.leave)} · arrive ${esc(c.arrive)}`)
    +(step?`<div class="next-action-bar">${step.kind==="ride"?`Stay on — get off at ${esc(step.alight||"")} · alert one stop before`:step.kind==="board"?`Board now: ${esc(step.title)}`:`Next: ${esc(step.title)}`}</div><div class="companion"><small>Step ${c.i+1} of ${c.steps.length} · leave in <span id="leaveCountdown">--:--</span></small>
      <strong>${esc(step.title)}</strong><span>${esc(step.sub||"")}</span></div>
      <div class="itin">${c.steps.map((s,i)=>`<div class="itin-step ${s.kind==="ride"?"getoff":s.kind==="board"?"bus":""}" style="${i<c.i?"opacity:.45":""}">
        <span class="itin-dot"></span><span class="grow"><b>${esc(s.title)}</b><small style="display:block;color:var(--muted);font-weight:700">${esc(s.sub||"")}</small></span>
        ${i===c.i?'<span class="mini-chip">Now</span>':i<c.i?'<span class="mini-chip">Done</span>':""}</div>`).join("")}</div>
      <div class="btn-row">
        <button type="button" class="btn primary wide" id="compNext">${c.i>=c.steps.length-1?"Finish trip":"Done — next step"}</button>
        <button type="button" class="btn" id="compShare">↗ Share ETA</button>
      </div>
      <button type="button" class="btn" id="compAlert" style="width:100%">🔔 Get-off alert (uses my location while page open)</button>`
    :`<div class="empty">Trip complete. Safe journey!</div>`),
    {sheet:"half",nav:"journey"});
  startAgeTicker();
  const cd0=$("#leaveCountdown"); if(cd0&&state.journeyLeaveEpoch){const s=Math.max(0,state.journeyLeaveEpoch-nowS());cd0.textContent=Math.floor(s/60)+":"+String(s%60).padStart(2,"0");}
  const nx=$("#compNext"); if(nx) nx.onclick=()=>{ c.i++; if(c.i>=c.steps.length){ stopCompanionWatch(); toast("Trip complete 🎉",true); goHome(); } else renderCompanion(); };
  const sh=$("#compShare"); if(sh) sh.onclick=()=>shareLink(`My bus trip ${c.from} → ${c.to}, arrive ${c.arrive} — SSK BusLive`,deepUrl({plan:c.from+" to "+c.to}));
  const al=$("#compAlert"); if(al) al.onclick=()=>startGetOffAlert();
}
function stopCompanionWatch(){
  const c=state.companion;
  if(c?.watchId!==null&&c?.watchId!==undefined) navigator.geolocation?.clearWatch(c.watchId);
  if(c) c.watchId=null;
}
async function startGetOffAlert(){
  const c=state.companion; if(!c) return;
  const ride=c.steps.find(s=>s.kind==="ride"&&s.alight);
  if(!ride){ toast("No bus leg in this trip"); return; }
  let target=null;
  try{ const d=await api("/stops",{q:ride.alight,limit:3}); target=d.places?.[0]; }catch{}
  if(!target){ toast("Get-off stop not resolved"); return; }
  if(!navigator.geolocation){ toast("Location unavailable in this browser"); return; }
  if("Notification" in window&&Notification.permission==="default") Notification.requestPermission().catch(()=>{});
  toast("Get-off alert on for "+ride.alight+" — keep this page open",true);
  stopCompanionWatch();
  c.watchId=navigator.geolocation.watchPosition(pos=>{
    const dist=haversine(pos.coords.latitude,pos.coords.longitude,target.lat,target.lon);
    if(dist<600&&!c.alerted){
      c.alerted=true;
      const msg=`🔔 Get ready — ${ride.alight} is about ${Math.round(dist)} m away.`;
      toast(msg,true);
      if("Notification" in window&&Notification.permission==="granted"){ try{new Notification("SSK BusLive — get off soon",{body:msg});}catch{} }
      stopCompanionWatch();
    }
  },()=>toast("Location denied — get-off alert cannot run. Watch the stop names instead."),{enableHighAccuracy:true,maximumAge:10000});
}

/* ---------------- legend & controls ---------------- */
function renderLegend(){
  const live=state.buses.filter(isLive);
  $("#legendCard").innerHTML=`<h3>${esc(t("legendTitle"))}</h3>`+
    SERVICES.map(s=>{const n=live.filter(b=>serviceOf(b.type).key===s.key).length; if(!n) return "";
      return `<div class="legend-row"><span class="legend-dot" style="background:${state.a11y.cb?s.cb:s.color}">${s.icon}</span>${esc(s.label)}<b>${fmt(n)}</b></div>`;}).join("")
    +`<div class="legend-row"><span class="legend-dot" style="background:#8d938e">·</span>${esc(t("offDuty"))}<b>${fmt(state.counts.offDuty)}</b></div>
      <p class="home-note">Tap a cluster to zoom in. Tap any bus for details.</p>`;
}
function bindChrome(){
  $$("#scopeSeg .seg").forEach(b=>b.onclick=()=>{
    state.scope=b.dataset.scope;
    $$("#scopeSeg .seg").forEach(x=>x.classList.toggle("active",x===b));
    busCanvas.redraw();
    if(state.scope==="city") map.flyTo([17.42,78.47],11,{duration:state.a11y.motion?0:0.8});
    else if(state.scope==="district") map.flyTo([17.9,79.0],8,{duration:state.a11y.motion?0:0.8});
    else map.flyTo([17.6,78.9],9,{duration:state.a11y.motion?0:0.8});
    toast((state.scope==="all"?"All Telangana":state.scope==="city"?"Hyderabad city buses":"District buses")+" · "+fmt(state.counts[state.scope])+" live");
  });
  $("#locBtn").onclick=()=>requestLocation(()=>showNearby());
  $("#focusDone").onclick=()=>goHome();
  $("#compassBtn").onclick=()=>{ flyToVisible([17.42,78.47],11); toast("North up — Hyderabad overview"); };
  $("#styleBtn").onclick=showMapStyle;
  $("#layersBtn").onclick=showLayers;
  $("#filtersBtn").onclick=showFilters;
  $("#legendBtn").onclick=()=>{ const c=$("#legendCard"); c.hidden=!c.hidden; $("#legendBtn").classList.toggle("on",!c.hidden); if(!c.hidden) renderLegend(); };
  $("#langBtn").onclick=showLanguage;
  $("#livePill").onclick=showDashboard;
  $("#zoomIn").onclick=()=>map.zoomIn();
  $("#zoomOut").onclick=()=>map.zoomOut();
  $$("#bottomNav button").forEach(b=>b.onclick=()=>{
    const n=b.dataset.nav;
    if(n==="map") goHome();
    else if(n==="search"){ goHome(); setTimeout(()=>{ setSheet("full"); $("#mainSearch")?.focus(); },60); }
    else if(n==="journey") showJourney();
    else if(n==="saved") showSaved();
    else if(n==="more") showMore();
  });
  // sheet drag: peek / half / full + swipe down to peek
  const handle=$("#sheetHandle"); let startY=null;
  handle.addEventListener("pointerdown",e=>{ startY=e.clientY; handle.setPointerCapture(e.pointerId); });
  handle.addEventListener("pointerup",e=>{
    if(startY===null) return;
    const dy=e.clientY-startY; startY=null;
    const order=["peek","half","full"]; let i=order.indexOf(state.sheetState);
    if(dy<-36) i=Math.min(2,i+1); else if(dy>36) i=Math.max(0,i-1);
    else i=i===0?1:0;
    setSheet(order[i]);
  });
  handle.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); setSheet(state.sheetState==="full"?"peek":"full"); } });
  document.addEventListener("keydown",e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){ e.preventDefault(); goHome(); setTimeout(()=>{setSheet("full");$("#mainSearch")?.focus();},60); }
    else if(e.key==="/"&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||"")){ e.preventDefault(); goHome(); setTimeout(()=>$("#mainSearch")?.focus(),60); }
    else if(e.key==="Escape"){ closeDialog(); $("#legendCard").hidden=true; if(window.innerWidth<900) setSheet("peek"); }
  });
  window.addEventListener("offline",()=>showStale("You are offline. Showing the last live update; it will refresh when connection returns."));
  window.addEventListener("online",()=>{ toast("Back online — refreshing live buses",true); loadLive(); });
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden) loadLive(); });
}
async function handleDeepLink(){
  const p=new URLSearchParams(location.search);
  if(p.get("route")){ await openRoute(p.get("route")); const w=Number(p.get("w")); if(!isNaN(w)&&state.route?.directions?.[w]){ state.routeDir=w; renderRoute(); } return true; }
  if(p.get("bus")){ await openBus(p.get("bus")); return true; }
  if(p.get("stop")){
    const v=p.get("stop");
    if(/^-?\d+\.\d+,-?\d+\.\d+$/.test(v)){
      const [lat,lon]=v.split(",").map(Number);
      let name="Bus stop";
      try{ const d=await api("/stops",{lat,lon,limit:3}); name=d.stops?.[0]?.name||name; }catch{}
      await openStop({name,lat,lon}); return true;
    }
    await openStop({name:v,lat:17.42,lon:78.47,id:v}); return true;
  }
  if(p.get("plan")){
    const m=p.get("plan").match(/^(.+?)\s+to\s+(.+)$/i);
    if(m){ showJourney(m[1],m[2]); return true; }
  }
  return false;
}
async function boot(){
  applyLang(); applyA11y(); initMap(); bindChrome();
  const fill=$("#bootBarFill"), msg=$("#bootMsg");
  const slow=setTimeout(()=>{ msg.textContent="Still loading live buses — the feed has ~9,000 buses, first load can take a few seconds…"; fill.style.width="72%"; },6000);
  fill.style.width="38%";
  const ok=await loadLive(true);
  fill.style.width="86%";
  loadAlerts();
  const deep=await handleDeepLink().catch(()=>false);
  if(!deep) goHome();
  clearTimeout(slow); fill.style.width="100%";
  setTimeout(()=>$("#bootLoader").classList.add("done"), ok?250:600);
  if(!ok) showStale("Live buses could not load yet. Check connection and tap Retry.");
  setInterval(()=>{ if(!document.hidden&&state.autoRefresh!==false) loadLive(); },12000);
  setInterval(()=>{ if(!document.hidden) loadAlerts(); },180000);
  if("serviceWorker" in navigator && location.protocol.startsWith("http")){
    navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
}
/* no globals exposed: CSP-safe delegated handlers only */
document.addEventListener("DOMContentLoaded",boot);

/* ================= Corner audit additions (2026-12-16) =================
   Original implementation. Archive data: public reclaim.city dashboard
   JSON (data.json / ledger.json / buses.json) + traffic speeds API,
   credited in-app. Anything not published is labelled, never faked. */
const DB_BASE="/feed/db/"; /* archive JSON has no CORS: same-origin Vercel rewrite proxy in production */
let archiveCache=null, archivePromise=null;
function loadArchive(){
  if(archiveCache) return Promise.resolve(archiveCache);
  if(!archivePromise){
    archivePromise=Promise.all([
      fetchJSON(DB_BASE+"data.json").catch(()=>null),
      fetchJSON(DB_BASE+"ledger.json").catch(()=>null),
      fetchJSON(DB_BASE+"buses.json").catch(()=>null),
      api("/alerts",{kind:"speeds"}).catch(()=>null),
      api("/alerts",{kind:"hotspots",limit:30}).catch(()=>null),
      api("/alerts",{kind:"cameras",limit:30}).catch(()=>null),
    ]).then(([data,ledger,fleet,speeds,hotspots,cameras])=>{
      archiveCache={data,ledger,fleet,speeds,hotspots,cameras}; if(!data&&!ledger&&!fleet){archiveCache=null;archivePromise=null;} return archiveCache||{data,ledger,fleet,speeds,hotspots,cameras};
    });
  }
  return archivePromise;
}
function downloadCSV(name,rows){
  const cell=v=>{ let t=String(v??""); if(/^[=+\-@]/.test(t)) t="'"+t; return '"'+t.replace(/"/g,'""')+'"'; };
  const csv="\uFEFF"+rows.map(r=>r.map(cell).join(",")).join("\r\n");
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast("CSV downloaded: "+name,true);
}
function tableHTML(headers,rows,limit=30){
  return `<div class="table-wrap"><table class="dash-table"><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead>
  <tbody>${rows.slice(0,limit).map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
  ${rows.length>limit?`<p class="home-note">Showing ${limit} of ${fmt(rows.length)} — download CSV for all, or use Find/search.</p>`:""}`;
}
function csvBtn(id,label){return `<button type="button" class="btn" data-csv="${id}">⬇ ${esc(label)} CSV</button>`;}
const csvStore={};
function bindCSV(root=document){
  $$("[data-csv]",root).forEach(b=>b.onclick=()=>{
    const item=csvStore[b.dataset.csv]; if(item) downloadCSV(item.name,item.rows);
  });
}
function median(arr){ if(!arr.length) return 0; const a=[...arr].sort((x,y)=>x-y); return a[Math.floor(a.length/2)]; }
function fmtDate8(s){ s=String(s||""); return s.length===8?`${s.slice(6,8)}/${s.slice(4,6)}/${s.slice(0,4)}`:s; }

async function showDashboard(){
  state.view="dashboard";
  const buses=state.buses, live=buses.filter(isLive);
  view(headHTML("▦ "+esc(t("dashboard")),"Live fleet + archive, measured. Loading archive sections…")
    +`<div class="kpi-grid">
      <div class="kpi"><small>Live now (GPS &lt;5 min)</small><strong>${fmt(live.length)}</strong></div>
      <div class="kpi"><small>Buses reporting</small><strong>${fmt(buses.length)}</strong></div>
      <div class="kpi"><small>Moving now</small><strong>${fmt(buses.filter(b=>b.st==="M").length)}</strong></div>
      <div class="kpi"><small>Off duty (parked 45+ min)</small><strong>${fmt(state.counts.offDuty)}</strong></div>
    </div><div id="dashArchive"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>`,
    {sheet:"full",nav:"more"});
  const A=await loadArchive();
  if(state.view!=="dashboard") return;
  const el=$("#dashArchive"); if(!el) return;
  const D=A.data,L=A.ledger,F=A.fleet;
  if(!D&&!L){ el.innerHTML=`<div class="empty">Archive dashboard data could not load. Live KPIs above are current; retry from More → Dashboard.</div>`; return; }
  const counts=L?.counts||{};
  const speedsLive=buses.map(b=>b.spd).filter(v=>v>0);
  const hist=[0,0,0,0,0,0];
  speedsLive.forEach(v=>{ hist[Math.min(5,Math.floor(v/10))]++; });
  const maxHist=Math.max(1,...hist);
  const byService=SERVICES.map(s=>({s,n:live.filter(b=>serviceOf(b.type).key===s.key).length})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n);
  const maxS=Math.max(1,...byService.map(x=>x.n));
  // CSV payloads
  if(L){
    csvStore.routes={name:"ssk-buslive-every-route.csv",rows:[["route","name","type","depot","buses_per_day","days_seen","km_per_day","first_seen","last_seen","via"],...L.routes.map(r=>[r[0],r[1],r[2],r[3],r[4],r[5],r[6],r[9],r[10],r[12]])]};
    csvStore.depots={name:"ssk-buslive-every-depot.csv",rows:[["depot","buses","ran","routes","trips","km"],...L.depots.map(r=>[r[0],r[1],r[2],r[3],r[4],r[12]])]};
    csvStore.never={name:"ssk-buslive-never-ran.csv",rows:[["plate","type","depot","flags"],...L.never]};
    csvStore.missing={name:"ssk-buslive-missing.csv",rows:[["plate","type","depot","last_seen","days_ran","routes"],...L.missing.map(r=>[r[0],r[1],r[2],r[3],r[4],(r[5]||[]).join(" ")])]};
    csvStore.changes={name:"ssk-buslive-what-changed.csv",rows:[["date","plate","field","from","to"],...L.changes]};
    csvStore.sheetdiff={name:"ssk-buslive-fleet-register-diff.csv",rows:[["plate","field","register_says","gps_says"],...L.sheet_diff]};
    csvStore.dodge={name:"ssk-buslive-route-dodging.csv",rows:[["route","name","depot","trips","dodged","share_percent"],...L.dodge_routes]};
    csvStore.stretches={name:"ssk-buslive-skipped-stretches.csv",rows:[["route","stretch","from","to","km","times","latest"],...L.stretches.map(r=>[r[0],r[1],r[2],r[3],r[5],r[6],r[10]])]};
    csvStore.daily={name:"ssk-buslive-day-by-day.csv",rows:[["date","buses_ran","trips","new_buses","km_total"],...L.daily.map((r,i)=>[r[0],r[1],r[2],r[3],(L.daily_km?.[i]||[]).slice(1).reduce((a,b)=>a+b,0)])]};
  }
  const hourChart=(mode)=>{
    if(!D) return "";
    const src=D.by_hour[mode]||[];
    const totals=src.map(h=>h.reduce((a,b)=>a+b,0));
    const max=Math.max(1,...totals);
    const cols=["#e07b24","#1d3f8f","#c1272d","#1455a3","#6d3fa0","#2e9e4f","#8a5a2b","#607d6b"];
    return `<div class="stack-chart" role="img" aria-label="Buses by hour stacked by service group">${src.map((h,hr)=>
      `<div class="stack-col" title="${hr}:00 — ${fmt(totals[hr])} buses">${h.map((v,i)=>`<i style="height:${v/max*100}%;background:${cols[i%8]}"></i>`).join("")}</div>`).join("")}</div>
      <div class="crowd-hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      <div class="mini-chips">${(D.groups||[]).map((g,i)=>`<span class="mini-chip"><span class="legend-dot" style="background:${cols[i%8]};width:12px;height:12px;display:inline-grid;vertical-align:-2px"></span> ${esc(g[1])}</span>`).join("")}</div>`;
  };
  el.innerHTML=`
    <p class="home-note">Archive updated <b>${esc(D?.generated||L?.generated||"—")}</b> · archive days ${esc((D?.days||[])[0]||"")} → ${esc((D?.days||[]).slice(-1)[0]||"")} · hours covered ${esc(D?.hours_ok??"—")} · gaps: ${esc((D?.gaps||[]).join(", ")||"none listed")}</p>
    <label class="search-box"><span class="s-ico">⌕</span><input id="dashSearch" placeholder="Search route or plate…" aria-label="Search route or plate"></label>
    <div id="dashSearchOut"></div>
    <div class="kpi-grid">
      <div class="kpi"><small>Vehicle list</small><strong>${fmt(D?.source?.n||counts.roster||0)}</strong></div>
      <div class="kpi"><small>Reporting GPS (archive now)</small><strong>${fmt(D?.now?.live||0)}</strong></div>
      <div class="kpi"><small>Moving (archive now)</small><strong>${fmt(D?.now?.moving||0)}</strong></div>
      <div class="kpi"><small>Busiest hour</small><strong style="font-size:1.05rem">${fmt(D?.peak_hour?.buses||0)} · ${esc(D?.peak_hour?.day||"")} ${esc(D?.peak_hour?.hour??"")}:00</strong></div>
      <div class="kpi"><small>Buses seen in archive</small><strong>${fmt(counts.every||D?.fleet_tracked||0)}</strong></div>
      <div class="kpi"><small>Depots</small><strong>${fmt(counts.depots||D?.depot_count||0)}</strong></div>
      <div class="kpi"><small>GPS fixes archived</small><strong style="font-size:1.05rem">${fmt(D?.fixes||0)}</strong></div>
      <div class="kpi"><small>Feed age</small><strong>${esc(state.status?.newest_fix_age_s??"—")}s</strong></div>
    </div>

    <h3 class="section-title">Buses in service through the day, by type</h3>
    <div class="mode-seg"><button type="button" data-hourmode="reporting" class="active">Reporting GPS</button><button type="button" data-hourmode="moving">Moving</button><button type="button" id="hourTableBtn">Table view</button></div>
    <div id="hourChart">${hourChart("reporting")}</div>
    <p class="home-note">Distinct buses per hour, stacked by service group, averaged over collected days. Hours enter only when the archive demonstrably covers them; missing hours are gaps, not zeroes.</p>

    <h3 class="section-title">Right now, by type</h3>
    ${D?tableHTML(["Service type","In list","Reporting (1 h)","Moving (15 min)","Moving share"],
      D.types.map(r=>[r[1],fmt(r[2]),fmt(r[3]),fmt(r[4]),r[3]?Math.round(r[4]/r[3]*100)+"%":"—"]),30):""}

    <h3 class="section-title">Live buses by service (this minute)</h3>
    ${byService.map(({s,n})=>`<div class="bar-row"><span class="lbl">${esc(s.label)}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${n/maxS*100}%;background:${state.a11y.cb?s.cb:s.color}"></span></span><b>${fmt(n)}</b></div>`).join("")}

    <h3 class="section-title">Speed — how fast buses move</h3>
    <div class="kpi-grid">
      <div class="kpi"><small>Median now (traffic API)</small><strong>${esc(A.speeds?.median_kmph_now??median(speedsLive))} km/h</strong></div>
      <div class="kpi"><small>Slowest hour</small><strong>${esc(A.speeds?.slowest_hour??"—")}:00</strong></div>
      <div class="kpi"><small>Fastest hour</small><strong>${esc(A.speeds?.fastest_hour??"—")}:00</strong></div>
      <div class="kpi"><small>Median live GPS speed</small><strong>${median(speedsLive)} km/h</strong></div>
    </div>
    ${A.speeds?.median_kmph_by_hour?`<div class="crowd-chart">${A.speeds.median_kmph_by_hour.map((v,h)=>`<i class="${h===new Date().getHours()?"now":""}" style="height:${v/55*100}%" title="${h}:00 median ${v} km/h"></i>`).join("")}</div><div class="crowd-hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
    <p class="home-note">Median speed by hour (7-day window). Peaks 8–11 am and 5–8 pm are the slowest — plan extra time then.</p>`:""}
    <h4 class="group-title">Live speed histogram (km/h)</h4>
    ${hist.map((n,i)=>`<div class="bar-row"><span class="lbl">${i*10}–${i*10+9}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${n/maxHist*100}%;background:var(--green)"></span></span><b>${fmt(n)}</b></div>`).join("")}

    <h3 class="section-title">Slowest places, bunching & route dodging</h3>
    <div class="btn-row">
      <button type="button" class="btn" data-dashmap="congestion">Congestion spots (${fmt(A.hotspots?.count||0)})</button>
      <button type="button" class="btn" data-dashmap="cameras">Traffic cameras (${fmt(A.cameras?.count||0)})</button>
      <button type="button" class="btn" data-dashmap="advisories">Traffic Police advisories</button>
    </div>
    ${L?`<h4 class="group-title">Most-skipped stretches (route dodging evidence)</h4>
    ${tableHTML(["Route","Stretch skipped","From","To","km","Times","Latest"],
      L.stretches.map(r=>[r[0],r[1],r[2],r[3],r[5],fmt(r[6]),fmtDate8(r[10])]),15)}
    <div class="btn-row">${csvBtn("stretches","Skipped stretches")}${csvBtn("dodge","Route dodging")}</div>
    <h4 class="group-title">Routes that dodge most</h4>
    ${tableHTML(["Route","Name","Depot","Trips checked","Dodged","Share"],
      L.dodge_routes.map(r=>[r[0],r[1],r[2],fmt(r[3]),fmt(r[4]),r[5]+"%"]),15)}
    <p class="home-note">How counted: a trip that leaves its route line and rejoins further along (skipping stops between) is counted as dodging that stretch. Bunching by hour is derived in the archive by-hour table below; live bunching needs matched trips, which the open feed rarely gives — stated, not faked.</p>
    <h4 class="group-title">Archive by hour (trips & dodging)</h4>
    ${tableHTML(["Hour","Trips","Bunched pairs*","Dodged trips*","On-time share*"],
      L.by_hour.map(r=>[r[0]+":00",fmt(r[1]),fmt(r[2]),fmt(r[3]),r[7]+"%"]),24)}
    <p class="home-note">*Archive-derived columns as published in ledger.json.</p>`:""}

    <h3 class="section-title">Depots — top 30</h3>
    ${D?tableHTML(["Depot","Buses","Reporting","Moving"],D.depots.map(r=>[r[0],fmt(r[1]),fmt(r[2]),fmt(r[3])]),30):""}
    ${L?`<h4 class="group-title">Every depot (${fmt(L.depots.length)})</h4>
    ${tableHTML(["Depot","Buses","Ran","Routes","Trips","Km"],L.depots.map(r=>[r[0],fmt(r[1]),fmt(r[2]),fmt(r[3]),fmt(r[4]),fmt(r[12])]),30)}
    <div class="btn-row">${csvBtn("depots","Every depot")}</div>`:""}

    <h3 class="section-title">Day by day</h3>
    ${L?`<div class="mode-seg"><button type="button" data-daymode="buses" class="active">Buses ran</button><button type="button" data-daymode="km">Km run</button></div>
    <div id="dayChart"></div>
    ${tableHTML(["Date","Buses ran","Trips","New buses","Km total"],
      L.daily.map((r,i)=>[fmtDate8(r[0]),fmt(r[1]),fmt(r[2]),fmt(r[3]),fmt((L.daily_km?.[i]||[]).slice(1).reduce((a,b)=>a+b,0))]),36)}
    <div class="btn-row">${csvBtn("daily","Day by day")}</div>`:""}

    <h3 class="section-title">On time & driver hours</h3>
    ${D?`<p class="home-note">Punctuality snapshot ${esc(D.punct_type?.date||"")} (trips). On-time window in archive: ${esc((L?.on_time||[]).join(" to "))} min.</p>
    ${tableHTML(["Service type","Trips","On-time %"],D.punct_type.rows.map(r=>[r[0],fmt(r[1]),r[3]+"%"]),20)}
    <h4 class="group-title">Driver hours by depot (${esc(D.driver_hours?.date||"")})</h4>
    <p class="home-note">${fmt(D.driver_hours?.drivers||0)} drivers · ${fmt(D.driver_hours?.over8||0)} over 8 h · ${fmt(D.driver_hours?.over10||0)} over 10 h.</p>
    ${tableHTML(["Depot","Drivers","Avg hours","Over 8 h","Over 10 h"],D.driver_hours.rows.map(r=>[r[0],fmt(r[1]),r[2],fmt(r[4]),fmt(r[5])]),20)}`:""}

    <h3 class="section-title">Find a bus</h3>
    <label class="search-box"><span class="s-ico">⌕</span><input id="findBus" placeholder="Plate, type, depot or make…" aria-label="Find a bus"></label>
    <div id="findBusOut"><p class="home-note">Search ${fmt(F?Object.keys(F.b).length:0)} buses in the fleet ledger — type, depot, make, days ran, routes, live link.</p></div>

    ${L?`<h3 class="section-title">Never ran · Missing · New</h3>
    <p class="home-note">Never ran ${fmt(L.never.length)} · Missing (ran before, not seen lately) ${fmt(L.missing.length)} · New ${fmt(L.new.length)} · missing archive days ${esc(L.missing_days)}.</p>
    <h4 class="group-title">Never ran</h4>${tableHTML(["Plate","Type","Depot"],L.never.map(r=>[r[0],r[1],r[2]]),15)}
    <h4 class="group-title">Missing</h4>${tableHTML(["Plate","Type","Depot","Last seen","Days ran","Routes"],L.missing.map(r=>[r[0],r[1],r[2],fmtDate8(r[3]),r[4],(r[5]||[]).join(", ")]),15)}
    <h4 class="group-title">New</h4>${tableHTML(["Plate","Type","Depot","First seen"],L.new.map(r=>[r[0],r[1],r[2],fmtDate8(r[3])]),15)}
    <div class="btn-row">${csvBtn("never","Never ran")}${csvBtn("missing","Missing")}</div>

    <h3 class="section-title">What changed</h3>
    ${tableHTML(["Date","Plate","Field","From","To"],L.changes.map(r=>[fmtDate8(r[0]),r[1],r[2],r[3],r[4]]),20)}
    <div class="btn-row">${csvBtn("changes","What changed")}</div>

    <h3 class="section-title">Fleet Register reconciliation</h3>
    <p class="home-note">Register (${esc(L.sheet_src||"Fleet Register")}): ${fmt(counts.sheet||0)} buses · GPS roster ${fmt(counts.roster||0)} · differences ${fmt(L.sheet_diff.length)} · running but not in Register ${fmt(L.unlisted.length)} · Register routes never run ${fmt(L.sheet_only_routes.length)}.</p>
    ${tableHTML(["Plate","Field","Register says","GPS says"],L.sheet_diff.map(r=>[r[0],r[1],r[2],r[3]]),20)}
    <div class="btn-row">${csvBtn("sheetdiff","Register differences")}</div>

    <h3 class="section-title">Every route (${fmt(L.routes.length)})</h3>
    <label class="search-box"><span class="s-ico">⌕</span><input id="routeTableSearch" placeholder="Filter routes…" aria-label="Filter routes"></label>
    <div id="routeTable">${tableHTML(["Route","Name","Type","Depot","Buses/day","Days","Km/day","Via"],
      L.routes.map(r=>[r[0],r[1],r[2],r[3],r[4],r[5],r[6],r[12]]),30)}</div>
    <div class="btn-row">${csvBtn("routes","Every route")}</div>`:""}

    <p class="home-note">Credits: archive & live data <a href="https://maps.reclaim.city/tgsrtc/" target="_blank" rel="noopener">reclaim.city</a> from TGSRTC open data; congestion list Hyderabad Traffic Police; timetable TGSRTC GTFS Sep 2026 (7,881 routes · 14,811 stops · 56,977 trips). Independent SSK map, not the official Gamyam app.
    <button type="button" class="btn" id="dashRefresh">↻ Refresh live</button></p>`;
  bindCSV(el);
  const dayChart=(mode)=>{
    const box=$("#dayChart"); if(!box||!L) return;
    const vals=L.daily.map((r,i)=>mode==="km"?(L.daily_km?.[i]||[]).slice(1).reduce((a,b)=>a+b,0):r[1]);
    const max=Math.max(1,...vals);
    box.innerHTML=`<div class="crowd-chart">${vals.map((v,i)=>`<i style="height:${v/max*100}%" title="${fmtDate8(L.daily[i][0])} — ${fmt(v)}"></i>`).join("")}</div>`;
  };
  dayChart("buses");
  $$("[data-daymode]",el).forEach(b=>b.onclick=()=>{ $$("[data-daymode]",el).forEach(x=>x.classList.toggle("active",x===b)); dayChart(b.dataset.daymode); });
  $$("[data-hourmode]",el).forEach(b=>b.onclick=()=>{ $$("[data-hourmode]",el).forEach(x=>x.classList.toggle("active",x===b)); $("#hourChart").innerHTML=hourChart(b.dataset.hourmode); });
  const htb=$("#hourTableBtn"); if(htb) htb.onclick=()=>{
    if(!D) return;
    $("#hourChart").innerHTML=tableHTML(["Hour","Reporting","Moving"],
      D.by_hour.reporting.map((h,i)=>[i+":00",fmt(h.reduce((a,b)=>a+b,0)),fmt((D.by_hour.moving[i]||[]).reduce((a,b)=>a+b,0))]),24);
  };
  $$("[data-dashmap]",el).forEach(b=>b.onclick=()=>{
    if(b.dataset.dashmap==="advisories"){ showAdvisories(); return; }
    const feats=(b.dataset.dashmap==="cameras"?A.cameras:A.hotspots)?.features||[];
    goHome(); setSheet("peek");
    if(window._dashLayer) map.removeLayer(window._dashLayer);
    window._dashLayer=L.layerGroup(feats.map(f=>{
      const c=f.geometry?.coordinates; if(!c) return null;
      return L.circleMarker([c[1],c[0]],{radius:9,color:"#8a5a00",weight:2.5,fillColor:"#f2a007",fillOpacity:.8})
        .bindTooltip(f.properties?.name||f.properties?.place||"Spot");
    }).filter(Boolean)).addTo(map);
    if(feats.length) fitVisible(L.latLngBounds(feats.map(f=>[f.geometry.coordinates[1],f.geometry.coordinates[0]])).pad(0.1));
    toast(feats.length+" spots on map — tap a marker",true);
  });
  const ds=$("#dashSearch");
  if(ds) ds.addEventListener("input",()=>{
    const q=ds.value.trim().toUpperCase(); const out=$("#dashSearchOut");
    if(q.length<2){ out.innerHTML=""; return; }
    const routeHits=(L?.routes||[]).filter(r=>String(r[0]).toUpperCase().startsWith(q)).slice(0,5);
    const busHits=state.buses.filter(b=>b.veh.toUpperCase().includes(q)).slice(0,5);
    out.innerHTML=routeHits.map(r=>`<button type="button" class="row" data-dash-route="${esc(r[0])}"><span class="route-badge">${esc(r[0])}</span><span class="grow"><span class="title">${esc(r[1])}</span><span class="sub" style="display:block">${esc(r[2])} · ${esc(r[3])}</span></span><span class="end">Live map ›</span></button>`).join("")
      +busHits.map(b=>busRowHTML(b)).join("");
    $$("[data-dash-route]",out).forEach(x=>x.onclick=()=>openRoute(x.dataset.dashRoute));
    bindBusRows(out);
  });
  const fb=$("#findBus");
  if(fb) fb.addEventListener("input",()=>{
    const q=fb.value.trim().toUpperCase(); const out=$("#findBusOut");
    if(!F||q.length<2){ return; }
    const hits=Object.entries(F.b).filter(([plate,v])=>
      plate.toUpperCase().includes(q)||String(v[0]).toUpperCase().includes(q)||String(v[1]).toUpperCase().includes(q)||String(v[2]).toUpperCase().includes(q)
    ).slice(0,20);
    out.innerHTML=hits.length?hits.map(([plate,v])=>`
      <div class="row"><span class="plate">${esc(plate)}</span>
      <span class="grow"><span class="title">${esc(v[0])} · ${esc(v[1])}${v[2]?" · "+esc(v[2]):""}</span>
      <span class="sub" style="display:block">Ran ${esc(v[6])} days · ${esc(v[7])} trips · routes ${esc((v[8]||[]).join(", ")||"—")} · first ${fmtDate8(v[4])} · last ${fmtDate8(v[5])}</span></span>
      <button type="button" class="btn primary" data-open-bus="${esc(plate)}">Live</button></div>`).join("")
      :`<div class="empty">No bus matches “${esc(fb.value)}” in the fleet ledger.</div>`;
    bindBusRows(out);
  });
  const rts=$("#routeTableSearch");
  if(rts) rts.addEventListener("input",()=>{
    const q=rts.value.trim().toLowerCase();
    const rows=(L?.routes||[]).filter(r=>!q||String(r[0]).toLowerCase().includes(q)||String(r[1]).toLowerCase().includes(q));
    $("#routeTable").innerHTML=tableHTML(["Route","Name","Type","Depot","Buses/day","Days","Km/day","Via"],
      rows.map(r=>[r[0],r[1],r[2],r[3],r[4],r[5],r[6],r[12]]),30);
  });
  const dr=$("#dashRefresh"); if(dr) dr.onclick=async()=>{ archiveCache=null;archivePromise=null; await loadLive(); showDashboard(); };
}

/* ---- correction / report: prepared summary, honest no-backend ---- */
function preparedSummaryDialog(title,summary){
  openDialog(`<h2>${esc(title)}</h2>
    <p>BusLive has no server, so this does <b>not</b> submit to TGSRTC or reclaim.city. It prepares the exact summary for you to send/share, and saves a copy on this device.</p>
    <textarea id="prepText" readonly>${esc(summary)}</textarea>
    <div class="btn-row">
      <button type="button" class="btn" id="prepCopy">Copy summary</button>
      <button type="button" class="btn" id="prepShare">↗ Share</button>
      <a class="btn" href="mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(summary)}">✉ Email it</a>
      <button type="button" class="btn primary" data-close-dialog>Done</button>
    </div>`);
  const list=store.get("corrections",[]); list.unshift({subject:title,text:summary,at:Date.now()}); store.set("corrections",list);
  $("#prepCopy").onclick=async()=>{ try{await navigator.clipboard.writeText(summary);toast("Summary copied",true);}catch{toast(summary);} };
  $("#prepShare").onclick=()=>shareLink(summary,location.href);
}
function suggestCorrection(subject,isReport=false){
  const isBus=/^Bus /.test(subject), isRoute=/^Route /.test(subject);
  const b=isBus?state.bus:null, svc=b?serviceOf(b.type):null;
  const dir=isRoute?state.route?.directions?.[state.routeDir]:null;
  const stops=dir?[...(dir.stops||[])]:[];
  openDialog(`<h2>${isReport?"Report a problem":isBus?"Edit bus details":isRoute?"Edit route":"Suggest a correction"}</h2>
    <p>About: <b>${esc(subject)}</b>. Prefilled from live data — change what is wrong, then prepare the summary to send. Nothing is submitted silently.</p>
    ${isReport?`<h3 class="section-title">What is wrong?</h3><div class="seg3" id="repKind" style="flex-wrap:wrap">
      ${["Wrong location","Not running","Crowding","Cleanliness","Other"].map((k,i)=>`<button type="button" data-k="${k}" class="${i===0?"active":""}">${k}</button>`).join("")}</div>`:""}
    ${isBus?`
      <label class="home-note">Service</label>
      <select id="corrService" class="j-field" style="width:100%">${SERVICES.map(s=>`<option ${svc&&s.key===svc.key?"selected":""} value="${esc(s.label)}">${esc(s.label)}</option>`).join("")}</select>
      <label class="home-note">Depot</label><label class="j-field"><input id="corrDepot" placeholder="Depot (if known)"></label>
      <label class="home-note">Usual route</label><label class="j-field"><input id="corrRoute" value="${esc(b.routeLabel||"")}" placeholder="e.g. 219"></label>
      <div class="btn-row">
        <label class="chip"><input type="checkbox" id="corrAC" ${isAC(b)?"checked":""}> AC</label>
        <label class="chip"><input type="checkbox" id="corrElec" ${isElectric(b)?"checked":""}> Electric</label>
        <label class="chip"><input type="checkbox" id="corrLow" ${isAccessible(b)?"checked":""}> Low-floor</label>
      </div>`:""}
    ${isRoute&&dir?`
      <label class="home-note">Route number</label><label class="j-field"><input id="corrRouteNum" value="${esc(state.route.route)}"></label>
      <label class="home-note">Starts / ends</label>
      <label class="j-field"><input id="corrStart" value="${esc(stops[0]?.name||"")}"></label>
      <label class="j-field" style="margin-top:6px"><input id="corrEnd" value="${esc(dir.towards||"")}"></label>
      <label class="home-note">Depot</label><label class="j-field"><input id="corrDepot" placeholder="Depot (if known)"></label>
      <h3 class="section-title">Stops (move / add / remove)</h3>
      <div id="corrStops"></div>
      <div class="btn-row"><button type="button" class="btn" id="corrAddStop">＋ Add stop</button>
      <button type="button" class="btn" id="corrPin">◎ Drop correction pin on map</button></div>
      <h3 class="section-title">Timetable help</h3>
      <label class="j-field"><input id="corrEvery" type="number" min="1" placeholder="Every X min (e.g. 10)"></label>
      <textarea id="corrTimes" placeholder="Or paste departure times, one per line (06:10, 06:25…)"></textarea>
      <div class="btn-row"><button type="button" class="btn" id="corrFill">Fill times from every-X</button></div>
      <p class="home-note">Drawing tools simplified for mobile: reorder stops here, drop a pin on the map for the exact spot, and describe the line change in the note — all included in the prepared summary.</p>`:""}
    <label class="home-note">Reviewer note</label>
    <textarea id="corrText" placeholder="What should change, and how do you know? (board photo, daily travel…)"></textarea>
    <div class="btn-row">
      <button type="button" class="btn wide" data-close-dialog>${esc(t("close"))}</button>
      <button type="button" class="btn primary wide" id="corrSend">${isReport?"Prepare report":"Send for review (prepare summary)"}</button>
    </div>`);
  let repKind="Wrong location";
  $$("#repKind button").forEach(x=>x.onclick=()=>{ repKind=x.dataset.k; $$("#repKind button").forEach(y=>y.classList.toggle("active",y===x)); });
  const renderCorrStops=()=>{
    const box=$("#corrStops"); if(!box) return;
    box.innerHTML=stops.map((s,i)=>`<div class="row" style="min-height:52px"><span class="grow"><span class="title">${i+1}. ${esc(s.name)}</span></span>
      <button type="button" class="icon-btn" data-up="${i}" aria-label="Move up">↑</button>
      <button type="button" class="icon-btn" data-down="${i}" aria-label="Move down">↓</button>
      <button type="button" class="icon-btn" data-del="${i}" aria-label="Remove">✕</button></div>`).join("");
    $$("[data-up]",box).forEach(x=>x.onclick=()=>{const i=+x.dataset.up;if(i>0){[stops[i-1],stops[i]]=[stops[i],stops[i-1]];renderCorrStops();}});
    $$("[data-down]",box).forEach(x=>x.onclick=()=>{const i=+x.dataset.down;if(i<stops.length-1){[stops[i+1],stops[i]]=[stops[i],stops[i+1]];renderCorrStops();}});
    $$("[data-del]",box).forEach(x=>x.onclick=()=>{stops.splice(+x.dataset.del,1);renderCorrStops();});
  };
  renderCorrStops();
  const addBtn=$("#corrAddStop"); if(addBtn) addBtn.onclick=()=>{
    const name=prompt("New stop name:"); if(name){ stops.push({name}); renderCorrStops(); }
  };
  const pinBtn=$("#corrPin"); if(pinBtn) pinBtn.onclick=()=>{
    closeDialog(); setSheet("peek"); toast("Tap the map to drop the correction pin");
    const handler=e=>{
      map.off("click",handler);
      state.correctionPin={lat:e.latlng.lat,lon:e.latlng.lng};
      L.circleMarker(e.latlng,{radius:10,color:"#c1272d",weight:3,fillColor:"#fff",fillOpacity:1}).addTo(map).bindTooltip("Correction pin").openTooltip();
      toast("Pin dropped at "+e.latlng.lat.toFixed(5)+", "+e.latlng.lng.toFixed(5)+" — reopen Suggest correction to include it",true);
    };
    map.on("click",handler);
  };
  const fillBtn=$("#corrFill"); if(fillBtn) fillBtn.onclick=()=>{
    const every=Number($("#corrEvery").value); if(!every){ toast("Type every-X minutes first"); return; }
    const times=[]; for(let m=5*60;m<=22*60;m+=every) times.push(String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0"));
    $("#corrTimes").value=times.join("\n"); toast(times.length+" departure times filled",true);
  };
  $("#corrSend").onclick=()=>{
    const note=$("#corrText").value.trim();
    if(!note && !isBus && !isRoute){ toast("Write what is wrong first"); return; }
    let summary=(isReport?`Report (${repKind})`:"Correction")+" — "+subject+"\n";
    if(isBus) summary+=`Service: ${$("#corrService").value}\nDepot: ${$("#corrDepot").value||"—"}\nUsual route: ${$("#corrRoute").value||"—"}\nAC: ${$("#corrAC").checked} · Electric: ${$("#corrElec").checked} · Low-floor: ${$("#corrLow").checked}\n`;
    if(isRoute&&dir) summary+=`Route: ${$("#corrRouteNum").value}\n${$("#corrStart").value} → ${$("#corrEnd").value}\nDepot: ${$("#corrDepot").value||"—"}\nStops (${stops.length}): ${stops.map(s=>s.name).join(" → ")}\nEvery: ${$("#corrEvery").value||"—"} min\nTimes: ${$("#corrTimes").value.replace(/\n/g,", ")||"—"}\n`;
    if(state.correctionPin) summary+=`Pin: ${state.correctionPin.lat.toFixed(5)}, ${state.correctionPin.lon.toFixed(5)}\n`;
    summary+=`Note: ${note||"—"}\nLink: ${location.href}\nPrepared in SSK BusLive (not auto-submitted).`;
    preparedSummaryDialog(isReport?"Report — "+subject:"Correction — "+subject,summary);
  };
}

/* ---- traffic notify subscriptions ---- */
function notifySubs(){ return store.get("notifySubs",[]); }
function isNotifyOn(kind,id){ return notifySubs().some(s=>s.kind===kind&&s.id===String(id)); }
function notifyBtnHTML(kind,id,label){
  const on=isNotifyOn(kind,id);
  return `<button type="button" class="btn ${on?"accent":""}" data-notify="${esc(kind)}|${esc(id)}|${esc(label)}">${on?"🔔 Notify on — waiting":"🔔 Notify me"}</button>`;
}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-notify]"); if(!b) return;
  const [kind,id,...rest]=b.dataset.notify.split("|"); const label=rest.join("|");
  if(isNotifyOn(kind,id)){
    store.set("notifySubs",notifySubs().filter(s=>!(s.kind===kind&&s.id===id)));
    toast("Notify off for "+label); refreshCurrent(); return;
  }
  openDialog(`<h2>🔔 Traffic alerts — ${esc(label)}</h2>
    <p>BusLive will alert you in-app (and with a browser notification if you allow it) when a road advisory affects this ${esc(kind)}. Works while the page is open or installed — no account, no server push. That limit is stated honestly.</p>
    <p>Notification permission: <b>${"Notification" in window?Notification.permission:"not supported"}</b></p>
    <div class="btn-row"><button type="button" class="btn wide" data-close-dialog>Not now</button>
    <button type="button" class="btn primary wide" id="notifyConfirm">Turn on notify</button></div>`);
  $("#notifyConfirm").onclick=async()=>{
    if("Notification" in window&&Notification.permission==="default"){ try{await Notification.requestPermission();}catch{} }
    const subs=notifySubs(); subs.push({kind,id,label,at:Date.now()}); store.set("notifySubs",subs);
    closeDialog(); toast("Notify on — waiting for advisories affecting "+label,true); refreshCurrent();
  };
});
function checkNotifySubs(){
  const subs=notifySubs(); if(!subs.length||!state.alerts.length) return;
  for(const s of subs){
    const hit=state.alerts.find(a=>(a.route_ids||[]).map(String).includes(String(s.id))||String(a.place||"").toLowerCase().includes(String(s.label).toLowerCase()));
    if(hit && !s.firedFor?.includes(hit.place)){
      s.firedFor=[...(s.firedFor||[]),hit.place]; store.set("notifySubs",subs);
      const msg=`⚠ Advisory affecting ${s.label}: ${hit.place||"Hyderabad"}`;
      toast(msg,true);
      if("Notification" in window&&Notification.permission==="granted"){ try{new Notification("SSK BusLive traffic alert",{body:msg});}catch{} }
    }
  }
}

/* ---- advisories: detail, drawing, share, notify ---- */
let advisoryLayer=null;
function clearAdvisoryDrawing(){ if(advisoryLayer){map.removeLayer(advisoryLayer);advisoryLayer=null;} }
function showAdvisories(){
  state.view="advisories"; clearAdvisoryDrawing();
  view(headHTML("⚠ Road advisories","Hyderabad Traffic Police closures & diversions affecting buses.")
    +(state.alerts.length?state.alerts.map((a,i)=>`
      <button type="button" class="row" data-adv="${i}"><span class="route-badge">⚠</span>
      <span class="grow"><span class="title">${esc(a.place||"Hyderabad")} — ${esc(a.type||"advisory")}</span>
      <span class="sub" style="display:block">${esc(String(a.text||"").replace(/\s+/g," ").slice(0,140))}…</span>
      <span class="sub" style="display:block">${esc(a.agency||"")} · affects ${(a.route_ids||[]).length} routes · ${esc(a.status||"active")}</span></span>
      <span class="end">›</span></button>`).join("")
      :`<div class="empty">No active road advisories in the feed right now.</div>`),
    {sheet:"full",nav:"more"});
  $$("[data-adv]").forEach(b=>b.onclick=()=>showAdvisoryDetail(state.alerts[+b.dataset.adv]));
}
function showAdvisoryDetail(a){
  if(!a) return;
  state.view="advisory";
  const shareText=`Road advisory: ${a.place||"Hyderabad"} — ${String(a.text||"").replace(/\s+/g," ").slice(0,180)} (SSK BusLive)`;
  const shareUrl=deepUrl({});
  view(headHTML("⚠ "+esc(a.place||"Advisory"),`${esc(a.type||"advisory")} · ${esc(a.agency||"")} · ${esc(a.status||"active")}`)
    +`<div class="advisory-card">${esc(String(a.text||"").replace(/\s+/g," "))}</div>
      <h3 class="section-title">Affected routes (${(a.route_ids||[]).length})</h3>
      <div class="quick-chips">${(a.route_ids||[]).slice(0,40).map(r=>`<button type="button" class="chip" data-adv-route="${esc(r)}">${esc(r)}</button>`).join("")||'<span class="home-note">No route list in feed for this advisory.</span>'}</div>
      <div class="btn-row">
        <button type="button" class="btn primary" id="advShowMap">Show on map</button>
        ${notifyBtnHTML("advisory",a.place||"advisory",a.place||"this advisory")}
        <button type="button" class="btn" id="advBack">← All advisories</button>
      </div>
      <h3 class="section-title">Share</h3>
      <div class="btn-row">
        <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(shareText+" "+shareUrl)}">WhatsApp</a>
        <a class="btn" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}">X</a>
        <a class="btn" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}">Telegram</a>
        <a class="btn" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}">Facebook</a>
        <button type="button" class="btn" id="advCopy">Copy link</button>
      </div>
      ${a.source_url?`<details class="advisory-card"><summary><b>Source</b></summary><p>${esc(a.agency||"Traffic Police")} official post: <a href="${/^https:/.test(a.source_url||"")?esc(a.source_url):"#"}" target="_blank" rel="noopener">open source</a></p></details>`:""}`,
    {sheet:"half",nav:"more"});
  $$("[data-adv-route]").forEach(b=>b.onclick=()=>openRoute(b.dataset.advRoute));
  $("#advBack").onclick=()=>{ clearAdvisoryDrawing(); showAdvisories(); };
  $("#advCopy").onclick=async()=>{ try{await navigator.clipboard.writeText(shareUrl);toast("Link copied",true);}catch{toast(shareUrl);} };
  const draw=()=>{
    clearAdvisoryDrawing();
    const g=a.geometry; if(!g){ toast("No map geometry in feed for this advisory"); return; }
    const pts=[]; const collect=c=>{ if(Array.isArray(c)&&typeof c[0]==="number") pts.push([c[1],c[0]]); else if(Array.isArray(c)) c.forEach(collect); };
    if(g.type==="GeometryCollection") (g.geometries||[]).forEach(x=>collect(x.coordinates)); else collect(g.coordinates);
    if(!pts.length) return;
    advisoryLayer=L.layerGroup([
      pts.length===1?L.circle(pts[0],{radius:450,color:"#c1272d",weight:3,fillColor:"#f2a007",fillOpacity:.25})
                    :L.polyline(pts,{color:"#c1272d",weight:6,opacity:.85,dashArray:"2 8"}),
      L.circleMarker(pts[0],{radius:9,color:"#fff",weight:3,fillColor:"#c1272d",fillOpacity:1}).bindTooltip(a.place||"Advisory")
    ]).addTo(map);
    fitVisible(L.latLngBounds(pts).pad(0.25));
  };
  $("#advShowMap").onclick=()=>{ setSheet("peek"); draw(); };
  draw();
}

/* ---- filters: BRTS, not-tracked, accessible badge, hide/show wording ---- */
function updateFilterBadge(){
  const btn=$("#filtersBtn"); if(!btn) return;
  const active=state.accessibleOnly||state.serviceOn.size<SERVICES.length||!state.showOffDuty;
  btn.classList.toggle("on",!!active);
  const label=btn.querySelector("span:last-child");
  if(label) label.textContent=t("filters")+(state.accessibleOnly?" ♿":"")+(active?" •":"");
}
function showFilters(){
  state.view="filters";
  const live=state.buses.filter(isLive);
  const counts=Object.fromEntries(SERVICES.map(s=>[s.key,live.filter(b=>serviceOf(b.type).key===s.key).length]));
  const accessibleN=state.buses.filter(isAccessible).length;
  const notTracked=Math.max(0,(state.status?.input_buses||0)-state.buses.length);
  view(headHTML("⛃ "+esc(t("filters")),"Show only the buses you want. Counts are live now.")
    +SERVICES.map(s=>`
      <button type="button" class="setting-row" role="switch" aria-checked="${state.serviceOn.has(s.key)}" data-svc="${esc(s.key)}">
        <span class="legend-dot" style="background:${state.a11y.cb?s.cb:s.color};width:30px;height:30px">${s.icon}</span>
        <span class="grow"><span class="title">${esc(s.label)}</span><span class="sub" style="display:block">${s.key==="BRTS"?"BRTS corridor — no BRTS buses reporting now; row kept so the service is never hidden":(s.city?"Hyderabad city":"District")+" · "+fmt(counts[s.key])+" live"} · ${state.serviceOn.has(s.key)?"shown — tap to hide":"hidden — tap to show"}</span></span>
        <span class="switch"></span></button>`).join("")
    +`<div class="setting-row" aria-disabled="true"><span class="legend-dot" style="background:#8d938e;width:30px;height:30px">?</span>
        <span class="grow"><span class="title">Not tracked</span><span class="sub" style="display:block">${fmt(notTracked)} buses on the vehicle list are not in the live GPS feed right now — they cannot be shown on the map, and BusLive says so instead of inventing positions.</span></span></div>
      <button type="button" class="setting-row" role="switch" aria-checked="${state.accessibleOnly}" id="fAccessible">
        <span class="grow"><span class="title">♿ ${esc(t("accessible"))} only</span><span class="sub" style="display:block">${accessibleN?fmt(accessibleN)+" low-floor buses in feed — live count cuts to these":"Low-floor flag not published in the current feed — turning this on shows none, honestly"}</span></span><span class="switch"></span></button>
      <button type="button" class="setting-row" role="switch" aria-checked="${state.showOffDuty}" id="fOffDuty">
        <span class="grow"><span class="title">${esc(t("offDuty"))}</span><span class="sub" style="display:block">Grey buses parked 45+ min · ${fmt(state.counts.offDuty)} now · ${state.showOffDuty?"shown at zoom 14+ (or all zooms after this toggle)":"hidden"}</span></span><span class="switch"></span></button>
      <div class="btn-row" style="position:sticky;bottom:0;background:var(--paper2);padding:10px 0">
        <button type="button" class="btn wide" id="fReset">${esc(t("reset"))}</button>
        <button type="button" class="btn primary wide" id="fApply">${esc(t("apply"))}</button></div>`,
    {sheet:"full",nav:"more"});
  $$("[data-svc]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.svc;
    state.serviceOn.has(k)?state.serviceOn.delete(k):state.serviceOn.add(k);
    b.setAttribute("aria-checked",state.serviceOn.has(k)); busCanvas.redraw(); updateFilterBadge(); showFiltersKeepScroll();
  });
  function showFiltersKeepScroll(){ const y=sheetBody().scrollTop; showFilters(); sheetBody().scrollTop=y; }
  $("#fAccessible").onclick=()=>{ state.accessibleOnly=!state.accessibleOnly; busCanvas.redraw(); updateCounts(); updateFilterBadge();
    if(state.accessibleOnly&&!accessibleN) toast("No accessible flag in feed right now — showing none is honest, not a bug");
    showFiltersKeepScroll(); };
  $("#fOffDuty").onclick=()=>{ state.offDutyExplicit=true; state.showOffDuty=!state.showOffDuty; busCanvas.redraw(); updateFilterBadge(); showFiltersKeepScroll(); };
  $("#fReset").onclick=()=>{ state.serviceOn=new Set(SERVICES.map(s=>s.key)); state.accessibleOnly=false; state.showOffDuty=true; busCanvas.redraw(); updateFilterBadge(); showFilters(); toast("Filters reset",true); };
  $("#fApply").onclick=()=>{ goHome(); toast("Filters applied — "+fmt(visibleBuses().length)+" buses on map",true); };
}

/* ---- layers: traffic legend, live pill, in-place refresh ---- */
let trafficLegendEl=null;
async function renderTrafficLegend(){
  if(!state.layers.traffic){ if(trafficLegendEl) trafficLegendEl.remove(); trafficLegendEl=null; return; }
  const [speeds,hotspots,cameras]=await Promise.all([
    api("/alerts",{kind:"speeds"}).catch(()=>null),
    api("/alerts",{kind:"hotspots",limit:30}).catch(()=>null),
    api("/alerts",{kind:"cameras",limit:30}).catch(()=>null),
  ]);
  if(!state.layers.traffic) return;
  if(trafficLegendEl) trafficLegendEl.remove();
  trafficLegendEl=document.createElement("div");
  trafficLegendEl.id="trafficLegend";
  trafficLegendEl.innerHTML=`<b>Traffic (observed)</b>
    <div class="mode-seg" style="margin:8px 0"><button type="button" class="active" data-tmode="now">Last hour</button><button type="button" data-tmode="typical">Typical</button></div>
    <div id="trafficLegendBody"></div>
    <button type="button" class="btn" id="trafficLegendClose" style="width:100%">Close legend</button>`;
  document.getElementById("app").appendChild(trafficLegendEl);
  const body=trafficLegendEl.querySelector("#trafficLegendBody");
  const scale=`<div class="mini-chips">${[["<8","#c1272d"],["12","#e07b24"],["16","#f2a007"],["22+","#2e9e4f"]].map(([l,c])=>`<span class="mini-chip"><span class="legend-dot" style="background:${c};width:12px;height:12px;display:inline-grid;vertical-align:-2px"></span> ${l} km/h</span>`).join("")}</div>`;
  const render=(mode,hour)=>{
    const medianNow=speeds?.median_kmph_now;
    const byHour=speeds?.median_kmph_by_hour||[];
    body.innerHTML=scale+`
      <p class="home-note">${mode==="typical"?"Typical median by hour (7-day window).":"Last hour median"}: <b>${esc(mode==="typical"?(byHour[hour]??"—"):medianNow??"—")} km/h</b><br>
      Congested places: <b>${fmt(hotspots?.count||0)}</b> · Traffic cameras: <b>${fmt(cameras?.count||0)}</b><br>
      Updated: ${esc(speeds?.freshness?timeIST(speeds.freshness.source_updated):"—")} IST · segments coloured from bus-observed speeds where the feed provides them; advisory markers always shown.</p>
      ${mode==="typical"?`<label class="home-note">Hour of day: <b id="trafficHourLabel">${hour}:00</b></label>
      <input type="range" id="trafficHour" min="0" max="23" value="${hour}" style="width:100%;min-height:48px">`:""}`;
    const slider=body.querySelector("#trafficHour");
    if(slider) slider.addEventListener("input",()=>render("typical",Number(slider.value)));
  };
  render("now",new Date().getHours());
  trafficLegendEl.querySelectorAll("[data-tmode]").forEach(b=>b.onclick=()=>{
    trafficLegendEl.querySelectorAll("[data-tmode]").forEach(x=>x.classList.toggle("active",x===b));
    render(b.dataset.tmode,new Date().getHours());
  });
  trafficLegendEl.querySelector("#trafficLegendClose").onclick=()=>{ trafficLegendEl.remove(); trafficLegendEl=null; };
  // congested + camera markers
  if(window._trafficSpots) map.removeLayer(window._trafficSpots);
  const feats=[...(hotspots?.features||[]).map(f=>({f,c:"#c1272d",label:"Congested: "})),
               ...(cameras?.features||[]).map(f=>({f,c:"#1455a3",label:"Camera: "}))];
  window._trafficSpots=L.layerGroup(feats.map(({f,c,label})=>{
    const co=f.geometry?.coordinates; if(!co) return null;
    return L.circleMarker([co[1],co[0]],{radius:8,color:"#fff",weight:2.5,fillColor:c,fillOpacity:.9})
      .bindTooltip(label+(f.properties?.name||f.properties?.place||""));
  }).filter(Boolean)).addTo(map);
}
function showLayers(){
  state.view="layers";
  const rows=[
    ["liveBuses","Live buses","Every reporting bus, coloured by service. Off also hides the LIVE pill."],
    ["routes","Bus routes","Selected route line (labels, buses and stops stay if off)"],
    ["traffic","Traffic (observed)","Speed legend, congested places, cameras, advisories"],
    ["routeNumbers","Route numbers","Labels where the route is known"],
    ["stops","Bus stops","Stop dots when zoomed in (tap a stop)"],
    ["termini","Termini","A/B end pins of the open route/journey"],
    ["dark","Dark map","Dark basemap (or System in Accessibility)"],
  ];
  view(headHTML("▦ "+esc(t("layers")),"Map layers, labelled.")
    +rows.map(([k,title,sub])=>`
      <button type="button" class="setting-row" role="switch" aria-checked="${!!state.layers[k]}" data-layer="${k}">
      <span class="grow"><span class="title">${esc(title)}</span><span class="sub" style="display:block">${esc(sub)}</span></span><span class="switch"></span></button>`).join("")
    +`<button type="button" class="row" id="layerDash"><span class="route-badge">▦</span><span class="grow"><span class="title">${esc(t("dashboard"))}</span></span><span class="end">›</span></button>
      <button type="button" class="setting-row" role="switch" aria-checked="${state.autoRefresh!==false}" id="autoRefreshRow">
      <span class="grow"><span class="title">Auto-refresh live buses</span><span class="sub" style="display:block">Every 12 seconds while the page is visible</span></span><span class="switch"></span></button>
      <button type="button" class="btn primary" id="refreshTimetables" style="width:100%">↻ Refresh timetables & live data (in place)</button>
      <p class="home-note">Refresh keeps your map position and open panel — no full reload.</p>`,
    {sheet:"full",nav:"more"});
  $$("[data-layer]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.layer; state.layers[k]=!state.layers[k];
    b.setAttribute("aria-checked",state.layers[k]);
    if(k==="dark") setTiles();
    if(k==="traffic"){ drawTraffic(); renderTrafficLegend(); }
    if(k==="stops") refreshStopDots();
    if(k==="routes"&&state.route) drawRouteLine(state.route.directions[state.routeDir].stops);
    if(k==="liveBuses") $("#livePill").style.visibility=state.layers.liveBuses?"":"hidden";
    busCanvas.redraw();
  });
  $("#layerDash").onclick=showDashboard;
  $("#autoRefreshRow").onclick=e=>{ state.autoRefresh=state.autoRefresh===false?true:false; e.currentTarget.setAttribute("aria-checked",state.autoRefresh); toast("Auto-refresh "+(state.autoRefresh?"on":"off")); };
  $("#refreshTimetables").onclick=async()=>{
    const center=map.getCenter(), zoom=map.getZoom();
    await Promise.all([loadLive(true),loadAlerts()]);
    map.setView(center,zoom,{animate:false});
    toast("Live data & timetables refreshed — map context kept",true);
  };
}

/* ---- accessibility: labels, contrast system/high, no-close apply ---- */
function showA11y(){
  state.view="a11y"; const a=state.a11y;
  view(headHTML("♿ "+esc(t("accessibility")),"Saved on this device. Changes apply immediately, without closing this panel.")
    +`<h3 class="section-title">Text size</h3><div class="seg3" id="aText">
        ${[["standard","Default"],["large","Larger"],["xlarge","Largest"]].map(([v,l])=>`<button type="button" data-v="${v}" class="${a.text===v?"active":""}">${l}</button>`).join("")}</div>
      ${[["cb","Colour-blind-safe bus colours","Okabe–Ito palette + letter on every bus"]].map(([k,title,sub])=>`
        <button type="button" class="setting-row" role="switch" aria-checked="${!!a[k]}" data-a11y="${k}">
        <span class="grow"><span class="title">${esc(title)}</span><span class="sub" style="display:block">${esc(sub)}</span></span><span class="switch"></span></button>`).join("")}
      <h3 class="section-title">Contrast</h3><div class="seg3" id="aContrast">
        ${[["system","System"],["high","High"]].map(([v,l])=>`<button type="button" data-v="${v}" class="${(a.contrastMode||(a.contrast?"high":"system"))===v?"active":""}">${l}</button>`).join("")}</div>
      <p class="home-note">High contrast darkens text and dims the basemap so buses and labels stand out.</p>
      ${[["motion","Reduce motion","No pulsing or flying animations"],
         ["zoom","Show zoom buttons","＋ / − buttons on the map. Pinch, double-tap and +/− keys also zoom."]].map(([k,title,sub])=>`
        <button type="button" class="setting-row" role="switch" aria-checked="${!!a[k]}" data-a11y="${k}">
        <span class="grow"><span class="title">${esc(title)}</span><span class="sub" style="display:block">${esc(sub)}</span></span><span class="switch"></span></button>`).join("")}
      <h3 class="section-title">Map theme</h3><div class="seg3" id="aTheme">
        ${[["auto","System"],["light","Light"],["dark","Dark"]].map(([v,l])=>`<button type="button" data-v="${v}" class="${a.theme===v?"active":""}">${l}</button>`).join("")}</div>`,
    {sheet:"full",nav:"more"});
  $$("#aText button").forEach(b=>b.onclick=()=>{ a.text=b.dataset.v; $$("#aText button").forEach(x=>x.classList.toggle("active",x===b)); saveA11y(); });
  $$("#aContrast button").forEach(b=>b.onclick=()=>{ a.contrastMode=b.dataset.v; a.contrast=b.dataset.v==="high"; $$("#aContrast button").forEach(x=>x.classList.toggle("active",x===b)); saveA11y(); });
  $$("#aTheme button").forEach(b=>b.onclick=()=>{ a.theme=b.dataset.v; $$("#aTheme button").forEach(x=>x.classList.toggle("active",x===b)); saveA11y(); setTiles(); });
  $$("[data-a11y]").forEach(b=>b.onclick=()=>{ const k=b.dataset.a11y; a[k]=!a[k]; b.setAttribute("aria-checked",a[k]); saveA11y(); busCanvas.redraw(); });
}

function crowdWord(){
  const h=new Date(new Date().toLocaleString("en-US",{timeZone:"Asia/Kolkata"})).getHours();
  return [7,8,9,17,18,19,20].includes(h)?"Likely packed (peak hour, estimated)":"Sitting likely (off-peak, estimated)";
}
/* route: depot/via from ledger, radial timings, going/coming, plate cards */
async function enrichRoutePanel(){
  const d=state.route; if(!d) return;
  const A=await loadArchive().catch(()=>null);
  if(state.view!=="route"||state.route!==d) return;
  const row=A?.ledger?.routes?.find(r=>String(r[0])===String(d.route));
  const el=$("#routeLedger"); if(el&&row){
    el.innerHTML=`<span class="fact-chip"><small>Depot (archive)</small>${esc(row[3])}</span>
      ${row[12]?`<span class="fact-chip"><small>Via</small>${esc(row[12])}</span>`:""}
      <span class="fact-chip"><small>Buses/day (archive)</small>${esc(row[4])}</span>
      <span class="fact-chip"><small>Km/day</small>${esc(row[6])}</span>`;
  }
}
function radialChartHTML(dir){
  if(!dir?.trips_by_hour) return "";
  const vals=Array.from({length:24},(_,h)=>dir.trips_by_hour[h]||dir.trips_by_hour[String(h)]||0);
  const max=Math.max(1,...vals), cx=90, cy=90;
  const wedges=vals.map((v,h)=>{
    const a1=(h/24)*Math.PI*2-Math.PI/2, a2=((h+0.85)/24)*Math.PI*2-Math.PI/2;
    const r=28+(v/max)*54;
    const x1=cx+Math.cos(a1)*28,y1=cy+Math.sin(a1)*28,x2=cx+Math.cos(a1)*r,y2=cy+Math.sin(a1)*r;
    const x3=cx+Math.cos(a2)*r,y3=cy+Math.sin(a2)*r,x4=cx+Math.cos(a2)*28,y4=cy+Math.sin(a2)*28;
    const sunrise=h>=6&&h<8, sunset=h>=17&&h<19;
    return `<path d="M${x1} ${y1} L${x2} ${y2} A${r} ${r} 0 0 1 ${x3} ${y3} L${x4} ${y4} Z" fill="${sunrise?"#f2a007":sunset?"#c1272d":"#0b4f3a"}" opacity="${0.35+v/max*0.65}"><title>${h}:00 — ${v} departures</title></path>`;
  }).join("");
  return `<div style="text-align:center"><svg viewBox="0 0 180 180" width="190" role="img" aria-label="Departures by hour radial chart">${wedges}
    <text x="90" y="86" text-anchor="middle" font-weight="900" font-size="13" fill="#17251f">Departures</text>
    <text x="90" y="103" text-anchor="middle" font-size="11" fill="#5c6b62">by hour</text>
    <text x="90" y="14" text-anchor="middle" font-size="10" font-weight="800">00</text>
    <text x="168" y="94" text-anchor="middle" font-size="10" font-weight="800">06</text>
    <text x="90" y="176" text-anchor="middle" font-size="10" font-weight="800">12</text>
    <text x="12" y="94" text-anchor="middle" font-size="10" font-weight="800">18</text></svg>
    <p class="home-note">Marigold = sunrise hours · red = sunset peak · GTFS timetable credit: TGSRTC Sep 2026.</p></div>`;
}

async function loadBusTimeline(b){
  const el=$("#busTimeline"); if(!el||!b.routeLabel) return;
  try{
    const d=await api("/route",{route:b.routeLabel});
    if(state.view!=="bus"||state.bus?.veh!==b.veh) return;
    let best=null,bestDist=1e18,bestIdx=0;
    for(const dir of d.directions||[]){
      (dir.stops||[]).forEach((st,i)=>{
        const dd=haversine(b.lat,b.lon,st.lat,st.lon);
        if(dd<bestDist){bestDist=dd;best=dir;bestIdx=i;}
      });
    }
    if(!best) return;
    const stops=best.stops||[];
    el.innerHTML=`<h3 class="section-title">Trip timeline → ${esc(best.towards)}</h3>
      <p class="home-note">Passed stops are timetable-based (per-bus actual times need a matched trip the feed rarely gives); current position is live GPS.</p>
      <div class="timeline">${stops.map((st,i)=>`
        <button type="button" class="tl-stop ${i<bestIdx?"passed":i===bestIdx?"next":""}" data-tl-stop='${esc(JSON.stringify({name:st.name,lat:st.lat,lon:st.lon,id:st.id}))}'>
          <span class="tl-dot"></span><span class="grow"><span class="nm">${esc(st.name)}</span>${i===bestIdx?'<span class="mini-chip">Bus is near here</span>':""}</span>
          <span class="tm">+${esc(st.min_from_start)} min<small>${i<bestIdx?"passed (timetable)":i===bestIdx?"current area":"upcoming"}</small></span></button>`).join("")}
      </div>`;
    $$("[data-tl-stop]",el).forEach(x=>x.onclick=()=>openStop(JSON.parse(x.dataset.tlStop)));
  }catch{}
}
/* stop direction + twin stops, filled after departures load */
const _renderDepartures=renderDepartures;
renderDepartures=function(d,stop){
  _renderDepartures(d,stop);
  const routes=d.timetable?.routes||[];
  const dirEl=$("#stopDirection");
  if(dirEl&&routes.length){
    const towards=[...new Set(routes.map(r=>r.towards))].slice(0,3);
    dirEl.innerHTML=`<p class="home-note"><b>${routes.length} routes</b> · Twd ${esc(towards.join(" · Twd "))}</p>
      <h4 class="group-title">Routes passing here</h4>
      <div class="quick-chips">${routes.slice(0,30).map(r=>`<button type="button" class="chip" data-dep-route="${esc(r.route)}">${esc(r.route)}</button>`).join("")}</div>`;
    $$("[data-dep-route]",dirEl).forEach(b=>b.onclick=()=>openRoute(b.dataset.depRoute));
  }
  const twin=$("#twinStops");
  if(twin){
    api("/stops",{lat:Number(stop.lat).toFixed(5),lon:Number(stop.lon).toFixed(5),limit:6}).then(x=>{
      const others=(x.stops||[]).filter(s=>s.name!==stop.name).slice(0,3);
      if(others.length) twin.innerHTML=`<h4 class="group-title">Twin / opposite-direction stops nearby</h4>`+others.map(s=>`
        <button type="button" class="row" data-open-stop='${esc(JSON.stringify({name:s.name,lat:s.lat,lon:s.lon,id:s.id}))}'>
        <span class="route-badge">⇄</span><span class="grow"><span class="title">${esc(s.name)}</span>
        <span class="sub" style="display:block">${s.walk_m} m away · check direction board before boarding · routes ${(s.routes||[]).slice(0,5).join(", ")}</span></span><span class="end">›</span></button>`).join("");
      bindStopRows(twin);
    }).catch(()=>{});
  }
};
/* keyboard zoom + tap-road picker + aria live description */
document.addEventListener("keydown",e=>{
  if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||"")) return;
  if(e.key==="+"||e.key==="=") map?.zoomIn();
  else if(e.key==="-"||e.key==="_") map?.zoomOut();
});
function installRoadTap(){
  if(!map||map._roadTap) return; map._roadTap=true;
  map.on("click",async e=>{
    if(busCanvas?.hitTest(e.containerPoint)) return;
    try{
      const d=await api("/stops",{lat:e.latlng.lat.toFixed(5),lon:e.latlng.lng.toFixed(5),limit:5});
      const stops=d.stops||[]; if(!stops.length) return;
      const routes=[...new Set(stops.flatMap(s=>s.routes||[]))].slice(0,14);
      openDialog(`<h2>Routes run here</h2><p>Nearest stops to the tapped road:</p>
        ${stops.map(s=>`<button type="button" class="row" data-road-stop='${esc(JSON.stringify({name:s.name,lat:s.lat,lon:s.lon,id:s.id}))}'>
          <span class="route-badge">⌖</span><span class="grow"><span class="title">${esc(s.name)}</span>
          <span class="sub" style="display:block">${s.walk_m} m · routes ${(s.routes||[]).slice(0,6).join(", ")}</span></span><span class="end">›</span></button>`).join("")}
        <div class="quick-chips">${routes.map(r=>`<button type="button" class="chip" data-road-route="${esc(r)}">${esc(r)}</button>`).join("")}</div>
        <div class="btn-row"><button type="button" class="btn wide" data-close-dialog>Close</button></div>`);
      $$("[data-road-stop]").forEach(b=>b.onclick=()=>{closeDialog();openStop(JSON.parse(b.dataset.roadStop));});
      $$("[data-road-route]").forEach(b=>b.onclick=()=>{closeDialog();openRoute(b.dataset.roadRoute);});
    }catch{}
  });
}
/* DOMContentLoaded listener captured original boot; poll for map init */
(function cornerInit(){
  const iv=setInterval(()=>{
    if(typeof map!=="undefined"&&map){
      clearInterval(iv);
      installRoadTap(); updateFilterBadge();
      const pill=$("#livePill");
      if(pill) pill.setAttribute("aria-description","Live TGSRTC buses reporting GPS in the last 5 minutes. Tap for the fleet dashboard.");
      setTimeout(checkNotifySubs,4000);
    }
  },400);
})();
