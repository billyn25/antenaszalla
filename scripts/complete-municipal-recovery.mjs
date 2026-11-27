import fs from 'node:fs';
import path from 'node:path';
import {escapeHtml as esc} from './public-seo.mjs';
import {displayPlaceName} from './seo-metadata.mjs';
import {routeFor,formatJourney,validateBilbaoRoutes} from './bilbao-routes.mjs';
import {compactTownServiceCards} from './service-guides.mjs';
import {regionalTdtSection} from './town-reception.mjs';
import {renderLocalWeather,copyLocalWeatherAssets,localWeatherAssetTags} from './local-weather.mjs';

const root=path.resolve(process.env.PRODUCTION_ROOT||'dist');
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const manifest=read('public-seo-manifest.json');
const towns=read('local-pages-manifest.json');
const coverage=read('coverage-manifest.json');
const townsByPath=new Map(towns.map(town=>[town.publicPath,town]));
const provincesByPath=new Map(towns.map(town=>[town.publicPath.slice(0,town.publicPath.lastIndexOf('/')+1),town.province]));
validateBilbaoRoutes(towns);
if(towns.length!==coverage.total||coverage.redirected!==0)throw new Error('La recuperación debe conservar la ficha de cada municipio');

const dataUrl='/assets/municipios-consulta.json?v=20261127';
const directory=towns.map(t=>({
 name:displayPlaceName(t.name),province:displayPlaceName(t.province),route:t.publicPath,
 journey:formatJourney(routeFor(t.code)),
 aliases:t.code==='20039'?['Guetaria']:[]
}));
fs.writeFileSync(path.join(root,'assets/municipios-consulta.json'),JSON.stringify(directory)+'\n');
fs.copyFileSync('src/town-finder.js',path.join(root,'assets/town-finder.js'));
copyLocalWeatherAssets(root);

const mapPattern=/<svg\b[^>]*\bclass="zalla-spain-map"[\s\S]*?<\/svg>/;
let mapSaved=false;
let homeBefore=0,homeAfter=0,mapInstances=0;
let weatherMunicipalities=0,newsMunicipalities=0,regionalTdtPages=0;
const mapStyles=`.coverage-inactive{fill:#1b394b;stroke:#608093;stroke-width:.7;stroke-linejoin:round}.coverage-active{fill:url(#zalla-province-fill);stroke:#caf0ff;stroke-width:1.2;stroke-linejoin:round}.coverage-map-indices circle{fill:#09293e;stroke:#a5e3ff;stroke-width:.8}.coverage-map-indices text{fill:#fff;font-family:Arial,sans-serif;font-size:8px;font-weight:700;text-anchor:middle}.coverage-island-box{fill:none;stroke:#7ba2b044;stroke-width:1;stroke-dasharray:4 5}.coverage-island-label{fill:#81a0b1;font:12px Arial,sans-serif}.coverage-map-signature{fill:#7399ae;font:12px Arial,sans-serif;letter-spacing:2px;text-anchor:end}.coverage-signature-rule{stroke:#6cc7ef;stroke-width:2;transform:translateX(-64px)}`;

for(const doc of manifest.documents){
 const file=path.join(root,doc.file);
 let html=fs.readFileSync(file,'utf8');
 if(doc.path==='/')homeBefore=Buffer.byteLength(html);
 const map=html.match(mapPattern)?.[0];
 if(map){
  if(!mapSaved){
   const svg=map.replace(/<a\b[^>]*>|<\/a>/g,'').replace('</defs>',`</defs><style>${mapStyles}</style>`)
    .replace('Mapa geográfico de España con las once provincias de servicio resaltadas y enlazadas a sus municipios.','Mapa de España con las once provincias de servicio resaltadas. Los enlaces a los municipios se muestran junto al mapa.');
   fs.writeFileSync(path.join(root,'assets/cobertura-provincias.svg'),svg+'\n');
   mapSaved=true;
  }
  html=html.replace(mapPattern,'<img class="zalla-spain-map" src="/assets/cobertura-provincias.svg?v=20261127" width="860" height="640" loading="lazy" decoding="async" alt="Cobertura de Antenas Zalla: País Vasco, Burgos, Cantabria, Navarra, La Rioja, León, Palencia, Valladolid y Segovia">');
  mapInstances++;
 }
 // Decorative stars are not customer reviews.
 html=html.replace(/<div\b[^>]*class="stars"[^>]*>[\s\S]*?<\/div>/g,'');
 html=html.replace(/<script\b[^>]*data-enquiry-towns[^>]*>[\s\S]*?<\/script>/,
  `<script type="application/json" data-enquiry-towns data-src="${dataUrl}"></script>`);
 html=html.replace(/href="\/assets\/site\.css(?:\?[^"]*)?"/g,'href="/assets/site.css?v=zalla-20261127-contexto"')
  .replace(/src="\/assets\/site\.js(?:\?[^"]*)?"/g,'src="/assets/site.js?v=zalla-20261127"');
 if(['town','province'].includes(doc.type)){
  const context=doc.type==='town'?townsByPath.get(doc.path):{type:'province',name:provincesByPath.get(doc.path)};
  const regional=regionalTdtSection(context);
  if(!regional||!html.match(/<section\b[^>]*\bid="servicios"[^>]*>/))throw new Error('Falta ubicación para los canales regionales: '+doc.path);
  html=html.replace(/<section\b[^>]*\bid="servicios"[^>]*>/,opening=>regional+opening);
  if(!html.includes('/assets/town-reception.css'))html=html.replace('</head>','<link rel="stylesheet" href="/assets/town-reception.css?v=20261127-regional"></head>');
  else html=html.replace(/href="\/assets\/town-reception\.css(?:\?[^"]*)?"/g,'href="/assets/town-reception.css?v=20261127-regional"');
  regionalTdtPages++;
 }
 if(doc.type==='town'){
  const town=townsByPath.get(doc.path);
  html=compactTownServiceCards(html,town);
  html=html.replace('<p class="local-area-note">El diagnóstico y los materiales', '<p class="route-attribution">Datos de rutas: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>. Tiempo de conducción sin tráfico en directo.</p><p class="local-area-note">El diagnóstico y los materiales');
  const contextNav=`<nav class="wrap municipal-context-nav" aria-label="Información práctica en ${esc(displayPlaceName(town.name))}"><a href="#canales-tdt-provincia">Canales y UHD</a><a href="#actualidad-television-local">Noticias de televisión</a><a href="#tiempo">El tiempo en tu pueblo</a></nav>`;
  html=html.replace(/(<aside\b[^>]*data-bilbao-route[^>]*>[\s\S]*?<\/aside>)/,block=>block+contextNav+renderLocalWeather(town));
  html=html.replace('</head>',localWeatherAssetTags()+'</head>');
  if(!html.includes('data-weather-code="'+town.code+'"'))throw new Error('Falta previsión municipal: '+town.name);
  if(!html.includes('id="actualidad-television-local"'))throw new Error('Faltan noticias municipales: '+town.name);
  weatherMunicipalities++;newsMunicipalities++;
 }
 if(!['legal','error'].includes(doc.type)){
  html=html.replace(/(<section\b[^>]*\bid="contacto"[^>]*>)([\s\S]*?)(<\/section>)/,(_,open,body,close)=>
   open+(body.includes('service-whatsapp-note')?body:body.replace(/(<h2\b[^>]*>[\s\S]*?<\/h2>)/,'$1<p class="preferred-whatsapp"><strong>Preferible por WhatsApp.</strong> Déjanos tu pueblo y un mensaje con lo que necesitas para poder atenderte lo antes posible.</p>'))+close);
 }
 if(doc.path==='/'){
  const finder=`<div class="town-finder" data-town-finder data-source="${dataUrl}"><label for="find-your-town">Busca tu pueblo en las 11 provincias</label><div class="town-finder-field"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input id="find-your-town" type="search" placeholder="Por ejemplo: Zalla, Eibar, Nájera…" autocomplete="off" aria-describedby="town-finder-status"></div><p id="town-finder-status" role="status" aria-live="polite">Escribe al menos dos letras. También puedes elegir una provincia debajo.</p><ul class="town-finder-results" data-town-results hidden></ul></div>`;
  html=html.replace('<div class="basque-coverage"',finder+'<div class="basque-coverage"');
  html=html.replace('</head>','<script src="/assets/town-finder.js?v=20261127" defer></script></head>');
  homeAfter=Buffer.byteLength(html);
 }
 fs.writeFileSync(file,html);
}
if(!mapSaved)throw new Error('No se ha generado el mapa compartido de cobertura');
fs.appendFileSync(path.join(root,'assets/site.css'),fs.readFileSync('src/recovery.css','utf8'));
fs.writeFileSync(path.join(root,'recovery-manifest.json'),JSON.stringify({
 release:'20261127',municipalities:towns.length,provinces:coverage.provinces.length,
 editorialRelease:'20261127-contexto',weatherMunicipalities,newsMunicipalities,regionalTdtPages,
 redirectedMunicipalities:coverage.redirected,journeys:towns.length,mapInstances,
 homeHtmlBytesBefore:homeBefore,homeHtmlBytesAfter:homeAfter,
 contactPhone:'+34670042626',origin:'Bilbao'
},null,2)+'\n');
console.log(`RECUPERACIÓN OK: ${towns.length} pueblos con ruta por carretera, buscador completo y mapa compartido. HTML portada: ${homeBefore} → ${homeAfter} bytes.`);
