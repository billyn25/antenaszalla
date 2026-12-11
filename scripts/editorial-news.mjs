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
export const newsRoute=a=>`/blog/noticias/${a.slug}/`;
export function validateEditorialNews(items){
 if(!Array.isArray(items))throw new Error('Noticias: se requiere una lista');
 const ids=new Set(),slugs=new Set();
 for(const a of items){
  if(!a||!text(a.id,150)||!text(a.slug,120)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)||ids.has(a.id)||slugs.has(a.slug))throw new Error('ID o URL duplicada/no válida de noticia');
  ids.add(a.id);slugs.add(a.slug);
  if(!text(a.title,150)||!text(a.summary,300)||!date(a.published)||!date(a.updated)||a.updated<a.published||!['TDT','Satélite','UHD','Cobertura'].includes(a.category)||!Array.isArray(a.provinces)||a.provinces.some(p=>!provinces.has(p))||!text(a.status,200)||!text(a.announcement,400))throw new Error('Metadatos incompletos: '+a.id);
  if(!Array.isArray(a.sources)||a.sources.length<1||a.sources.some(s=>!text(s.name,200)||!https(s.url)))throw new Error('Fuentes no válidas: '+a.id);
  if(!Array.isArray(a.sections)||!a.sections.length||a.sections.some(s=>!text(s.heading,150)||!Array.isArray(s.paragraphs)||!s.paragraphs.length||s.paragraphs.some(p=>!text(p))||(s.table&&(!Array.isArray(s.table.headers)||!s.table.headers.length||s.table.headers.some(x=>!text(x,100))||!Array.isArray(s.table.rows)||!s.table.rows.length||s.table.rows.some(row=>!Array.isArray(row)||row.length!==s.table.headers.length||row.some(x=>!text(x,250)))))))throw new Error('Contenido incompleto: '+a.id);
 }
 return [...items].sort((a,b)=>b.updated.localeCompare(a.updated)||a.id.localeCompare(b.id));
}
export const editorialNews=validateEditorialNews(entries);
export function selectEditorialNews(items,province,limit=3){return items.filter(a=>!province||!a.provinces.length||a.provinces.includes(province)).slice(0,limit);}
const localDate=s=>dateLabel.format(new Date(s+'T00:00:00Z'));
const block=(items,full=false)=>items.length?`<section class="section wrap" id="noticias-verificadas"><span class="eyebrow">Actualidad de Antenas Zalla</span><h2>Noticias de TDT y satélite</h2><ul class="town-news-grid">${items.map(a=>`<li><article><p class="town-news-type">${esc(a.category)} · <time datetime="${a.updated}">${localDate(a.updated)}</time></p><h3><a href="${newsRoute(a)}">${esc(a.title)}</a></h3>${full?`<p>${esc(a.summary)}</p>`:''}</article></li>`).join('')}</ul>${full?'':'<p><a href="/blog/#noticias-verificadas">Ver todas las noticias y guías de recepción</a></p>'}</section>`:'';
function renderArticle(template,a){
 const url=DOMAIN+newsRoute(a),title=a.title+' | Antenas Zalla';
 const sections=a.sections.map(s=>`<section><h2>${esc(s.heading)}</h2>${s.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}${s.table?`<div class="tdt-guide-table"><table><thead><tr>${s.table.headers.map(v=>`<th scope="col">${esc(v)}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map(row=>`<tr>${row.map((v,i)=>i===0?`<th scope="row">${esc(v)}</th>`:`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:''}</section>`).join('');
 const graph={'@context':'https://schema.org','@graph':[organizationSchema(),{'@type':'WebPage','@id':url+'#page',url,name:title,description:a.summary,inLanguage:'es'},{'@type':'NewsArticle','@id':url+'#article',headline:a.title,description:a.summary,mainEntityOfPage:url,datePublished:a.published,dateModified:a.updated,inLanguage:'es',author:{'@type':'Organization',name:BRAND,url:DOMAIN},publisher:{'@id':DOMAIN+'/#organizacion'},citation:a.sources.map(s=>s.url)}]};
 const main=`<main id="contenido"><nav class="wrap breadcrumb" aria-label="Ruta de navegación"><a href="/">Inicio</a><span>/</span><a href="/blog/">Blog</a><span>/</span><span aria-current="page">${esc(a.category)}</span></nav><section class="service-hero"><div class="wrap"><span class="eyebrow">${esc(a.category)} · <time datetime="${a.published}">${localDate(a.published)}</time></span><h1>${esc(a.title)}</h1><p>${esc(a.summary)}</p></div></section><article class="wrap tdt-guide-article"><section><h2>Fecha y estado del cambio</h2><p>${esc(a.announcement)}</p><p>${esc(a.status)}</p>${a.updated!==a.published?`<p>Actualizado el <time datetime="${a.updated}">${localDate(a.updated)}</time></p>`:''}</section>${sections}<section><h2>Fuentes consultadas</h2><ul>${a.sources.map(s=>`<li><a href="${esc(s.url)}">${esc(s.name)}</a></li>`).join('')}</ul></section><section id="contacto"><h2>Ayuda con la recepción de televisión</h2><p><a href="/servicios/antenas-parabolicas/">Antenas parabólicas</a> · <a href="/servicios/reparacion-antenas-tdt/">Reparación TDT</a> · <a href="/blog/">Más noticias y guías</a></p></section></article></main>`;
 let html=template.replace(/<title>[\s\S]*?<\/title>/,()=>`<title>${esc(title)}</title>`).replace(/<link rel="canonical" href="[^"]*">/,()=>`<link rel="canonical" href="${url}">`).replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g,'').replace('</head>',()=>`<script type="application/ld+json">${JSON.stringify(graph).replace(/</g,'\\u003c')}</script></head>`).replace(/<main\b[\s\S]*?<\/main>/,()=>main);
 html=setMeta(html,'description',a.summary);
 return html;
}
function addBlock(html,items,full){
 const markup=block(items,full);if(!markup)return html;
 if(!html.includes('/assets/town-news.css'))html=html.replace('</head>','<link rel="stylesheet" href="/assets/town-news.css"></head>');
 return html.includes('<!-- BLOG_CONTENT_START -->')?html.replace('<!-- BLOG_CONTENT_START -->',()=>markup+'<!-- BLOG_CONTENT_START -->'):html.replace('</main>',()=>markup+'</main>');
}
export function buildEditorialNews(root,items=editorialNews){
 const template=fs.readFileSync(path.join(root,'guias/la-septima-tdt-uhd/index.html'),'utf8');
 for(const a of items){const file=path.join(root,newsRoute(a),'index.html');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,renderArticle(template,a));}
 for(const file of ['index.html','blog/index.html']){const loc=path.join(root,file);fs.writeFileSync(loc,addBlock(fs.readFileSync(loc,'utf8'),file==='blog/index.html'?items:items.slice(0,3),file==='blog/index.html'));}
}
export function distributeEditorialNews(root,items=editorialNews){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'public-seo-manifest.json'),'utf8'));
 let links=0;
 for(const doc of manifest.documents){
  if(!['town','province','service'].includes(doc.type))continue;
  const province=/^\/antenas-([^/]+)/.exec(doc.path)?.[1];
  const articles=selectEditorialNews(items,province,2);
  if(!articles.length)continue;
  const file=path.join(root,doc.file);fs.writeFileSync(file,addBlock(fs.readFileSync(file,'utf8'),articles,false));links++;
 }
 console.log(`NOTICIAS VERIFICADAS: ${items.length} artículos y ${links} páginas con enlaces contextuales.`);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const root=path.resolve(process.env.PRODUCTION_ROOT||'dist');if(process.argv.includes('--distribute'))distributeEditorialNews(root);else buildEditorialNews(root);}
