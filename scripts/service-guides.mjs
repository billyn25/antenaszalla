import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import guides from '../content/service-guides.json' with {type:'json'};
import services from '../content/services.json' with {type:'json'};
import localProfiles from '../content/local-town-guides.json' with {type:'json'};
import {DOMAIN,PHONE,TEL,BRAND,escapeHtml as esc,publicPath,organizationSchema} from './public-seo.mjs';
import {serviceSeoMetadata,serviceIndexSeoMetadata} from './seo-metadata.mjs';
export {guides};
export const guideRoute = g => `/servicios/${g.slug}/`;
export const SERVICE_RELEASE = createHash('sha256').update(JSON.stringify(guides)).update(JSON.stringify(localProfiles.profiles.map(p=>({code:p.code,preferredServices:p.preferredServices||[]})))).update(fs.readFileSync(new URL(import.meta.url))).update(fs.readFileSync(new URL('./zalla-problem-focus.mjs',import.meta.url))).digest('hex').slice(0,12);
const byId = new Map(guides.map(g=>[g.id,g]));
for(const profile of localProfiles.profiles){
  const preferred=profile.preferredServices||[];
  if(new Set(preferred).size!==preferred.length||preferred.some(id=>!byId.has(id)))throw new Error('Servicios prioritarios inválidos en '+profile.name);
}
const enquiryFields={
  tdt:['Canales que fallan','Una toma, toda la vivienda o varios vecinos'],
  porteros:['Falla llamada, audio o apertura','Marca visible y viviendas afectadas'],
  videoporteros:['Reparación o instalación nueva','Monitores, viviendas y entradas del edificio'],
  parabolicas:['Recepción o satélite que necesito','Instalación nueva o avería'],
  'tdt-satelite':['Recepción TDT actual','Receptor SAT-TDT existente, si lo hay'],
  starlink:['Modelo del kit, si lo tengo','Ubicación prevista y recorrido del cable'],
  amplificacion:['Canales y tomas afectados','Vivienda o comunidad'],
  'cobertura-movil-servicio':['Operador y modelo del router','Internet, wifi interior o llamadas'],
  tomas:['Tomas que fallan o quiero añadir','Vivienda o comunidad'],
  mantenimiento:['Número de viviendas y accesos','Avería o renovación que queremos consultar']
};
export const serviceEnquiryUrl = (g,town) => {
  const location=town?`${town.name}, ${town.province}`:'';
  const lines=[`Hola, quiero consultar ${g.label.toLowerCase()}.`,`Localidad y dirección: ${location}`,...enquiryFields[g.id].map(field=>`${field}: `),'¿Podéis indicarme disponibilidad y condiciones?'];
  return 'https://wa.me/34670042626?text='+encodeURIComponent(lines.join('\n'));
};
const wa=serviceEnquiryUrl;
const municipalSummaries={
  tdt:'Revisión de cortes, pixelaciones y canales ausentes. Medimos la señal y comprobamos antena, alimentación y tomas antes de proponer una reparación.',
  porteros:'Diagnóstico de llamada, conversación y apertura. Identificamos el sistema instalado para reparar la avería o elegir un telefonillo compatible.',
  videoporteros:'Reparación de imagen, audio o apertura y renovación del sistema. Comprobamos compatibilidad de placa, monitores, alimentación y cableado del edificio.',
  parabolicas:'Orientación y revisión de la recepción por satélite. Comprobamos fijación, LNB y cableado cuando la imagen falla o desaparece la señal.',
  'tdt-satelite':'Valoración de SAT-TDT para televisión cuando corresponda según cobertura y condiciones del sistema. Se confirman receptor, elegibilidad y activación antes del montaje.',
  starlink:'Montaje físico del kit de internet: ubicación, soporte y recorrido del cable. Modelo, materiales y acceso se acuerdan antes de la instalación.',
  amplificacion:'Revisión de fuente, central y reparto comunitario. Ajustamos los niveles según las mediciones y comprobamos la señal que llega a las tomas.',
  'cobertura-movil-servicio':'Estudio de recepción exterior para un router con SIM y antena compatible. La cobertura móvil y la distribución wifi interior se valoran por separado.',
  tomas:'Reparación o ampliación de puntos de televisión. Revisamos cable, conectores y reparto para localizar pérdidas y preparar las nuevas tomas.',
  mantenimiento:'Consulta para comunidades sobre antena colectiva, porteros y videoporteros. Se concretan viviendas afectadas, acceso a equipos comunes y alcance de la intervención.'
};

// A town page answers the local enquiry. Detailed diagnostics remain in their
// dedicated guides, rather than repeating the whole catalogue in every town.
export function compactTownServiceCards(html,town){
  const selected=new Set(selectedGuidesForTown(town).map(g=>g.id));
  let count=0;
  const result=html.replace(/<article class="service-card" id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g,(block,id,body)=>{
    const guide=byId.get(id);
    if(!guide)return block;
    count++;
    const number=body.match(/<span class="zallatel-service-number"[^>]*>[\s\S]*?<\/span>/)?.[0]||'';
    const detail=selected.has(id)?`<details class="town-service-detail"><summary>Datos para la consulta</summary><p>${enquiryFields[id].map(esc).join('. ')}.</p></details>`:'';
    return `<article class="service-card" id="${id}" data-service-guide="${id}" data-municipal-summary="20261127">${number}<h4>${esc(guide.label)}</h4><p>${esc(municipalSummaries[id])}</p>${detail}<a class="service-detail-link" href="${guideRoute(guide)}">Ver diagnóstico y opciones →</a></article>`;
  });
  if(count!==guides.length)throw new Error('Catálogo municipal incompleto: '+town.name);
  return result;
}
const actions = (g,town) => `<div class="actions"><a class="btn wa" href="${esc(wa(g,town))}">Dejar mensaje por WhatsApp</a><a class="btn call" href="tel:${TEL}">Llamar al técnico</a></div>`;
const paragraphs = rows => rows.map(([heading,text])=>`<section><h2>${esc(heading)}</h2><p>${esc(text)}</p></section>`).join('');
const schema = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g,'\\u003c')}</script>`;

export function selectedGuidesForTown(town,count=3) {
  const profile=localProfiles.profiles.find(p=>p.code===String(town.code||town.municipioId||'')||(p.name===town.name&&p.province===town.province));
  const preferred=profile?.preferredServices||[];
  // Local priorities come from a reviewed profile. Otherwise keep the main
  // services visible; a hash of a place name is not evidence of local needs.
  const main=['tdt','porteros','videoporteros'];
  const ordered=[...main.map(id=>byId.get(id)),...guides.filter(g=>!main.includes(g.id))];
  return [...preferred.map(id=>byId.get(id)),...ordered.filter(g=>!preferred.includes(g.id))].slice(0,count);
}

export function enhanceServiceCards(html,town) {
  const counts = new Map();
  const selected=town?selectedGuidesForTown(town):guides;
  const selectedIds=new Set(selected.map(g=>g.id));
  html=html.replace(/<article class="service-card" id="([^"]+)"(?:\s[^>]*)?>([\s\S]*?)<\/article>/g,(block,id,body)=>{
    const g=byId.get(id);
    if(!g) return block;
    counts.set(id,(counts.get(id)||0)+1);
    if(town&&!selectedIds.has(id)) return '';
    if(block.includes('data-service-guide=')) return block;
    if(town) {
      body=body.replace(/<h3>[\s\S]*?<\/h3>/,`<h3>${esc(g.label)} en ${esc(town.name)}</h3>`);
      // Three observations that help the technician delimit the job, rather than a location-name rewrite.
      const details=`<details class="town-service-detail"><summary>Qué revisar y cómo preparar el aviso</summary><dl>${g.symptoms.map(([symptom,advice])=>`<dt>${esc(symptom)}</dt><dd>${esc(advice)}</dd>`).join('')}</dl><p><strong>Para consultar:</strong> ${g.intake.map(esc).join(' ')}</p></details>`;
      body=body.replace(/<a href="https:\/\/wa\.me\/[^\"]*">Consultar este servicio →<\/a>/,`${details}<a class="service-enquiry" href="${esc(wa(g,town))}">Consultar en ${esc(town.name)} →</a>`);
    }
    return `<article class="service-card" id="${id}" data-service-guide="${g.id}">${body}<a class="service-detail-link" href="${guideRoute(g)}">Ver diagnóstico y opciones de ${esc(g.label.toLowerCase())} →</a></article>`;
  });
  for(const g of selected) if(counts.get(g.id)!==1) throw new Error(`Se esperaba una ficha de ${g.id}${town?' en '+town.name:''}`);
  if(!html.includes('id="service-catalogue-link"')) html=html.replace('<div class="service-grid">','<p id="service-catalogue-link"><a href="/servicios/">Averías, cobertura y montaje: todos los servicios →</a></p><div class="service-grid">');
  html=html.replace(/href="#([^"]+)" data-guide-target="([^"]+)"/g,(_,id,slug)=>{
    const guide=guides.find(g=>g.slug===slug);
    if(!guide) throw new Error('Guía de avería desconocida: '+slug);
    return `href="${guideRoute(guide)}"`;
  });
  return html;
}

export function enhanceTown(html,town) {
  html=html.replace(/<main id="contenido"(?: data-service-release="[^"]*")?>/,`<main id="contenido" data-service-release="${SERVICE_RELEASE}">`);
  html=enhanceServiceCards(html,town);
  if(!html.includes('id="servicios-en-tu-pueblo"')) {
    const selectedIds=new Set(selectedGuidesForTown(town).map(g=>g.id));
    const menu=`<nav class="town-service-menu wrap" id="servicios-en-tu-pueblo" aria-label="Servicios en ${esc(town.name)}"><strong>¿Qué necesitas en ${esc(town.name)}?</strong><div>${guides.map(g=>selectedIds.has(g.id)?`<a href="#${g.id}">${esc(g.label)}</a>`:`<a href="${guideRoute(g)}">${esc(g.label)}</a>`).join('')}</div></nav>`;
    const marker='</section><div class="strip">';
    if(!html.includes(marker)) throw new Error(`${town.path}: falta posición del selector de servicio`);
    html=html.replace(marker,'</section>'+menu+'<div class="strip">');
  }
  if(!html.includes('id="preparar-visita-local"')) {
    const selected=selectedGuidesForTown(town);
    const highlighted=selected.slice(0,2).map(g=>g.label.toLowerCase()).join(' y ');
    const budget=`<section class="section soft" id="preparar-visita-local"><div class="wrap"><span class="eyebrow">Preparar la consulta</span><h2>Antes de organizar la visita a ${esc(town.name)}</h2><ul class="local-visit-checklist"><li>Indica dirección o núcleo y si es vivienda, comunidad o negocio.</li><li>Describe qué falla y si afecta a una toma, varios equipos o varios vecinos.</li><li>Consulta desplazamiento, diagnóstico, materiales y disponibilidad antes de aceptar.</li></ul><p>En esta página se desarrollan especialmente ${esc(highlighted)}. Para el resto de trabajos puedes usar las guías enlazadas. Contacto: <a href="tel:${TEL}">${PHONE}</a>.</p></div></section>`;
    const marker='<section class="section wrap faq" id="preguntas">';
    if(!html.includes(marker)) throw new Error(`${town.path}: falta sección de preguntas`);
    html=html.replace(marker,budget+marker);
  }
  // The catalogue points to real service information, without fictitious branches, prices or ratings.
  html=html.replace(/(<script[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g,(_,open,raw,close)=>{
    const data=JSON.parse(raw);
    for(const entity of data['@graph']||[data]) if(entity['@type']==='Service') {
      entity.serviceType=guides.map(g=>g.name);
      entity.hasOfferCatalog={'@type':'OfferCatalog',name:`Servicios en ${town.name}, ${town.province}`,itemListElement:guides.map(g=>({'@type':'Offer',itemOffered:{'@type':'Service','@id':DOMAIN+guideRoute(g)+'#servicio',name:g.name,url:DOMAIN+guideRoute(g)}}))};
    }
    return open+JSON.stringify(data).replace(/</g,'\\u003c')+close;
  });
  return html;
}

function related(g) {
  return `<section class="service-related"><h2>Otros servicios relacionados</h2><div>${g.related.map(id=>{const r=byId.get(id);return `<a href="${guideRoute(r)}">${esc(r.label)} →</a>`;}).join('')}<a href="/servicios/">Todos los servicios →</a></div></section>`;
}
function coverage(provinces) {
  return `<section class="service-coverage"><h2>Consulta el servicio en tu pueblo</h2><p>Selecciona la provincia y tu localidad para preparar el aviso. Confirma disponibilidad, desplazamiento y alcance de la intervención antes de concertar la visita.</p><div>${provinces.map(p=>`<a href="${esc(p.path)}">${esc(p.name)} →</a>`).join('')}</div></section>`;
}

export function buildServiceGuides(root='dist') {
  root=path.resolve(root);
  if(guides.length!==services.length || guides.some(g=>!services.some(s=>s.id===g.id))) throw new Error('El catálogo no coincide con los servicios existentes');
  const towns=JSON.parse(fs.readFileSync(path.join(root,'local-pages-manifest.json'),'utf8'));
  const provinces=[...new Map(towns.map(t=>[t.province,{name:t.province,path:t.path.slice(0,t.path.lastIndexOf('/')+1)}])).values()];
  const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const header=home.match(/<header\b[\s\S]*?<\/header>/)?.[0]?.replace(/href="#/g,'href="/#');
  const footer=home.slice(home.indexOf('<footer')).replace(/<script id="zalla-gallery-script">[\s\S]*?<\/script>/,'');
  if(!header||!footer.includes('</html>')) throw new Error('No se pudo reutilizar la identidad de la web');
  const wrap=(route,title,description,content,g)=>{
    const url=DOMAIN+route;
    const graph=[{'@type':'WebSite','@id':DOMAIN+'/#website',name:BRAND,alternateName:'Antenas Zallatel',url:DOMAIN+'/'},organizationSchema(),{'@type':g?'WebPage':'CollectionPage','@id':url+'#page',name:title,description,url,isPartOf:{'@id':DOMAIN+'/#website'},...(g?{mainEntity:{'@id':url+'#servicio'}}:{})},{'@type':'BreadcrumbList',itemListElement:[['Inicio','/'],['Servicios','/servicios/'],...(g?[[g.label,route]]:[])].map(([name,p],i)=>({'@type':'ListItem',position:i+1,name,item:DOMAIN+p}))}];
    if(g) graph.push({'@type':'Service','@id':url+'#servicio',name:g.name,serviceType:g.name,url,description,provider:{'@id':DOMAIN+'/#organizacion'},areaServed:provinces.map(p=>({'@type':'AdministrativeArea',name:p.name}))});
    const pageHeader=g?header.replaceAll('href="/#contacto"','href="#contacto"'):header;
    const pageFooter=g?footer.replaceAll('href="/#contacto"','href="#contacto"'):footer;
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="${url}"><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/service-guides.css?v=${SERVICE_RELEASE}"><script src="/assets/site.js" defer></script>${schema({'@context':'https://schema.org','@graph':graph})}</head><body class="service-page"><a class="skip" href="#contenido">Saltar al contenido</a>${pageHeader}<main id="contenido" data-service-release="${SERVICE_RELEASE}"><nav class="wrap breadcrumb" aria-label="Ruta de navegación"><a href="/">Inicio</a><span>/</span>${g?'<a href="/servicios/">Servicios</a><span>/</span>':'<span aria-current="page">Servicios</span>'}${g?`<span aria-current="page">${esc(g.label)}</span>`:''}</nav>${content}</main>${pageFooter}`;
  };
  const write=(route,html)=>{const file=path.join(root,route.slice(1),'index.html');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,html);};
  for(const g of guides) {
    const {title,description}=serviceSeoMetadata(g);
    const content=`<section class="service-hero"><div class="wrap"><span class="eyebrow">Instalación, diagnóstico y reparación</span><h1>${esc(g.name)}</h1><p>${esc(g.intro)}</p></div></section><div class="wrap service-layout"><article><section><h2>Qué ocurre y qué información ayuda</h2><div class="service-symptoms">${g.symptoms.map(([symptom,advice])=>`<div><h3>${esc(symptom)}</h3><p>${esc(advice)}</p></div>`).join('')}</div></section>${paragraphs(g.checks)}<section class="service-budget" id="presupuesto"><h2>Qué concretar en el presupuesto</h2><p>${esc(g.budget)}</p></section><section class="service-faq"><h2>Preguntas sobre ${esc(g.label.toLowerCase())}</h2>${g.faq.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>${related(g)}${g.sources.length?`<section class="service-sources"><h2>Información técnica para ampliar la consulta</h2><p>Referencias de fabricantes y organismos sobre los equipos o sistemas descritos.</p>${g.sources.map(([label,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`).join('')}</section>`:''}</article><aside><div class="service-intake"><h2>Prepara tu consulta</h2><p>Indica el pueblo y estos datos:</p><ul>${g.intake.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><a class="service-consultation-link" href="#contacto">Ir a la consulta →</a></div></aside></div><div class="wrap">${coverage(provinces)}<section class="service-contact" id="contacto"><h2>Consulta tu instalación</h2><p>Cuéntanos el servicio que necesitas y tu localidad. El alcance y las condiciones se acuerdan para cada instalación.</p><p class="service-whatsapp-note"><strong>Preferimos que dejes un mensaje por WhatsApp.</strong> Incluye el pueblo, el problema y una foto del equipo si la tienes; te responderemos en cuanto podamos atender la consulta.</p>${actions(g)}</section></div>`;
    write(guideRoute(g),wrap(guideRoute(g),title,description,content,g));
  }
  const catalogueMetadata=serviceIndexSeoMetadata();
  write('/servicios/',wrap('/servicios/',catalogueMetadata.title,catalogueMetadata.description,`<section class="service-hero"><div class="wrap"><span class="eyebrow">Servicios de Antenas Zalla</span><h1>${esc(catalogueMetadata.heading)}</h1><p>Elige el servicio para conocer qué se revisa, cómo preparar el aviso y qué conviene acordar antes del trabajo.</p></div></section><div class="wrap service-catalogue">${guides.map(g=>`<article><h2><a href="${guideRoute(g)}">${esc(g.name)}</a></h2><p>${esc(g.intro)}</p><a href="${guideRoute(g)}">Ver diagnóstico, instalación y presupuesto →</a></article>`).join('')}</div><div class="wrap">${coverage(provinces)}</div>`));
  let townCount=0;
  for(const town of towns) {
    const file=path.join(root,town.path.slice(1));
    fs.writeFileSync(file,enhanceTown(fs.readFileSync(file,'utf8'),town));townCount++;
  }
  // The province and home cards also link to the same detailed service, without duplicating service URLs by town.
  for(const route of ['/',...provinces.map(p=>p.path)]) {
    const file=path.join(root,route==='/'?'index.html':route.slice(1)+'index.html');
    fs.writeFileSync(file,enhanceServiceCards(fs.readFileSync(file,'utf8')));
  }
  const files=['index.html',...towns.map(t=>t.path.slice(1)),...provinces.map(p=>p.path.slice(1)+'index.html')];
  for(const rel of files) {
    const file=path.join(root,rel);let html=fs.readFileSync(file,'utf8');
    if(!html.includes('/assets/service-guides.css')) html=html.replace('</head>',`<link rel="stylesheet" href="/assets/service-guides.css?v=${SERVICE_RELEASE}"></head>`);
    fs.writeFileSync(file,html);
  }
  fs.writeFileSync(path.join(root,'assets/service-guides.css'),SERVICE_CSS);
  console.log(`SERVICIOS LOCALES OK: ${townCount} pueblos con 3 diagnósticos prioritarios y acceso a ${guides.length} guías; catálogo estructurado completo y presupuesto local.`);
}

export const SERVICE_CSS=`
.service-detail-link{display:block!important;margin-top:14px;padding:12px 0 0;border-top:1px solid var(--line);font-size:14px;line-height:1.5;overflow-wrap:anywhere}
.town-service-detail{margin-top:15px;border-top:1px solid var(--line);padding-top:12px;font-size:14px}
.town-service-detail summary{font-weight:750;cursor:pointer;min-height:44px;line-height:1.45}
.town-service-detail dl{margin:10px 0}.town-service-detail dt{font-weight:750;margin:12px 0 3px}.town-service-detail dd{margin:0;color:var(--muted);line-height:1.65}.town-service-detail p{font-size:14px!important}
.town-service-menu{padding-block:23px}.town-service-menu strong{display:block;font-size:20px;margin-bottom:12px}.town-service-menu>div{display:flex;flex-wrap:wrap;gap:8px}.town-service-menu a{display:flex;align-items:center;min-height:44px;padding:9px 13px;border:1px solid var(--line);border-radius:7px;color:var(--ink);font-size:13px;font-weight:750;max-width:100%;overflow-wrap:anywhere}
.local-visit-checklist{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:20px 0;padding:0;list-style:none}.local-visit-checklist li{padding:14px;border:1px solid var(--line);border-radius:8px;background:#fff;font-size:14px;line-height:1.6}
.service-hero{padding:40px 0;background:var(--soft);border-bottom:1px solid var(--line)}.service-hero h1{max-width:1000px;font-size:clamp(30px,4vw,50px);line-height:1.12}.service-hero p{max-width:850px;line-height:1.8;color:#4d4e52}.service-hero .actions{margin-top:24px}
.service-layout{display:grid;grid-template-columns:minmax(0,2fr) minmax(240px,1fr);gap:44px;padding-block:36px}.service-layout>article,.service-layout>aside{min-width:0}.service-page h2{font-size:clamp(23px,2.7vw,30px);line-height:1.25;margin:0 0 18px}.service-page h3{font-size:18px;line-height:1.4}.service-layout article>section{margin-bottom:36px;scroll-margin-top:110px}.service-page p{line-height:1.8}.service-symptoms{border:1px solid var(--line);border-radius:10px;overflow:hidden}.service-symptoms>div{padding:18px 22px}.service-symptoms>div+div{border-top:1px solid var(--line)}.service-symptoms h3{margin:0 0 5px}.service-symptoms p{margin:0;color:var(--muted)}
.service-budget,.service-intake{padding:24px;background:var(--soft);border:1px solid var(--line);border-radius:10px}.service-budget p{margin-bottom:0}.service-intake h2{font-size:23px}.service-intake li{margin-bottom:14px;line-height:1.7}.service-intake ul{padding-left:20px}.service-intake .btn{width:100%;font-size:14px}.service-consultation-link{display:inline-flex;align-items:center;min-height:44px;font-size:14px;font-weight:750;text-decoration:underline;text-underline-offset:3px}
.service-faq details{border-top:1px solid var(--line);padding:15px 0}.service-faq summary{cursor:pointer;font-weight:750;min-height:44px}.service-faq details p{color:var(--muted)}
.service-related>div,.service-coverage>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.service-related a,.service-coverage a{display:flex;align-items:center;min-height:48px;padding:12px 15px;border:1px solid var(--line);border-radius:7px;font-weight:700;overflow-wrap:anywhere}.service-sources a{display:block;min-height:44px;padding:8px 0;overflow-wrap:anywhere;font-size:14px}.service-sources p{font-size:14px;color:var(--muted)}
.service-coverage,.service-contact{padding-block:32px;border-top:1px solid var(--line)}.service-coverage p{max-width:850px;color:var(--muted)}.service-contact .actions{margin-top:20px}.service-contact .service-whatsapp-note{padding:18px 20px;border-left:4px solid #16884b;background:#eaf7ef;border-radius:0 8px 8px 0;color:#174a2c}.service-whatsapp-note strong{display:block;margin-bottom:5px}.service-catalogue{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;padding-block:32px}.service-catalogue article{padding:25px;border:1px solid var(--line);border-top:3px solid var(--brand);border-radius:10px;min-width:0}.service-catalogue h2{font-size:24px}.service-catalogue p{color:var(--muted)}.service-catalogue article>a{display:block;padding-block:10px;font-weight:750}
@media(max-width:900px){.service-layout{grid-template-columns:minmax(0,1fr);gap:12px}.service-intake{margin-bottom:20px}.local-visit-checklist{grid-template-columns:1fr;gap:8px}}
@media(max-width:600px){.service-hero{padding:28px 0}.service-layout{padding-block:26px}.service-catalogue,.service-related>div,.service-coverage>div{grid-template-columns:minmax(0,1fr)}.service-catalogue article{padding:20px}.service-layout .service-budget,.service-intake{padding:20px}.service-page .actions .btn{flex:1 1 170px;min-width:0;padding:13px}.town-service-menu strong{font-size:18px}.town-service-menu a{font-size:12px;padding:9px 10px}}
`;
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) buildServiceGuides();
