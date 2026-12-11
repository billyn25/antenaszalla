import {editorialNews,newsRoute,guidesForLocality,OWN_GUIDES_RELEASE} from './editorial-news.mjs';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {DOMAIN,fileForPublicPath,decodeHtml,escapeHtml as esc,metaOf} from './public-seo.mjs';
import {distanceKm,PRIORITY_MUNICIPALITY_CODES,GETARIA_ALIASES,GETARIA_CANONICAL_PATH,COVERAGE_RELEASE} from './municipal-coverage.mjs';
import {displayPlaceName} from './seo-metadata.mjs';
import {localAreaFor,LOCAL_AREA_RELEASE,routeFromBilbao} from './local-area-coverage.mjs';
import {routeFor,formatJourney,validateBilbaoRoutes,BILBAO_JOURNEY_NOTE} from './bilbao-routes.mjs';
import {tdtRegionalData,TDT_REGIONAL_RELEASE,RECEPTION_CSS} from './town-reception.mjs';
import {townNewsLocalities,TOWN_NEWS_RELEASE,TOWN_NEWS_CSS} from '../src/town-news.mjs';
const root=path.resolve(process.env.PRODUCTION_ROOT||'dist');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const coverage=read('coverage-manifest.json'),manifest=read('public-seo-manifest.json'),towns=read('local-pages-manifest.json');
assert.equal(coverage.release,COVERAGE_RELEASE,'Versión de cobertura desactualizada');
assert.equal(coverage.policy.mode,'all-municipalities','Cada municipio debe conservar una ficha propia');
assert.deepEqual(coverage.policy.additionalMunicipalityCodes,PRIORITY_MUNICIPALITY_CODES,'Prioridades de cobertura desactualizadas');
const cachedProvinces=JSON.parse(fs.readFileSync('.cache/municipios-selected.json','utf8')).provinces;
const expected=Object.values(cachedProvinces).flat();
assert.equal(expected.length,2007,'Ha cambiado el inventario municipal que se debe recuperar');
assert.equal(coverage.total,expected.length);assert.equal(coverage.assignments.length,expected.length);
assert.equal(coverage.retained,coverage.total,'Hay municipios sin ficha propia');
assert.equal(coverage.redirected,0,'Quedan municipios agrupados por redirección');
validateBilbaoRoutes(towns);
assert.deepEqual(new Set(coverage.assignments.map(a=>a.code)),new Set(expected.map(t=>t.id)));
assert.equal(towns.length,coverage.retained);assert.equal(coverage.redirected,coverage.total-coverage.retained);
assert.equal(manifest.towns,coverage.retained,'Manifiesto público con número de páginas incoherente');
assert.equal(manifest.coveredMunicipalities,coverage.total,'Manifiesto público con cobertura incompleta');
assert.equal(coverage.provinces.length,Object.keys(cachedProvinces).length,'Cobertura provincial incompleta');
assert.equal(new Set(towns.map(t=>t.province)).size,coverage.provinces.length,'Faltan páginas propias de una provincia');
for(const province of coverage.provinces)assert.equal(province.retained,province.total,`Faltan fichas propias en ${province.province}`);
assert.equal(new Set(towns.map(t=>t.code)).size,expected.length,'Códigos municipales duplicados');
assert.equal(new Set(towns.map(t=>t.publicPath)).size,expected.length,'Dos municipios comparten URL');
const recovery=read('recovery-manifest.json');
assert.equal(recovery.release,'20261127');assert.equal(recovery.municipalities,expected.length);assert.equal(recovery.journeys,expected.length);
assert.equal(recovery.redirectedMunicipalities,0);assert.equal(recovery.origin,'Bilbao');
assert.equal(recovery.editorialRelease,'20261127-limpieza');
assert.equal(recovery.weatherMunicipalities,towns.length);assert.equal(recovery.newsMunicipalities,towns.length);
assert.equal(recovery.regionalTdtPages,towns.length+coverage.provinces.length);
assert.deepEqual(new Set(townNewsLocalities.map(t=>t.code+'|'+t.route)),new Set(towns.map(t=>t.code+'|'+t.publicPath)),'Noticias: inventario distinto al de las fichas canónicas');
for(const asset of ['local-weather.js','local-weather.css'])assert.equal(fs.readFileSync(path.join(root,'assets',asset),'utf8'),fs.readFileSync(path.join('src',asset),'utf8'),'Recurso meteorológico incorrecto: '+asset);
assert.equal(fs.readFileSync(path.join(root,'assets/town-reception.css'),'utf8'),RECEPTION_CSS);
assert.equal(fs.readFileSync(path.join(root,'assets/town-news.css'),'utf8'),TOWN_NEWS_CSS);
const retained=new Map(towns.map(t=>[t.publicPath,t]));
const redirects=new Map(manifest.redirects.map(r=>[r.from,r.to]));
// Netlify normalizes the trailing slash before matching even a forced redirect.
// Check the complete manifest so a canonical slash alias cannot become a loop.
const netlifyRouteKey=route=>route.replace(/\/+$/,'')||'/';
for(const [from,to] of redirects)assert.notEqual(netlifyRouteKey(from),netlifyRouteKey(to),`Redirección a sí misma tras normalizar la barra final en Netlify: ${from} -> ${to}`);
const htmls=new Map(towns.map(t=>[t.publicPath,fs.readFileSync(path.join(root,t.path.slice(1)),'utf8')]));
const retainedCodes=new Set(towns.map(t=>t.code));
for(const town of expected)assert(retainedCodes.has(town.id),`Se ha perdido un municipio del inventario: ${town.name}`);
for(const code of PRIORITY_MUNICIPALITY_CODES)assert(retainedCodes.has(code),`Falta una ficha recuperada del País Vasco: ${code}`);
for(const alias of GETARIA_ALIASES)assert.equal(redirects.get(alias),GETARIA_CANONICAL_PATH,`Alias de Getaria sin redirección directa: ${alias}`);
assert(!redirects.has(GETARIA_CANONICAL_PATH),'La ficha propia de Getaria no debe redirigir');
const deployedRules=fs.readFileSync(path.join(root,'_redirects'),'utf8').split(/\r?\n/).filter(line=>line.trim()&&!line.trim().startsWith('#')).map(line=>line.trim().split(/\s+/));
const localRules=new Map(deployedRules.filter(([from])=>from.startsWith('/')).map(([from,to,status])=>[from,{to,status}]));
assert.equal(localRules.size,redirects.size,'Las reglas de Netlify no coinciden con el manifiesto de aliases');
for(const [from,to] of redirects){const rule=localRules.get(from);assert(rule,`Alias sin regla publicada: ${from}`);assert.equal(rule.to,DOMAIN+to);assert.equal(rule.status,'301!');}
const ruleSources=new Set([...localRules.keys()].map(netlifyRouteKey));
for(const row of coverage.assignments){
 const town=retained.get(row.original);assert(town,`Falta ficha propia: ${row.name}`);
 assert.equal(row.original,row.destination,`Municipio redirigido a otra localidad: ${row.name}`);
 assert.equal(row.url,row.original,`El buscador lleva a otra ficha o a un ancla: ${row.name}`);
 assert.equal(row.code,town.code,`URL de otro municipio: ${row.name}`);
 assert.equal(row.province,town.province);
 assert.equal(row.distanceKm,0,'No debe quedar distancia de agrupación municipal');
 assert(fs.existsSync(path.join(root,row.originalFile.slice(1))),`Falta el HTML de ${row.name}`);
 assert(!redirects.has(row.original),`La URL canónica sigue redirigida: ${row.name}`);
 assert(!ruleSources.has(netlifyRouteKey(row.original)),`Una regla de Netlify redirige la ficha propia: ${row.name}`);
 const html=htmls.get(row.original);
 assert.equal(metaOf(html,'robots'),'index,follow',`Ficha no indexable: ${row.name}`);
 assert(html.includes(`rel="canonical" href="${DOMAIN+row.original}"`),`Canonical de otro municipio: ${row.name}`);
}
const indexable=new Set(manifest.documents.filter(doc=>doc.indexable).map(doc=>DOMAIN+doc.path));
assert.equal(indexable.size,2035+editorialNews.length,'Inventario de URLs indexables incompleto');
for(const a of editorialNews)assert(indexable.has(DOMAIN+newsRoute(a)),`Noticia ausente del inventario: ${a.slug}`);
const sitemapIndex=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
const children=[...sitemapIndex.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>decodeHtml(m[1]));
assert.equal(children.length,12,'Debe haber un sitemap general y once provinciales');
const sitemapUrls=[];
for(const child of children){
 const u=new URL(child);assert.equal(u.origin,DOMAIN);assert(u.pathname.startsWith('/sitemaps/'));
 const xml=fs.readFileSync(path.join(root,u.pathname.slice(1)),'utf8');
 sitemapUrls.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>decodeHtml(m[1])));
}
assert.equal(sitemapUrls.length,indexable.size,'Sitemaps incompletos o duplicados');
assert.deepEqual(new Set(sitemapUrls),indexable,'Los sitemaps no coinciden con las URLs canónicas');
for(const town of towns)assert(indexable.has(DOMAIN+town.publicPath),`Municipio ausente del sitemap: ${town.name}`);
const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const [,href] of home.matchAll(/<a\b[^>]*href="([^"]+)"/g)){
 const url=new URL(decodeHtml(href),DOMAIN);
 if(url.origin===DOMAIN&&retained.has(url.pathname))assert(!url.hash,'Un enlace de pueblo en portada salta a un apartado: '+href);
}
assert(home.includes('id="pais-vasco"'),'Falta la cobertura destacada del País Vasco en portada');
for(const route of ['/antenas-bizkaia/','/antenas-guipuzcoa/','/antenas-alava/',GETARIA_CANONICAL_PATH,'/antenas-bizkaia/lekeitio'])assert(home.includes(`href="${route}"`),`Falta enlace destacado del País Vasco: ${route}`);
const stats=home.match(/<section\b[^>]*\bid="zalla-stats"[^>]*>[\s\S]*?<\/section>/)?.[0];
assert(stats,'Faltan las cifras finales de portada');
const counters=new Map([...stats.matchAll(/<article><strong>([^<]+)<\/strong><span>([^<]+)<\/span><\/article>/g)].map(m=>[decodeHtml(m[2]),Number(decodeHtml(m[1]).replace(/\D/g,''))]));
assert.equal(counters.get('Localidades con página propia'),coverage.retained,'Portada: el contador no coincide con las páginas locales publicadas');
assert.equal(counters.get('Provincias organizadas'),coverage.provinces.length,'Portada: contador provincial incoherente');
assert(!stats.includes('Pueblos con página local'),'Portada: etiqueta antigua del contador local');
assert(stats.includes(`${coverage.total.toLocaleString('es-ES')} municipios`),'Portada: falta la cobertura municipal total');
assert(stats.includes(`${coverage.provinces.length} provincias`),'Portada: falta la cobertura provincial total');
const payloadScript=home.match(/<script\b[^>]*data-enquiry-towns[^>]*>([\s\S]*?)<\/script>/);
assert(payloadScript,'Falta la referencia al directorio del buscador');
assert.equal(payloadScript[1].trim(),'','El directorio debe compartirse como archivo, no repetirse en el HTML');
const payloadUrl=new URL(decodeHtml(payloadScript[0].match(/data-src="([^"]+)"/)?.[1]||''),DOMAIN);
assert.equal(payloadUrl.origin,DOMAIN);assert.equal(payloadUrl.pathname,'/assets/municipios-consulta.json');
const payload=read(payloadUrl.pathname.slice(1));
assert.equal(payload.length,coverage.total,'Buscador incompleto');
const directoryByRoute=new Map(payload.map(entry=>[entry.route,entry]));
assert.equal(directoryByRoute.size,payload.length,'Buscador con rutas duplicadas');
for(const row of coverage.assignments){
 const entry=directoryByRoute.get(row.original);assert(entry,'Falta municipio en buscador: '+row.name);
 assert.equal(entry.name,displayPlaceName(row.name));assert.equal(entry.province,displayPlaceName(row.province));
 assert.equal(entry.journey,formatJourney(routeFor(row.code)),`Recorrido incoherente en buscador: ${row.name}`);
}
assert(home.includes('data-town-finder'),'Falta el buscador de portada');
assert.equal(fs.readFileSync(path.join(root,'assets/town-finder.js'),'utf8'),fs.readFileSync('src/town-finder.js','utf8'),'Buscador publicado desactualizado');
const map=fs.readFileSync(path.join(root,'assets/cobertura-provincias.svg'),'utf8');
assert(map.includes('<svg')&&map.includes('viewBox='),'Falta el mapa SVG compartido');
assert(home.includes('src="/assets/cobertura-provincias.svg'),'La portada no usa el mapa compartido');
assert(!/<svg\b[^>]*class="zalla-spain-map"/.test(home),'El mapa completo sigue repetido dentro del HTML');
const localAreaManifest=read('local-area-manifest.json');
assert.equal(localAreaManifest.release,LOCAL_AREA_RELEASE);assert.equal(localAreaManifest.towns,towns.length);
const expectedPostalCount=towns.filter(t=>localAreaFor(t).postalCodes.length).length;
assert.equal(localAreaManifest.withPostalReferences,expectedPostalCount,'El inventario postal no refleja las referencias conocidas');
const docs=new Map(manifest.documents.map(d=>[d.path,d]));
const contextualIncoming=new Map(towns.map(t=>[t.publicPath,new Set()]));
const provinceLinks=new Map();
let contextualLinkCount=0;
for(const town of towns){
 const html=htmls.get(town.publicPath);
 assert.equal((html.match(/id="canales-tdt-provincia"/g)||[]).length,1,'Canales ausentes o repetidos: '+town.name);
 assert(html.includes(`data-tdt-region="${tdtRegionalData.provinceRegions[town.province]}"`)&&html.includes(`data-tdt-reviewed="${TDT_REGIONAL_RELEASE}"`),'Canales de otra región: '+town.name);
 assert.equal((html.match(/data-local-weather\s/g)||[]).length,1,'Previsión ausente o repetida: '+town.name);
 assert(html.includes(`data-weather-code="${town.code}"`),'Previsión de otro municipio: '+town.name);
 assert(html.includes('/assets/local-weather.js')&&html.includes('/assets/local-weather.css'),'Faltan recursos meteorológicos: '+town.name);
 for(const id of ['tiempo','canales-tdt-provincia']){
  const block=html.match(new RegExp(`<section\\b[^>]*id="${id}"[^>]*>[\\s\\S]*?<\\/section>`))?.[0]||'';
  assert(block&&!/<a\b[^>]*href="https?:/i.test(block),'Sigue habiendo enlaces externos en '+id+': '+town.name);
 }
 assert(!/class="(?:local-area-sources|local-guide-sources)"/.test(html),'Siguen las notas de fuentes geográficas: '+town.name);
 assert.equal((html.match(/id="actualidad-television-local"/g)||[]).length,1,'Guías ausentes o repetidas: '+town.name);
 assert(html.includes(`data-own-guides-code="${town.code}"`)&&html.includes(`data-own-guides-release="${OWN_GUIDES_RELEASE}"`),'Guías de otra localidad: '+town.name);
 const newsBlock=html.match(/<section\b[^>]*id="actualidad-television-local"[^>]*>[\s\S]*?<\/section>/)?.[0]||'';
 const expectedGuides=guidesForLocality(editorialNews,town.publicPath,town.publicPath.split('/')[1].replace('antenas-',''),3);
 assert.equal((newsBlock.match(/<h3>/g)||[]).length,expectedGuides.length,'Número de guías incorrecto: '+town.name);
 for(const g of expectedGuides)assert(newsBlock.includes(`href="${g.route}"`),'Guía incorrecta: '+town.name);
 assert(!/<a\b[^>]*href="https?:/i.test(newsBlock)&&!newsBlock.includes('town-news-source'),'Titular externo en la ficha: '+town.name);
 for(const id of ['canales-tdt-provincia','actualidad-television-local','tiempo'])assert(html.includes(`href="#${id}"`),'Falta acceso a información práctica: '+town.name);
 const localArea=localAreaFor(town);
 assert.equal((html.match(/data-local-area-code=/g)||[]).length,1,`Bloque de dirección duplicado o ausente: ${town.name}`);
 assert(html.includes(`data-local-area-release="${LOCAL_AREA_RELEASE}"`),`Falta la revisión local actual: ${town.name}`);
 assert(html.includes(`data-local-area-code="${town.code}"`),`Referencias de otro municipio: ${town.name}`);
 if(!localArea.postalCodes.length){
  assert(html.includes('Indica calle, número y código postal'),`Falta orientación para ubicar una instalación sin referencia postal: ${town.name}`);
  assert(!html.includes('class="local-area-postcodes"'),`Se ha publicado una referencia postal no documentada: ${town.name}`);
 }
 for(const item of [...localArea.areas,...localArea.streets])assert(html.includes(esc(item.name)),`Referencia geográfica no visible: ${town.name} / ${item.name}`);
 for(const item of localArea.postalCodes)assert(html.includes(esc(item.code))&&html.includes(esc(item.scope)),`Código postal sin alcance: ${town.name} / ${item.code}`);
 const journey=routeFor(town.code),journeyText=esc(formatJourney(journey));
 const routeSummaries=[...html.matchAll(/<aside\b[^>]*data-bilbao-route="([^"]+)"[^>]*>([\s\S]*?)<\/aside>/g)];
 assert.equal(routeSummaries.length,1,`Resumen de desplazamiento duplicado o ausente: ${town.name}`);
 assert.equal(routeSummaries[0][1],town.code);assert(routeSummaries[0][2].includes(journeyText),`Distancia o tiempo estático incorrecto: ${town.name}`);
 assert(html.includes(`<p class="journey-total">${journeyText}</p>`),`Recorrido no visible en la preparación de visita: ${town.name}`);
 assert(html.includes(esc(BILBAO_JOURNEY_NOTE)),`Falta la precisión sobre tiempo de conducción: ${town.name}`);
 assert(html.includes(`href="${esc(routeFromBilbao(town))}"`),`Ruta de Maps con origen o destino incorrectos: ${town.name}`);
 assert(!/origin=Zalla|desde Zalla a|ruta y kilómetros desde Zalla/.test(html),`Origen antiguo del desplazamiento: ${town.name}`);
 const navs=[...html.matchAll(/<nav\b(?=[^>]*\bdata-contextual-town-links\b)[^>]*>([\s\S]*?)<\/nav>/g)];
 assert.equal(navs.length,1,`Debe existir una navegación contextual: ${town.name}`);
 const links=[...navs[0][1].matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
 const candidates=towns.filter(t=>t.province===town.province&&t.code!==town.code).sort((a,b)=>distanceKm(town,a)-distanceKm(town,b)||a.code.localeCompare(b.code));
 assert(links.length>=Math.min(5,candidates.length)&&links.length<=6,`Número de enlaces contextuales fuera de 5–6: ${town.name}`);
 const destinations=new Set();let previousDistance=-1;
 for(const [,href,label] of links){
  const url=new URL(decodeHtml(href),DOMAIN+town.publicPath);
  assert.equal(url.origin,DOMAIN,`Enlace contextual externo: ${town.name}`);
  assert(!url.hash&&!url.search,`El enlace contextual debe ir a la página propia: ${href}`);
  const target=retained.get(url.pathname);assert(target,`Destino contextual no retenido: ${href}`);
  assert.notEqual(target.code,town.code,`Autoenlace contextual: ${town.name}`);
  assert.equal(target.province,town.province,`Enlace contextual fuera de la provincia: ${town.name}`);
  assert(!destinations.has(target.publicPath),`Destino contextual duplicado: ${town.name}`);
  const labelName=label.match(/<span>([\s\S]*?)<\/span>/)?.[1];
  const labelJourney=label.match(/<small>([\s\S]*?)<\/small>/)?.[1];
  assert.equal(decodeHtml(labelName||'').trim(),`Antenista en ${displayPlaceName(target.name)}`,`Etiqueta de localidad incoherente: ${href}`);
  assert.equal(decodeHtml(labelJourney||'').trim(),`${formatJourney(routeFor(target.code))} desde Bilbao`,`Recorrido de localidad cercana incorrecto: ${href}`);
  const distance=distanceKm(town,target);
  assert(distance>=previousDistance-1e-9,`Enlaces sin ordenar por cercanía: ${town.name}`);
  previousDistance=distance;destinations.add(target.publicPath);
  contextualIncoming.get(target.publicPath).add(town.publicPath);contextualLinkCount++;
 }
 for(const target of candidates.slice(0,Math.min(5,candidates.length)))assert(destinations.has(target.publicPath),`Falta una de las localidades más próximas a ${town.name}: ${target.name}`);
 const provinceRoute='/'+town.publicPath.split('/').filter(Boolean)[0]+'/';
 assert.equal(docs.get(provinceRoute)?.type,'province',`Índice provincial inexistente: ${town.name}`);
 assert(html.includes(`href="${provinceRoute}"`),`Falta el enlace al índice provincial: ${town.name}`);
 if(!provinceLinks.has(provinceRoute)){
  const provinceHtml=fs.readFileSync(path.join(root,docs.get(provinceRoute).file),'utf8');
  assert(provinceHtml.includes(`data-tdt-region="${tdtRegionalData.provinceRegions[town.province]}"`),'Referencia de canales incorrecta en '+town.province);
  const directoryRows=[...provinceHtml.matchAll(/<li\b[^>]*data-town="[^"]*"[^>]*>([\s\S]*?)<\/li>/g)];
  const expectedTowns=towns.filter(t=>t.province===town.province);
  assert.equal(directoryRows.length,expectedTowns.length,`Directorio provincial incompleto: ${town.province}`);
  const rowPaths=new Set();
  for(const [,body] of directoryRows){
   const href=decodeHtml(body.match(/href="([^"]+)"/)?.[1]||'');
   const member=retained.get(href);
   assert(member&&member.province===town.province,`Ficha incorrecta en el directorio provincial: ${href}`);
   assert(!rowPaths.has(href),`Ficha repetida en el directorio provincial: ${href}`);rowPaths.add(href);
   assert(body.includes(`<span class="town-journey">${esc(formatJourney(routeFor(member.code)))}</span>`),`Falta distancia y tiempo en el directorio: ${member.name}`);
  }
  const routes=new Set();
  for(const [,href] of provinceHtml.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)){
   const url=new URL(decodeHtml(href),DOMAIN+provinceRoute);
   if(url.origin===DOMAIN&&!url.hash&&!url.search)routes.add(url.pathname);
  }
  provinceLinks.set(provinceRoute,routes);
 }
 assert(provinceLinks.get(provinceRoute).has(town.publicPath),`La página no recibe enlace desde su índice provincial: ${town.name}`);
}
for(const town of towns)assert(contextualIncoming.get(town.publicPath).size>=1,`Página sin enlace entrante desde otra localidad: ${town.name}`);
for(const doc of manifest.documents){
 const html=fs.readFileSync(path.join(root,doc.file),'utf8');
 assert(!/<svg\b[^>]*class="zalla-spain-map"/.test(html),`Mapa completo repetido en el HTML: ${doc.path}`);
 assert(!/class="stars"/.test(html),`Las estrellas decorativas siguen publicadas: ${doc.path}`);
 const enquiryScript=html.match(/<script\b[^>]*data-enquiry-towns[^>]*>([\s\S]*?)<\/script>/);
 if(/\bdata-local-enquiry\b/.test(html))assert(enquiryScript,`Formulario sin directorio de consulta: ${doc.path}`);
 if(enquiryScript){
  assert.equal(enquiryScript[1].trim(),'',`Directorio municipal repetido dentro del HTML: ${doc.path}`);
  assert(enquiryScript[0].includes('data-src="/assets/municipios-consulta.json'),`Directorio compartido incorrecto: ${doc.path}`);
 }
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,'IDs duplicados: '+doc.path);
 for(const match of html.matchAll(/\bdata-route="([^"]*)"/g)){
  const u=new URL(decodeHtml(match[1]),'https://antenaszalla.com');assert(docs.has(u.pathname));
  if(u.hash)assert(fs.readFileSync(path.join(root,fileForPublicPath(u.pathname)),'utf8').includes(`id="${u.hash.slice(1)}"`));
 }
}
console.log(`COBERTURA RECUPERADA OK: ${coverage.total} municipios, ${coverage.retained} páginas propias, ${coverage.redirected} redirecciones entre municipios, ${sitemapUrls.length} URLs en sitemaps, ${contextualLinkCount} enlaces contextuales, ${towns.length} recorridos por carretera, ${expectedPostalCount} fichas con referencias postales documentadas; buscador y mapa compartidos verificados.`);
