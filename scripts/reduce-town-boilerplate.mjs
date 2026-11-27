import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

// Consolidate repeated explanations; do not invent municipal faults or hide copy.
const release='20261127';
export const EDITORIAL_CSS='\n.editorial-single-work{grid-template-columns:1fr!important;max-width:900px}.editorial-single-work article{border-left:0!important}.mobile-coverage>.wrap>.section-lead{max-width:920px}\n';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function replaceSection(html,id,transform){
 const token=new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>`).exec(html);
 if(!token)return html;
 const tags=/<\/?section\b[^>]*>/g;tags.lastIndex=token.index;let depth=0,end;
 for(let m;(m=tags.exec(html));){depth+=m[0].startsWith('</')?-1:1;if(depth===0){end=tags.lastIndex;break;}}
 assert(end,`Sección sin cerrar: ${id}`);
 return html.slice(0,token.index)+transform(html.slice(token.index,end))+html.slice(end);
}
const faultSummary={
 'averias-tdt':['¿Falla una toma o también les ocurre a los vecinos?','Indica qué canales faltan, si ocurre en varios televisores y cuándo empezó. Esa comparación ayuda a separar recepción, instalación colectiva y cableado interior.'],
 'averias-portero':['¿Falla la llamada, el audio o la apertura?','Describe la función afectada y si ocurre en una vivienda o en todo el edificio. Anota marca y referencia visibles, sin desmontar el terminal.'],
 'averias-videoportero':['¿Se pierde solo la imagen o también el audio?','Indica desde qué entrada ocurre y si otros monitores funcionan. El modelo de la placa y del monitor ayuda a comprobar compatibilidad antes de elegir recambio.']
};
export function reduceTown(html,page){
 if(html.includes(`data-editorial-consolidation="${release}"`))return html;
 const metadata=html.match(/<title>[\s\S]*?<\/title>|<h1[^>]*>[\s\S]*?<\/h1>|<meta name="description"[^>]*>|<link rel="canonical"[^>]*>/g);
 const images=html.match(/<img\b[^>]*>/g)||[];
 // The repair overview is the same for every municipality. Changing it by URL
 // would not add local evidence; the full service guides cover the other work.
 html=replaceSection(html,'porteros-videoporteros',block=>{
  const work=block.match(/<div class="doorphone-work">([\s\S]*?)<\/div>/);
  if(!work)return block;
  const articles=[...work[1].matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]);
  if(articles.length<2)return block;
  const selected=articles[0];
  block=block.replace(work[0],`<div class="doorphone-work editorial-single-work">${selected}</div>`);
  block=block.replace(/<p class="doorphone-note">[\s\S]*?<\/p>/,'');
  return block;
 });
 html=replaceSection(html,'cobertura-movil',()=>{
  const heading='Distinguir conexión a internet y cobertura wifi';
  const text='Indica modelo del router, operador y si falla por cable o solo por wifi. Se comprueba primero el acceso a internet y después la red interior; una antena exterior se valora según compatibilidad del router, ubicación y pérdidas del cable.';
  return `<section class="mobile-coverage section" id="cobertura-movil"><div class="wrap"><span class="eyebrow">Conectividad en ${esc(page.name)}</span><h2>${esc(heading)}</h2><p class="section-lead">${esc(text)}</p><a href="#contacto" data-contact-service="cobertura-movil-servicio">Consultar mi instalación →</a></div></section>`;
 });
 html=replaceSection(html,'experiencia',block=>{
  // A municipality does not imply a preferred brand or an installed model.
  const stars=block.match(/<div class="stars"[^>]*>[\s\S]*?<\/div>/)?.[0]||'';
  return `<section class="trust section soft" id="experiencia"><div class="wrap"><h2>Compatibilidad del equipo existente</h2>${stars}<p>Para elegir recambio necesitamos la tecnología de la instalación, además de marca y modelo. Una fotografía de la referencia visible ayuda a comprobar compatibilidad con la placa, la alimentación y el cableado existentes.</p></div></section>`;
 });
 // The technical block already covers these generic local-intent summaries. Keep the
 // section and its anchors as a compact navigation aid, rather than duplicate paragraphs.
 html=replaceSection(html,'servicio-local',block=>block.replace(/<article([^>]*)>([\s\S]*?)<\/article>/g,(_,attrs,body)=>{
  const heading=body.match(/<h3>[\s\S]*?<\/h3>/)?.[0]||'';
  return `<article${attrs}>${heading}<a href="#contacto">Consultar este trabajo →</a></article>`;
 }).replace(/<p class="section-lead">[\s\S]*?<\/p>/,'').replace(/<div class="local-faq">[\s\S]*?<\/div>/,''));
 // Replace upstream URL-based symptom permutations with one stable enquiry
 // per actual service. Retain the service anchors and full-guide links.
 html=replaceSection(html,'diagnostico-averias',block=>block.replace(/<article([^>]*)>([\s\S]*?)<\/article>/g,(_,attrs,body)=>{
  const id=attrs.match(/\bid="([^"]+)"/)?.[1];
  const summary=faultSummary[id];
  if(!summary)return `<article${attrs}>${body}</article>`;
  let replaced=false;
  body=body.replace(/<details>[\s\S]*?<\/details>/g,()=>{
   if(replaced)return '';
   replaced=true;
   return `<details><summary>${esc(summary[0])}</summary><p>${esc(summary[1])}</p></details>`;
  });
  return `<article${attrs}>${body}</article>`;
 }));
 html=replaceSection(html,'soluciones-satelite',block=>block.replace(/(<article\b[^>]*class="[^"]*\bsatellite-(tdt|starlink)\b[^"]*"[^>]*>)([\s\S]*?)(<\/article>)/g,(_,open,kind,body,close)=>{
  const explanation=kind==='tdt'
   ?'SAT-TDT permite recibir televisión en viviendas sin cobertura terrestre o con señal muy deficiente, tras descartar una avería de instalación o receptor. Necesita parabólica y receptor SAT-TDT compatible.'
   :'Starlink proporciona conexión a internet. Para instalar el kit se comprueban obstáculos, ubicación del soporte y recorrido del cable hasta el interior.';
  // Keep the condition notes, photographs and both service/contact links.
  body=body.replace(/<ul>[\s\S]*?<\/ul>/g,'').replace(/<p>[\s\S]*?<\/p>/g,'');
  body=body.replace(/<\/h3>/,`</h3><p>${explanation}</p>`);
  return open+body+close;
 }));
 html=html.replace(/<aside class="zallatel-intake">[\s\S]*?<\/aside>/,'');
 html=replaceSection(html,'preparar-visita-local',block=>block.replace(/<ul class="local-visit-checklist">[\s\S]*?<\/ul>/,'<p>Antes de aceptar la visita, concreta desplazamiento, diagnóstico, materiales y disponibilidad para tu dirección.</p>'));
 const antennaTitle='Medir antes de elegir antena y amplificación';
 const antennaText='Se compara nivel y calidad de señal, alimentación, cableado y tomas. Un nivel alto no descarta errores ni saturación; la antena, el filtro y la ganancia se eligen según esa medición.';
 html=html.replace(/(<div class="town-antenna-copy">)([\s\S]*?)(<\/div><\/div><\/section>)/,(_,open,body,close)=>{
  const note=body.match(/<p class="town-antenna-note">[\s\S]*?<\/p>/)?.[0]||'';
  return open+`<span class="eyebrow">Revisión de la instalación</span><h2>${esc(antennaTitle)}</h2><p>${esc(antennaText)}</p>`+note+close;
 });
 // This preparation panel duplicates the later, more useful local visit checklist.
 html=html.replace('<section class="section soft"><div class="wrap two-col">','<section class="section soft" id="editorial-old-intake"><div class="wrap two-col">');
 html=replaceSection(html,'editorial-old-intake',()=> '');
 html=html.replace(/<main\b([^>]*)>/,(_,attrs)=>`<main data-editorial-consolidation="${release}"${attrs.replace(/\sdata-editorial-consolidation="[^"]*"/g,'')}>`);
 assert.deepEqual(html.match(/<title>[\s\S]*?<\/title>|<h1[^>]*>[\s\S]*?<\/h1>|<meta name="description"[^>]*>|<link rel="canonical"[^>]*>/g),metadata,`${page.path}: metadatos`);
 assert.deepEqual(html.match(/<img\b[^>]*>/g)||[],images,`${page.path}: fotografías`);
 return html;
}
export function apply(root='dist'){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'local-pages-manifest.json'),'utf8'));
 for(const page of manifest){const file=path.join(root,page.path.slice(1));fs.writeFileSync(file,reduceTown(fs.readFileSync(file,'utf8'),page));}
 fs.appendFileSync(path.join(root,'assets/site.css'),EDITORIAL_CSS);
 console.log(`CONSOLIDACIÓN EDITORIAL OK: ${manifest.length} pueblos; metadatos, fotos, servicios y contacto conservados.`);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)apply();
