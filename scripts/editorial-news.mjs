import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import entries from '../content/editorial-news.json' with {type:'json'};
import {DOMAIN,BRAND,escapeHtml as esc,organizationSchema,setMeta} from './public-seo.mjs';

const dateLabel=new Intl.DateTimeFormat('es-ES',{dateStyle:'long',timeZone:'UTC'});
const provinces=new Set(['alava','bizkaia','burgos','cantabria','guipuzcoa','la-rioja','leon','navarra','palencia','segovia','valladolid']);
const text=(s,max=3000)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max;
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const https=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.origin!==DOMAIN;}catch{return false;}};
export const newsRoute=a=>`/blog/${a.id==='2026-12-11-movistar-astra-motogp-champions'?'noticias':'guias'}/${a.slug}/`;
export function validateEditorialNews(items){
 if(!Array.isArray(items))throw new Error('Noticias: se requiere una lista');
 const ids=new Set(),slugs=new Set();
 for(const a of items){
  if(!a||!text(a.id,150)||!text(a.slug,120)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)||ids.has(a.id)||slugs.has(a.slug))throw new Error('ID o URL duplicada/no válida de noticia');
  ids.add(a.id);slugs.add(a.slug);
  if(!text(a.title,150)||!text(a.summary,300)||!date(a.published)||!date(a.updated)||a.updated<a.published||!['TDT','Satélite','UHD','Cobertura'].includes(a.category)||!Array.isArray(a.provinces)||a.provinces.some(p=>!provinces.has(p))||!text(a.status,200)||!text(a.announcement,400))throw new Error('Metadatos incompletos: '+a.id);
  if(a.catalogOnly!==undefined&&typeof a.catalogOnly!=='boolean')throw new Error('Distribución no válida: '+a.id);
  if(!Array.isArray(a.sources)||a.sources.length<1||a.sources.some(s=>!text(s.name,200)||!https(s.url)))throw new Error('Fuentes no válidas: '+a.id);
  if(!Array.isArray(a.sections)||!a.sections.length||a.sections.some(s=>!text(s.heading,150)||!Array.isArray(s.paragraphs)||!s.paragraphs.length||s.paragraphs.some(p=>!text(p))||(s.table&&(!Array.isArray(s.table.headers)||!s.table.headers.length||s.table.headers.some(x=>!text(x,100))||!Array.isArray(s.table.rows)||!s.table.rows.length||s.table.rows.some(row=>!Array.isArray(row)||row.length!==s.table.headers.length||row.some(x=>!text(x,250)))))))throw new Error('Contenido incompleto: '+a.id);
 }
 return [...items].sort((a,b)=>b.updated.localeCompare(a.updated)||a.id.localeCompare(b.id));
}
export const editorialNews=validateEditorialNews(entries);
export function selectEditorialNews(items,province,limit=3){return items.filter(a=>!province||!a.provinces.length||a.provinces.includes(province)).slice(0,limit);}
const localDate=s=>dateLabel.format(new Date(s+'T00:00:00Z'));
const baseGuides=[
 {id:'la-septima-tdt-uhd',route:'/guias/la-septima-tdt-uhd/',title:'La Séptima y TDT UHD: cómo recuperar los canales',summary:'Cómo hacer una búsqueda de canales y comprobar qué equipos admiten las emisiones UHD.',category:'TDT',provinces:[]},
 {id:'por-que-no-veo-tdt-uhd',route:'/guias/por-que-no-veo-tdt-uhd/',title:'No veo la TDT UHD: cobertura, antena o televisor',summary:'Distingue un problema de cobertura RGE2, compatibilidad del televisor o cabecera colectiva.',category:'UHD',provinces:[]},
 {id:'nuevos-canales-uhd-astra-tv',route:'/guias/nuevos-canales-uhd-astra-tv/',title:'Cómo preparar el receptor para los canales UHD de Astra TV',summary:'Comprueba el equipo, las condiciones de acceso y la recepción antes de cambiar tu parabólica.',category:'Satélite',provinces:[]},
 {id:'canal-24-horas-canal-sur-astra',route:'/guias/canal-24-horas-canal-sur-astra/',title:'Cómo sintonizar Canal 24 Horas y Canal Sur en Astra',summary:'Parámetros documentados y pasos de búsqueda para receptores y cabeceras.',category:'Satélite',provinces:[]}
];
export const OWN_GUIDES_RELEASE='20261211-guias-propias';
export const guidePool=(items=editorialNews)=>[...items.map(a=>({...a,route:newsRoute(a)})),...baseGuides];
function stableHash(value){let hash=2166136261;for(const c of value)hash=Math.imul(hash^c.charCodeAt(0),16777619);return hash>>>0;}
export function guidesForLocality(items,route,province,limit=3){
 const eligible=guidePool(items).filter(a=>!a.catalogOnly&&(!province||!a.provinces.length||a.provinces.includes(province)));
 return eligible.sort((a,b)=>stableHash(route+'|'+a.id)-stableHash(route+'|'+b.id)||a.id.localeCompare(b.id)).slice(0,limit);
}
export function renderGuideCards(items,{full=false,code='',id='guias-propias'}={}){
 const heading=full?'Guías técnicas de Antenas Zalla':'Guías útiles para tu instalación';
 return `<section class="section wrap town-news" id="${id}" data-own-guides-release="${OWN_GUIDES_RELEASE}"${code?` data-own-guides-code="${esc(code)}"`:''}><span class="eyebrow">TDT · Satélite · Comunidades</span><h2>${heading}</h2><ul class="town-news-grid">${items.map(a=>`<li><article><p class="town-news-type">${esc(a.category)}</p><h3><a href="${esc(a.route)}">${esc(a.title)}</a></h3>${full?`<p>${esc(a.summary)}</p>`:''}</article></li>`).join('')}</ul>${full?'':'<p class="town-news-links"><a href="/blog/#guias-propias">Ver todas las guías de antenas</a></p>'}</section>`;
}
function renderArticle(template,a){
 const url=DOMAIN+newsRoute(a),title=a.title+' | Antenas Zalla';
 const sections=a.sections.map(s=>`<section><h2>${esc(s.heading)}</h2>${s.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}${s.table?`<div class="tdt-guide-table"><table><thead><tr>${s.table.headers.map(v=>`<th scope="col">${esc(v)}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map(row=>`<tr>${row.map((v,i)=>i===0?`<th scope="row">${esc(v)}</th>`:`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:''}</section>`).join('');
 const graph={'@context':'https://schema.org','@graph':[organizationSchema(),{'@type':'WebPage','@id':url+'#page',url,name:title,description:a.summary,inLanguage:'es'},{'@type':'Article','@id':url+'#article',headline:a.title,description:a.summary,mainEntityOfPage:url,datePublished:a.published,dateModified:a.updated,inLanguage:'es',author:{'@type':'Organization',name:BRAND,url:DOMAIN},publisher:{'@id':DOMAIN+'/#organizacion'},citation:a.sources.map(s=>s.url)}]};
 const main=`<main id="contenido"><nav class="wrap breadcrumb" aria-label="Ruta de navegación"><a href="/">Inicio</a><span>/</span><a href="/blog/">Blog</a><span>/</span><span aria-current="page">${esc(a.category)}</span></nav><section class="service-hero"><div class="wrap"><span class="eyebrow">Guía propia · ${esc(a.category)} · <time datetime="${a.published}">${localDate(a.published)}</time></span><h1>${esc(a.title)}</h1><p>${esc(a.summary)}</p></div></section><article class="wrap tdt-guide-article"><section><h2>En qué se basa esta guía</h2><p>${esc(a.announcement)}</p><p>${esc(a.status)}</p>${a.updated!==a.published?`<p>Actualizado el <time datetime="${a.updated}">${localDate(a.updated)}</time></p>`:''}</section>${sections}<section><h2>Fuentes consultadas</h2><ul>${a.sources.map(s=>`<li><a href="${esc(s.url)}">${esc(s.name)}</a></li>`).join('')}</ul></section><section id="contacto"><h2>Ayuda con la recepción de televisión</h2><p><a href="/servicios/antenas-parabolicas/">Antenas parabólicas</a> · <a href="/servicios/reparacion-antenas-tdt/">Reparación TDT</a> · <a href="/blog/">Todas las guías del blog</a></p></section></article></main>`;
 let html=template.replace(/<title>[\s\S]*?<\/title>/,()=>`<title>${esc(title)}</title>`).replace(/<link rel="canonical" href="[^"]*">/,()=>`<link rel="canonical" href="${url}">`).replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g,'').replace('</head>',()=>`<script type="application/ld+json">${JSON.stringify(graph).replace(/</g,'\\u003c')}</script></head>`).replace(/<main\b[\s\S]*?<\/main>/,()=>main);
 html=setMeta(html,'description',a.summary);
 return html;
}
function addGuideCSS(html){return html.includes('/assets/town-news.css')?html:html.replace('</head>','<link rel="stylesheet" href="/assets/town-news.css"></head>');}
export function buildEditorialNews(root,items=editorialNews){
 const template=fs.readFileSync(path.join(root,'guias/la-septima-tdt-uhd/index.html'),'utf8');
 for(const a of items){const file=path.join(root,newsRoute(a),'index.html');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,renderArticle(template,a));}
 const file=path.join(root,'blog/index.html');let blog=fs.readFileSync(file,'utf8');
 // The entire guide catalogue is rendered locally; source headlines and satellite feeds are not published.
 blog=blog.replace(/<section\b[^>]*id="guias-editoriales"[^>]*>[\s\S]*?<\/section>/,'')
   .replace(/<!-- BLOG_CONTENT_START -->[\s\S]*?<!-- BLOG_CONTENT_END -->/,()=>renderGuideCards(guidePool(items),{full:true}));
 blog=blog.replace(/<title>[\s\S]*?<\/title>/,()=>'<title>Guías de TDT, satélite y antenas | Antenas Zalla</title>')
   .replace(/<h1>[\s\S]*?<\/h1>/,()=>'<h1>Guías de TDT, satélite y antenas</h1>')
   .replace('Cambios de canales y novedades de recepción.','Soluciones prácticas para sintonizar la televisión, diagnosticar averías y mantener instalaciones colectivas.');
 blog=setMeta(blog,'description','Guías propias de Antenas Zalla para resolver problemas de TDT y satélite, sintonizar canales, comprobar televisores y revisar instalaciones comunitarias.');
 fs.writeFileSync(file,addGuideCSS(blog));
 const home=path.join(root,'index.html');let html=fs.readFileSync(home,'utf8');
 html=html.replace('Noticias y consejos','Guías técnicas').replace('Cambios de canales y consejos para mejorar la recepción.','Soluciones para mejorar la recepción TDT, satélite y antenas colectivas.').replace('Ver noticias y consejos de antenas','Ver todas las guías de antenas');
 fs.writeFileSync(home,html);
}
export function distributeEditorialNews(root,items=editorialNews){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'public-seo-manifest.json'),'utf8'));
 const towns=JSON.parse(fs.readFileSync(path.join(root,'local-pages-manifest.json'),'utf8'));
 const codes=new Map(towns.map(t=>[t.publicPath,t.code]));
 const variations=new Set();let links=0;
 for(const doc of manifest.documents){
  if(!['town','province','service'].includes(doc.type))continue;
  const province=/^\/antenas-([^/]+)/.exec(doc.path)?.[1];
  const chosen=guidesForLocality(items,doc.path,province,3);if(!chosen.length)continue;
  const file=path.join(root,doc.file);let html=fs.readFileSync(file,'utf8');
  const isTown=doc.type==='town';
  const block=renderGuideCards(chosen,{id:isTown?'actualidad-television-local':'guias-propias',code:isTown?codes.get(doc.path):''});
  if(isTown){
    if(!/<section\b[^>]*id="actualidad-television-local"[^>]*>[\s\S]*?<\/section>/.test(html))throw new Error('Falta la sección municipal: '+doc.path);
    html=html.replace(/<section\b[^>]*id="actualidad-television-local"[^>]*>[\s\S]*?<\/section>/,()=>block).replace('>Noticias de televisión</a>','>Guías de antenas</a>');
    variations.add(chosen.map(a=>a.route).join('|'));
  }else html=html.replace('</main>',()=>block+'</main>');
  fs.writeFileSync(file,addGuideCSS(html));links++;
 }
 // Add a varied guide selection on the homepage as well.
 const home=path.join(root,'index.html');let html=fs.readFileSync(home,'utf8');html=html.replace('</main>',()=>renderGuideCards(guidesForLocality(items,'/',null,3))+'</main>');fs.writeFileSync(home,addGuideCSS(html));
 console.log(`GUÍAS PROPIAS: ${guidePool(items).length} guías y ${links} páginas con selección contextual; ${variations.size} combinaciones municipales.`);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const root=path.resolve(process.env.PRODUCTION_ROOT||'dist');if(process.argv.includes('--distribute'))distributeEditorialNews(root);else buildEditorialNews(root);}
