import {escapeHtml as esc} from './public-seo.mjs';
import {displayPlaceName} from './seo-metadata.mjs';

// Lookup names only: every result still opens the existing municipality.
const ALIASES = new Map([
 ['20039',['Guetaria']],
 ['48096',['Aranguren','Mimétiz','La Herrera','Sollano','Otxaran']],
 ['48045',['Sodupe']],
 ['48086',['Mercadillo','La Baluga','El Castaño','San Martín del Carral']],
 ['48071',['Pobeña','Cobarón','La Rigada','San Julián de Muskiz','Santelices']],
 ['09410',['Villasana de Mena','Villasana']],
 ['39101',['Villaverde de Trucios']]
]);
export const townAliases = code => [...(ALIASES.get(String(code)) || [])];

export function homeShowcase(html) {
 const hero = /<section\b[^>]*\bclass="hero zalla-fault-hero zallatel-home-hero"[^>]*>[\s\S]*?<\/section>/;
 const previous = html.match(hero)?.[0];
 if (!previous) throw new Error('No se encuentra la portada de Antenas Zalla');
 const heading = previous.match(/<h1>([^<]+)<\/h1>/)?.[1];
 const actions = previous.match(/<div class="actions">[\s\S]*?<\/div>/)?.[0];
 const lead = previous.match(/<p class="lead">[\s\S]*?<\/p>/)?.[0];
 if (!heading || !actions || !lead) throw new Error('Falta el título, descripción o contacto de la portada');
 const contact = actions.replace(/>☎\s*<span>Llamar ([^<]+)<\/span>/, ` aria-label="Llamar al $1"><svg aria-hidden="true" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2c-3-1-6-4-7-7l2-2-2-5Z" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Llamar <span class="zalla-showcase-number">$1</span></span>`);
 const cards = [
  ['01','Televisión','¿Se corta la imagen o faltan canales?','#averias-tdt'],
  ['02','Porteros y videoporteros','¿No llama, no se oye o no abre?','#averias-portero'],
  ['03','Busca tu pueblo','Encuentra tu municipio o barrio','#find-your-town'],
 ];
 for (const [,,,href] of cards) if (!html.includes(`id="${href.slice(1)}"`)) throw new Error('Falta el destino '+href);
 if (!html.includes('id="galeria"')) throw new Error('Falta la galería de trabajos');
 const featured = `<section class="zalla-showcase" aria-labelledby="zalla-showcase-title" data-home-showcase="20261213">
 <div class="wrap zalla-showcase-grid">
  <div class="zalla-showcase-copy">
   <p class="zalla-showcase-kicker"><span aria-hidden="true"></span> URGENCIAS 24 H <span class="zalla-showcase-kicker-line" aria-hidden="true"></span> ZALLA · ENKARTERRI</p>
   <h1 id="zalla-showcase-title">${heading.replace(/ en Zalla$/u,'')}</h1>
   <p class="lead">Si faltan canales, el portero no llama o la puerta no abre, localizamos el fallo antes de cambiar equipos.</p>
   ${contact}
   <p class="zalla-showcase-note">Trato directo con el técnico. Indícanos el pueblo y qué falla.</p>
  </div>
  <a class="zalla-showcase-photo" href="#galeria" aria-label="Ver galería de trabajos de Antenas Zalla">
   <img src="/assets/galeria/trabajo-03.jpg" alt="Antena y mástil sobre una cubierta de teja roja" width="1152" height="2048" fetchpriority="high" decoding="async">
   <span class="zalla-showcase-photo-caption"><span><small>GALERÍA PROPIA</small><strong>Antenas en cubierta</strong></span><span class="zalla-showcase-arrow" aria-hidden="true">→</span></span>
  </a>
 </div>
</section>
<nav class="wrap zalla-showcase-shortcuts" aria-label="Accesos rápidos">${cards.map(([n,label,detail,href])=>`<a href="${esc(href)}"><span class="zalla-shortcut-num" aria-hidden="true">${n}</span><span><strong>${esc(label)}</strong><small>${esc(detail)}</small></span><span class="zalla-shortcut-arr" aria-hidden="true">→</span></a>`).join('')}</nav>`;
 return html.replace(hero,featured)
  .replace(/<nav class="zallatel-page-route wrap" aria-label="Recorre esta página">[\s\S]*?<\/nav>/,'')
  .replace('</head>','<link rel="stylesheet" href="/assets/zalla-home.css?v=20261213"></head>');
}

// Retain the current featured towns and other links. Add eight final municipal
// destinations per province, chosen from the largest remaining municipalities.
// Existing links (even those inside the expandable lists) stay where they are.
export function expandHomeTownLinks(html, towns, limit=8) {
 const section=html.match(/<section\b[^>]*\bid="pueblos-destacados"[^>]*>[\s\S]*?<\/section>/)?.[0];
 if(!section)throw new Error('Falta el directorio de pueblos en portada');
 const used=new Set([...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(([,href])=>href));
 let groups=0;
 const updated=section.replace(/<article class="featured-province">[\s\S]*?<\/article>/g,article=>{
  const province=article.match(/<h3><a href="(\/antenas-[a-z-]+\/)">/)?.[1];
  const visible=article.match(/<div class="featured-towns">[\s\S]*?<\/div>/)?.[0];
  if(!province||!visible)throw new Error('Falta el grupo de pueblos de '+(province||'la provincia'));
  const additions=towns.filter(t=>t.publicPath?.startsWith(province)&&!used.has(t.publicPath)&&Number.isFinite(t.population)&&t.population>=0&&t.name)
   .sort((a,b)=>b.population-a.population||a.name.localeCompare(b.name,'es')||a.publicPath.localeCompare(b.publicPath))
   .slice(0,limit);
  if(additions.length!==limit)throw new Error('Faltan fichas adicionales válidas en '+province);
  for(const town of additions)used.add(town.publicPath);
  groups++;
  const links=additions.map(t=>`<a href="${esc(t.publicPath)}">Antenista en ${esc(displayPlaceName(t.name))}</a>`).join('');
  return article.replace(visible,visible.slice(0,-6)+links+'</div>');
 });
 const provinces=new Set(towns.map(t=>t.publicPath.slice(0,t.publicPath.lastIndexOf('/')+1)));
 if(groups!==provinces.size)throw new Error('No coinciden los grupos de portada con las provincias del catálogo');
 return html.replace(section,updated);
}
