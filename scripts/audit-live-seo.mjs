import {editorialNews,newsRoute,OWN_GUIDES_RELEASE,guidesForLocality} from './editorial-news.mjs';
// Public HTTP verification. Does not submit indexing requests or modify Search Console.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {COVERAGE_CSS,COVERAGE_RELEASE,PRIORITY_MUNICIPALITY_CODES,GETARIA_CANONICAL_PATH} from './municipal-coverage.mjs';
import { DOMAIN, publicPath, metaOf, decodeHtml, escapeHtml as esc } from './public-seo.mjs';
import { guides, guideRoute, SERVICE_RELEASE } from './service-guides.mjs';
import { EDITORIAL_CSS } from './reduce-town-boilerplate.mjs';
import { NEARBY_TOWN_LINKS_CSS } from './nearby-town-links.mjs';
import { TDT_GUIDE_ROUTE,TDT_GUIDE_RELEASE,TDT_GUIDE_CSS } from './tdt-update-guide.mjs';
import { COMMUNITIES_CSS } from './communities.mjs';
import { BURGOS_COVERAGE_CSS } from './burgos-coverage.mjs';
import { LOCAL_AREA_CSS,LOCAL_AREA_RELEASE,localAreaFor,routeFromBilbao } from './local-area-coverage.mjs';
import { routeFor,formatJourney,validateBilbaoRoutes,BILBAO_JOURNEY_NOTE } from './bilbao-routes.mjs';
import { displayPlaceName } from './seo-metadata.mjs';
import {tdtRegionalData,TDT_REGIONAL_RELEASE,RECEPTION_CSS} from './town-reception.mjs';
import {TOWN_NEWS_RELEASE,TOWN_NEWS_CSS} from '../src/town-news.mjs';

const root=path.resolve(process.env.PRODUCTION_ROOT||'dist');
const allTowns=process.argv.includes('--all-towns');
const recoveryCss=fs.readFileSync(new URL('../src/recovery.css',import.meta.url),'utf8');

async function request(url) {
  let lastError;
  for(let attempt=0;attempt<2;attempt++){
    try{return await fetch(url, {redirect:'manual', signal:AbortSignal.timeout(15000), headers:{'user-agent':'AntenasZalla-SEO-Check/1.0'}});}
    catch(error){lastError=error;if(attempt===0)await new Promise(resolve=>setTimeout(resolve,300));}
  }
  throw new Error('No se pudo verificar por HTTP: '+url,{cause:lastError});
}
async function text200(url) {
  const response = await request(url);
  if (response.status!==200) {await response.body?.cancel(); throw new Error(`${url}: expected direct 200, got ${response.status}`);}
  if (/noindex/i.test(response.headers.get('x-robots-tag')||'')) throw new Error(`${url}: HTTP noindex`);
  return response.text();
}

// Check the mobile header and exact interface assets, including cached deployments.
const mobileHome = await text200(DOMAIN+'/');
if (!mobileHome.includes('aria-controls="site-navigation"')) throw new Error('Mobile menu is not public yet');
if(/href="\/antenas-[^"/]+\/[^"/#]+#[^"]+"/.test(mobileHome))throw new Error('Los enlaces de pueblos de portada aún saltan a apartados interiores');
for (const asset of ['site.css','site.js','zallatel-content.css','town-finder.js']) {
  const published=await text200(DOMAIN+'/assets/'+asset);
  const additions=asset==='site.css'
    ? COMMUNITIES_CSS+EDITORIAL_CSS+COVERAGE_CSS+NEARBY_TOWN_LINKS_CSS+LOCAL_AREA_CSS+recoveryCss
    : asset==='zallatel-content.css'?BURGOS_COVERAGE_CSS:'';
  const expected=fs.readFileSync(new URL('../src/'+asset,import.meta.url),'utf8')+additions;
  if (published!==expected) throw new Error(`Interface asset is not current: ${asset}`);
}
for(const asset of ['local-weather.js','local-weather.css'])assert.equal(await text200(DOMAIN+'/assets/'+asset),fs.readFileSync(new URL('../src/'+asset,import.meta.url),'utf8'),'El recurso meteorológico publicado no coincide: '+asset);
assert.equal(await text200(DOMAIN+'/assets/town-reception.css'),RECEPTION_CSS,'La presentación de canales no está actualizada');
assert.equal(await text200(DOMAIN+'/assets/town-news.css'),TOWN_NEWS_CSS,'La presentación de noticias no está actualizada');
// Verify this content release, rather than accepting a healthy but older deployment.
const serviceIndex = await text200(DOMAIN+'/servicios/');
if (!serviceIndex.includes(`data-service-release="${SERVICE_RELEASE}"`)) throw new Error('The service content release is not public yet');
for (const guide of guides) {
  const html=await text200(DOMAIN+guideRoute(guide));
  if (!html.includes(`data-service-release="${SERVICE_RELEASE}"`) || !html.includes('id="presupuesto"')) throw new Error(`Incomplete service guide: ${guide.slug}`);
}
// A missing manifest means the tested SEO release has not reached the CDN yet.
const manifest = JSON.parse(await text200(DOMAIN+'/public-seo-manifest.json'));
const coverage=JSON.parse(await text200(DOMAIN+'/coverage-manifest.json'));
const localAreas=JSON.parse(await text200(DOMAIN+'/local-area-manifest.json'));
const recovery=JSON.parse(await text200(DOMAIN+'/recovery-manifest.json'));
const localManifest=JSON.parse(await text200(DOMAIN+'/local-pages-manifest.json'));
validateBilbaoRoutes(localManifest);
if(coverage.release!==COVERAGE_RELEASE||coverage.policy.mode!=='all-municipalities'||coverage.total!==2007||coverage.retained!==2007||coverage.redirected!==0||manifest.towns!==2007||localManifest.length!==2007)throw new Error('The complete municipality recovery is not public yet');
if(recovery.release!=='20261127'||recovery.municipalities!==2007||recovery.journeys!==2007||recovery.redirectedMunicipalities!==0||recovery.origin!=='Bilbao')throw new Error('The journey and interface recovery release is not public yet');
if(recovery.editorialRelease!=='20261127-limpieza'||recovery.weatherMunicipalities!==2007||recovery.newsMunicipalities!==2007||recovery.regionalTdtPages!==2018)throw new Error('La limpieza visual de noticias, canales y tiempo no está publicada todavía');
const municipalByPath=new Map(localManifest.map(town=>[town.publicPath,town]));
if(municipalByPath.size!==2007||new Set(localManifest.map(town=>town.code)).size!==2007||coverage.assignments.length!==2007)throw new Error('Municipalities or canonical paths are missing or duplicated');
for(const row of coverage.assignments){
  const town=municipalByPath.get(row.original);
  if(!town||town.code!==row.code||row.original!==row.destination||row.url!==row.original)throw new Error(`A municipality still points to a different locality: ${row.name}`);
}
if(localAreas.release!==LOCAL_AREA_RELEASE||localAreas.towns!==2007||localAreas.documents.length!==2007)throw new Error('Local address references are not current');
const expectedPostalCount=localManifest.filter(town=>localAreaFor(town).postalCodes.length).length;
if(localAreas.withPostalReferences!==expectedPostalCount)throw new Error('Documented postal references are missing or invented');
const postalRows=new Map(localAreas.documents.map(row=>[row.code,row]));
for(const town of localManifest){
  const area=localAreaFor(town),row=postalRows.get(town.code);
  if(!row||row.path!==town.publicPath||row.postalReferences!==area.postalCodes.length||row.streets!==area.streets.length||row.areas!==area.areas.length)throw new Error(`Local references differ from documented data: ${town.name}`);
}
const payloadScript=mobileHome.match(/<script\b[^>]*data-enquiry-towns[^>]*>([\s\S]*?)<\/script>/);
if(!payloadScript||payloadScript[1].trim())throw new Error('The municipality directory is still embedded in the homepage');
const payloadUrl=new URL(decodeHtml(payloadScript[0].match(/data-src="([^"]+)"/)?.[1]||''),DOMAIN);
if(payloadUrl.origin!==DOMAIN||payloadUrl.pathname!=='/assets/municipios-consulta.json')throw new Error('Wrong municipality directory asset');
const directory=JSON.parse(await text200(payloadUrl.href));
const directoryByPath=new Map(directory.map(entry=>[entry.route,entry]));
if(directory.length!==2007||directoryByPath.size!==2007)throw new Error('The public town finder is incomplete');
for(const town of localManifest){
  const entry=directoryByPath.get(town.publicPath);
  if(!entry||entry.name!==displayPlaceName(town.name)||entry.province!==displayPlaceName(town.province)||entry.journey!==formatJourney(routeFor(town.code)))throw new Error(`Wrong town finder destination or journey: ${town.name}`);
}
if(!mobileHome.includes('data-town-finder')||!mobileHome.includes('src="/assets/cobertura-provincias.svg')||/<svg\b[^>]*class="zalla-spain-map"/.test(mobileHome))throw new Error('Shared map and town finder are not public yet');
assert.equal(await text200(DOMAIN+'/assets/cobertura-provincias.svg'),fs.readFileSync(path.join(root,'assets/cobertura-provincias.svg'),'utf8'),'Shared coverage map differs from the verified build');
const priorityCodes=new Set(PRIORITY_MUNICIPALITY_CODES);
const priorityRows=coverage.assignments.filter(row=>priorityCodes.has(row.code));
if(priorityRows.length!==priorityCodes.size||priorityRows.some(row=>row.original!==row.destination))throw new Error('A restored Basque locality still redirects to another municipality');
const localGuidePaths=new Set([...priorityRows.map(row=>row.original),'/antenas-bizkaia/lekeitio']);
const tdtGuide=await text200(DOMAIN+TDT_GUIDE_ROUTE);
if(!manifest.documents.some(doc=>doc.path===TDT_GUIDE_ROUTE&&doc.type==='guide'&&doc.indexable)||!tdtGuide.includes(`data-tdt-guide-release="${TDT_GUIDE_RELEASE}"`)||metaOf(tdtGuide,'robots')!=='index,follow'||!tdtGuide.includes(`rel="canonical" href="${DOMAIN+TDT_GUIDE_ROUTE}"`))throw new Error('The La Séptima / UHD guide is not published with its canonical metadata');
if(await text200(DOMAIN+'/assets/tdt-update-guide.css')!==TDT_GUIDE_CSS)throw new Error('The UHD guide stylesheet is not current');
const blog=await text200(DOMAIN+'/blog/');
if(metaOf(blog,'robots')!=='index,follow')throw new Error('Public blog is blocked by robots noindex');
if(!blog.includes(`data-own-guides-release="${OWN_GUIDES_RELEASE}"`)||blog.includes('id="news-items"')||blog.includes('id="cambios-satelite"'))throw new Error('El blog aún muestra noticias externas');
if(!blog.includes(`data-tdt-guide-release="${TDT_GUIDE_RELEASE}"`)||!blog.includes(`href="${TDT_GUIDE_ROUTE}"`))throw new Error('The server-rendered blog lost the UHD guide link');
const redirects=new Map(manifest.redirects.map(r=>[r.from,r.to]));
const localSeo=JSON.parse(fs.readFileSync(path.join(root,'public-seo-manifest.json'),'utf8'));
assert.deepEqual(manifest.redirects,localSeo.redirects,'Published redirect manifest differs from the verified build');
for(const town of localManifest)if(redirects.has(town.publicPath))throw new Error(`Canonical town URL is still redirected: ${town.name}`);
const expected = new Set(manifest.documents.filter(d=>d.indexable).map(d=>DOMAIN+d.path));
if(expected.size!==2035+editorialNews.length)throw new Error('The canonical indexable inventory differs from the expected articles and existing pages');
for(const a of editorialNews){const route=newsRoute(a);if(!expected.has(DOMAIN+route)||!blog.includes(`href="${route}"`)||!(await text200(DOMAIN+route)).includes(`rel="canonical" href="${DOMAIN+route}"`))throw new Error('Editorial news is not published: '+route);}
for(const town of localManifest)if(!expected.has(DOMAIN+town.publicPath))throw new Error(`A municipality is excluded from the indexable inventory: ${town.name}`);
const index = await text200(DOMAIN+'/sitemap.xml');
const children = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
if(children.length!==12||new Set(children).size!==12)throw new Error('Expected one core sitemap and eleven province sitemaps');
const sitemapUrls=[];
for(const child of children) {
  if(!child.startsWith(DOMAIN+'/sitemaps/')) throw new Error('Unexpected sitemap host');
  const xml=await text200(child);
  sitemapUrls.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]));
}
if (new Set(sitemapUrls).size!==expected.size || sitemapUrls.length!==expected.size || sitemapUrls.some(url=>!expected.has(url))) throw new Error('Live sitemap differs from canonical manifest');
const robots=await text200(DOMAIN+'/robots.txt');
if (!robots.includes('Sitemap: '+DOMAIN+'/sitemap.xml') || /^Disallow:\s*\/$/mi.test(robots)) throw new Error('Live robots.txt is incorrect');

const reported=JSON.parse(fs.readFileSync(new URL('../tests/fixtures/search-console-20261008.json',import.meta.url),'utf8'));
const extra=manifest.documents.filter(d=>d.type==='province').map(d=>DOMAIN+d.path).concat([
  DOMAIN+'/Antenas-Bizkaia/abanto-zierbena.html', DOMAIN+'/Antenas-Burgos/aranda-de-duero.html'
]);
// Formerly grouped pages have no postal profile in the retained-page dataset.
// Sample both ends of each province, plus explicit restoration and origin cases.
// --all-towns is available for a deliberate full HTTP crawl, not routine deploy QA.
const sampleByPath=new Map();
for(const province of new Set(localManifest.map(town=>town.province))){
  const candidates=localManifest.filter(town=>town.province===province&&!localAreaFor(town).postalCodes.length);
  const available=candidates.length?candidates:localManifest.filter(town=>town.province===province);
  for(const town of [available[0],available.at(-1)])sampleByPath.set(town.publicPath,town);
}
for(const code of ['48004','48020','48096']){
  const town=localManifest.find(town=>town.code===code);
  if(town)sampleByPath.set(town.publicPath,town);
}
const townSamples=[...sampleByPath.values()];
const municipalChecks=allTowns?localManifest:townSamples;
const queue=[...new Set([...reported,...extra,...municipalChecks.map(town=>DOMAIN+town.publicPath),...localGuidePaths].map(url=>url.startsWith('/')?DOMAIN+url:url).concat([DOMAIN+'/antenas-guipuzcoa/guetaria',DOMAIN+'/antenas-gipuzkoa/getaria']))];
const checkedTownPaths=new Set();
function verifyTownRecovery(html,town){
  for(const id of ['tiempo','canales-tdt-provincia']){
    const block=html.match(new RegExp(`<section\\b[^>]*id="${id}"[^>]*>[\\s\\S]*?<\\/section>`))?.[0]||'';
    if(!block||/<a\b[^>]*href="https?:/i.test(block))throw new Error('La limpieza de enlaces no está publicada en '+id+': '+town.name);
  }
  if(/class="(?:local-area-sources|local-guide-sources)"/.test(html))throw new Error('Siguen las notas de fuentes geográficas: '+town.name);
  if(!html.includes(`data-tdt-region="${tdtRegionalData.provinceRegions[town.province]}"`)||!html.includes(`data-tdt-reviewed="${TDT_REGIONAL_RELEASE}"`))throw new Error('Falta la referencia contrastada de canales: '+town.name);
  if(!html.includes(`data-weather-code="${town.code}"`)||!html.includes('/assets/local-weather.js'))throw new Error('Falta la previsión de la localidad: '+town.name);
  if(!html.includes(`data-own-guides-code="${town.code}"`)||!html.includes(`data-own-guides-release="${OWN_GUIDES_RELEASE}"`)||html.includes('class="town-news-source"'))throw new Error('No se han publicado las guías propias en '+town.name);
  const guideBlock=html.match(/<section\b[^>]*id="actualidad-television-local"[^>]*>[\s\S]*?<\/section>/)?.[0]||'';
  for(const guide of guidesForLocality(editorialNews,town.publicPath,town.publicPath.split('/')[1].replace('antenas-',''),3))if(!guideBlock.includes(`href="${guide.route}"`))throw new Error('Selección de guías no actualizada: '+town.name);
  if((html.match(/data-municipal-summary="20261127"/g)||[]).length!==10)throw new Error('El catálogo municipal aún repite las guías completas: '+town.name);
  if((html.match(/data-service-guide=/g)||[]).length!==10||!html.includes('data-zallatel-flow="20261023"')||!html.includes('id="preparar-visita-local"')||!html.includes(`data-service-release="${SERVICE_RELEASE}"`))throw new Error(`Municipal service release missing: ${town.name}`);
  if(!html.includes(`data-local-area-release="${LOCAL_AREA_RELEASE}"`))throw new Error(`Local visit preparation missing: ${town.name}`);
  if(!html.includes(`data-tdt-guide-release="${TDT_GUIDE_RELEASE}"`)||!html.includes(`href="${TDT_GUIDE_ROUTE}"`))throw new Error(`Municipal UHD guide link missing: ${town.name}`);
  for(const guide of guides)if(!html.includes(`href="${guideRoute(guide)}"`))throw new Error(`Municipal guide link missing: ${town.name} / ${guide.id}`);
  const summaries=[...html.matchAll(/<aside\b[^>]*data-bilbao-route="([^"]+)"[^>]*>([\s\S]*?)<\/aside>/g)];
  const journey=esc(formatJourney(routeFor(town.code)));
  if(summaries.length!==1||summaries[0][1]!==town.code||!summaries[0][2].includes(journey)||!html.includes(`<p class="journey-total">${journey}</p>`))throw new Error(`Road distance or driving time is not visible in the initial HTML: ${town.name}`);
  if(!html.includes(esc(BILBAO_JOURNEY_NOTE))||!html.includes(`href="${esc(routeFromBilbao(town))}"`))throw new Error(`Wrong journey origin or missing driving-time explanation: ${town.name}`);
  if(/origin=Zalla|desde Zalla a|ruta y kilómetros desde Zalla/.test(html))throw new Error(`Old departure point remains: ${town.name}`);
  const area=localAreaFor(town);
  for(const entry of area.postalCodes)if(!html.includes(esc(entry.code))||!html.includes(esc(entry.scope)))throw new Error(`Documented postal reference disappeared: ${town.name}`);
  if(!area.postalCodes.length&&html.includes('class="local-area-postcodes"'))throw new Error(`Undocumented postal references: ${town.name}`);
  const nav=html.match(/<nav\b[^>]*data-contextual-town-links[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  if(!nav)throw new Error(`Nearby town links are absent: ${town.name}`);
  const links=[...nav.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  if(links.length<5||links.length>6)throw new Error(`Wrong number of nearby town links: ${town.name}`);
  for(const [,href,label] of links){
    const target=municipalByPath.get(decodeHtml(href));
    if(!target||target.province!==town.province||target.code===town.code||!label.includes(esc(formatJourney(routeFor(target.code)))+' desde Bilbao'))throw new Error(`Wrong nearby destination or journey: ${town.name} / ${href}`);
  }
  const source=html.match(/<script\b[^>]*data-enquiry-towns[^>]*>([\s\S]*?)<\/script>/);
  if(/\bdata-local-enquiry\b/.test(html)&&!source)throw new Error(`Enquiry form has no directory: ${town.name}`);
  if(source&&(source[1].trim()||!source[0].includes('data-src="/assets/municipios-consulta.json')))throw new Error(`Town enquiry directory is not shared: ${town.name}`);
  if(/<svg\b[^>]*class="zalla-spain-map"/.test(html)||/class="stars"/.test(html))throw new Error(`Old repeated map or decorative ratings remain: ${town.name}`);
  checkedTownPaths.add(town.publicPath);
}
const results=[];
await Promise.all(Array.from({length:4},async()=>{
  while(queue.length) {
    const source=queue.shift();
    const originalPath=new URL(source).pathname;
    const canonicalPath=publicPath(originalPath);
    const finalExpected=DOMAIN+(redirects.get(originalPath)||redirects.get(canonicalPath)||canonicalPath);
    let current=source, hops=0;
    const seen=new Set();
    for(;;) {
      if(seen.has(current) || hops>5) throw new Error(`Redirect loop/chain: ${source}`);
      seen.add(current);
      const response=await request(current);
      if([301,302,303,307,308].includes(response.status)) {
        if(![301,308].includes(response.status)) throw new Error(`Temporary redirect: ${current}`);
        const location=response.headers.get('location');
        await response.body?.cancel();
        if(!location) throw new Error('Redirect without Location');
        const next=new URL(location,current);
        if(!['antenaszalla.com','www.antenaszalla.com'].includes(next.hostname)) throw new Error('Unexpected redirect domain');
        current=next.href; hops++;
        continue;
      }
      const html=await response.text();
      if(response.status!==200 || current!==finalExpected) throw new Error(`${source}: wrong final response ${response.status} ${current}`);
      if (/noindex/i.test(response.headers.get('x-robots-tag')||'') || metaOf(html,'robots')!=='index,follow') throw new Error(`${current}: not indexable`);
      const canonical=html.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/)?.[1];
      if(canonical!==current) throw new Error(`${current}: canonical mismatch ${canonical}`);
      if(!expected.has(current)) throw new Error(`${current}: not in sitemap`);
      if(localGuidePaths.has(new URL(current).pathname)&&(!html.includes('data-local-town-guide=')||!html.includes(`data-tdt-guide-release="${TDT_GUIDE_RELEASE}"`)))throw new Error(`${current}: missing the specific local content or UHD guide`);
      if(originalPath===GETARIA_CANONICAL_PATH&&hops!==0)throw new Error('Getaria must be a direct 200 response');
      if(source===DOMAIN+originalPath&&municipalByPath.has(originalPath)&&hops!==0)throw new Error(`A restored canonical locality still redirects: ${source}`);
      const town=municipalByPath.get(new URL(current).pathname);
      if(town&&!checkedTownPaths.has(town.publicPath))verifyTownRecovery(html,town);
      results.push({source,final:current,status:200,hops});
      break;
    }
  }
}));
console.log(JSON.stringify({status:'LIVE SEO OK',serviceRelease:SERVICE_RELEASE,serviceGuides:guides.length,tdtGuideRelease:TDT_GUIDE_RELEASE,restoredBasqueLocalities:priorityRows.length,municipalities:coverage.retained,municipalitiesRedirected:coverage.redirected,municipalServiceSamples:checkedTownPaths.size,fullMunicipalHttpCrawl:allTowns,documentedPostalProfiles:expectedPostalCount,reportedUrls:reported.length,totalChecked:results.length,sitemaps:children.length,sitemapUrls:sitemapUrls.length,maxRedirectHops:Math.max(...results.map(r=>r.hops)),results},null,2));
