import data from '../content/tdt-regional.json' with {type:'json'};
import {escapeHtml as esc} from './public-seo.mjs';

// Shared advice is deliberately shared. A URL hash is not evidence of a local
// fault, a broadcaster's coverage or the equipment installed in a municipality.
const diagnostic=[
 ['¿Una toma, un televisor o todo el edificio?', 'Compara una segunda toma y pregunta si también afecta a los vecinos. Puedes probar un latiguillo accesible, sin abrir equipos ni subir a la cubierta.', 'Delimitar receptor, distribución interior e instalación colectiva.'],
 ['¿Faltan varios canales a la vez?', 'Anota sus nombres. Pueden compartir un múltiplex, pero su frecuencia depende del emisor; el número del mando no permite identificarla.', 'Contrastar cobertura y medir el grupo de canales afectado.'],
 ['¿Hay mucha señal, pero la imagen se rompe?', 'El porcentaje del televisor no basta para decidir si falta amplificación. Indica cuándo ocurre y si coincide con cambios en la instalación.', 'Comparar nivel, calidad y errores antes de sustituir componentes.']
];

export const TDT_REGIONAL_RELEASE=data.reviewed;
export const tdtRegionalData=data;

export function regionalTdtFor(place={}){
 const province=place.province||(place.type==='province'?place.name:'');
 const region=data.regions[data.provinceRegions[province]];
 return region?{province,...region}:null;
}

export function townReception(town){
 return `<section class="section wrap town-reception" id="recepcion-tdt-local" data-reception-release="zallatel-recepcion-${data.reviewed}"><div class="reception-heading"><span class="eyebrow">Preparar una consulta</span><h2>Qué comprobar si falla la televisión en ${esc(town.name)}</h2></div><div class="reception-grid">${diagnostic.map(([title,text,check],i)=>`<article class="reception-card"><span class="reception-number" aria-hidden="true">0${i+1}</span><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="reception-check"><strong>Qué revisamos</strong><p>${esc(check)}</p></div></article>`).join('')}</div></section>`;
}

// Kept separate from #recepcion-tdt-local so a reviewed municipal enquiry guide
// can replace that block without deleting verified regional broadcaster data.
export function regionalTdtSection(place){
 const region=regionalTdtFor(place);
 if(!region)return '';
 const edition=region.editions?.[region.province];
 const sources=[...data.nationalSources,...region.sources].map(id=>data.sources[id]);
 return `<section class="section wrap regional-tdt" id="canales-tdt-provincia" data-tdt-region="${esc(data.provinceRegions[region.province])}" data-tdt-reviewed="${data.reviewed}" aria-labelledby="canales-tdt-heading"><div class="reception-heading"><span class="eyebrow">Oferta nacional y autonómica</span><h2 id="canales-tdt-heading">Canales TDT en ${esc(region.province)}: qué señal buscas</h2><p class="regional-tdt-date">Revisado el <time datetime="${data.reviewed}">${esc(data.reviewedLabel)}</time>.</p></div><div class="regional-tdt-offer"><h3>Referencia autonómica: ${esc(region.name)}</h3><p><strong>${region.channels.map(esc).join(' · ')}</strong></p><p>${esc(region.note)}</p>${edition?`<p>Edición territorial de referencia: <strong>${esc(edition)}</strong>. Confirma la que corresponde a tu zona de recepción.</p>`:''}</div><div class="regional-tdt-table" role="region" aria-label="Tabla de canales nacionales de TDT" tabindex="0"><table><caption>Televisión nacional por múltiplex desde noviembre de 2026</caption><thead><tr><th scope="col">Múltiplex</th><th scope="col">Canales de televisión</th><th scope="col">Formato y emisión</th></tr></thead><tbody>${data.national.map(row=>`<tr><th scope="row">${esc(row.network)}</th><td>${row.channels.map(esc).join(' · ')}</td><td>${esc(row.format)}</td></tr>`).join('')}</tbody></table></div><p><strong>La Séptima se emite en HD en MPE5.</strong> Para las versiones UHD de RGE2 necesitas recepción DVB-T2 y decodificación HEVC/H.265 compatibles, además de pantalla UHD. Las versiones HD continúan disponibles.</p><p>RGE2 y MPE5 son nombres de múltiplex, no números del mando ni frecuencias UHF. Consulta por código postal el emisor y sus frecuencias; la cobertura prevista es teórica y se contrasta en la instalación.</p><div class="regional-tdt-links"><a href="${data.coverageUrl}" target="_blank" rel="noopener noreferrer">Consultar cobertura y frecuencias oficiales ↗</a><a href="${data.guidePath}">Cómo resintonizar La Séptima y los canales UHD →</a></div><p class="regional-tdt-sources"><small>Fuentes: ${sources.map(source=>`<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label)} ↗</a>`).join(' · ')}.</small></p></section>`;
}

export const RECEPTION_CSS=`
.town-reception{scroll-margin-top:6rem}.reception-heading{max-width:52rem}.reception-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.25rem}.reception-card{padding:1.5rem;border:1px solid #d4e0e8;border-top:3px solid #2b799a;border-radius:0 0 16px 16px;background:#fff;display:flex;flex-direction:column;min-width:0}.reception-number{color:#327c9a;font-weight:800;font-size:.85rem;letter-spacing:.12em}.reception-card h3{font-size:1.2rem;line-height:1.4;margin:.7rem 0;color:#12354b}.reception-card p{line-height:1.65;color:#40596a}.reception-check{margin-top:auto;padding-top:1rem;border-top:1px solid #e2eaf0}.reception-check strong{font-size:.8rem;letter-spacing:.05em;text-transform:uppercase;color:#246783}.reception-check p{margin:.4rem 0 0}.reception-reference{margin-top:1.5rem;padding:1.5rem;background:#edf5f8;border-radius:14px;display:flex;align-items:center;gap:2rem}.reception-reference h3{margin:0 0 .5rem;font-size:1.1rem}.reception-reference p{margin:0;line-height:1.6}.reception-reference a{flex:0 0 15rem;min-height:48px;display:flex;align-items:center;text-underline-offset:4px;color:#155b7b;font-weight:700}.regional-tdt{scroll-margin-top:6rem}.regional-tdt-date,.regional-tdt-sources{color:#40596a;font-size:.9rem}.regional-tdt-offer{padding:1.25rem;background:#edf5f8;border-left:3px solid #2b799a;margin:1.25rem 0}.regional-tdt-offer h3{margin:0 0 .6rem}.regional-tdt-offer p:last-child{margin-bottom:0}.regional-tdt-table{max-width:100%;overflow-x:auto;border:1px solid #d4e0e8;border-radius:8px}.regional-tdt-table:focus-visible{outline:3px solid #246783;outline-offset:3px}.regional-tdt table{border-collapse:collapse;width:100%;min-width:32rem;font-size:.95rem}.regional-tdt caption{text-align:left;padding:1rem;font-weight:700;background:#f2f7f9;color:#12354b}.regional-tdt th,.regional-tdt td{text-align:left;vertical-align:top;padding:.75rem;border-bottom:1px solid #d4e0e8}.regional-tdt thead{background:#edf5f8}.regional-tdt tbody tr:last-child th,.regional-tdt tbody tr:last-child td{border-bottom:0}.regional-tdt p{line-height:1.65}.regional-tdt-links{display:flex;flex-wrap:wrap;gap:.75rem 1.5rem}.regional-tdt-links a{display:flex;align-items:center;min-height:44px;font-weight:700}.regional-tdt a{text-underline-offset:3px}.regional-tdt-sources a{display:inline-block;margin:.2rem 0}
@media(max-width:900px){.reception-grid{grid-template-columns:1fr}.reception-card{padding:1.25rem}.reception-reference{display:block}.reception-reference a{margin-top:1rem}.reception-card h3{font-size:1.15rem}}`;
