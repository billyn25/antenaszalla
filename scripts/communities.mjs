import {escapeHtml as esc} from './public-seo.mjs';

export const COMMUNITIES_GUIDE = '/servicios/mantenimiento-antenas-comunidades/';

// Brief entry points share one detailed guide; they do not invent local jobs,
// offices, service commitments or a separate community page for every town.
export function communitiesSection(page) {
  const town=page.type==='town';
  const name=esc(page.name || '');
  const heading=town
    ? `Antenas y porteros para comunidades en ${name}`
    : page.type==='province'
      ? `Servicio para comunidades de vecinos en ${name}`
      : 'Un servicio pensado también para comunidades de vecinos';
  const content=town
    ? `<p>¿Varios vecinos se han quedado sin televisión o falla el portero del edificio? Reúne los avisos por vivienda y portal: canales que faltan o funciones que fallan, cuándo empezó y a quién afecta. Un contacto de la comunidad puede coordinar las comprobaciones y el acceso.</p><p>Para renovar a videoportero, indica cuántas viviendas y entradas hay. Comparamos la reparación con una propuesta que detalle equipos, cableado aprovechable y puesta en marcha.</p>`
    : `<p>Instalación y reparación de antenas colectivas, porteros y videoporteros. Unificamos el aviso con el presidente o administrador y diferenciamos la avería común de la que afecta a una sola vivienda.</p><div class="community-service-points"><div><h3>Varios vecinos sin televisión</h3><p>Canales que faltan, viviendas afectadas y horario del fallo permiten preparar la medición de antena, cabecera y distribución.</p><a href="/servicios/reparacion-antenas-tdt/">Averías de antena colectiva</a></div><div><h3>El portero no llama, no se oye o no abre</h3><p>Separar cada función y comprobar desde qué portal falla ayuda a localizar la incidencia antes de elegir recambios.</p><a href="/servicios/porteros-automaticos/">Reparación del portero</a></div><div><h3>Cambiar a videoportero</h3><p>Contamos viviendas y accesos, identificamos el sistema y concretamos placa, monitores, cableado y coordinación de la instalación.</p><a href="/servicios/videoporteros/">Renovación a videoportero</a></div></div>`;
  return `<section class="section community-overview${town?' community-overview-compact':''}" id="comunidades"><div class="wrap"><span class="eyebrow">Presidentes y administradores de fincas</span><h2>${heading}</h2>${content}<div class="community-guide-links"><a class="community-guide-link" href="${COMMUNITIES_GUIDE}">Guía de averías y trabajos en comunidades</a><a class="community-guide-link" href="${COMMUNITIES_GUIDE}#presupuesto">Qué debe incluir el presupuesto</a></div></div></section>`;
}

export const COMMUNITIES_CSS=`
.community-overview{background:#f1f6f8;border-block:1px solid var(--line);scroll-margin-top:110px}
.community-overview h2{max-width:920px}
.community-overview .wrap>p{max-width:900px;line-height:1.7;color:var(--muted)}
.community-service-points{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin:24px 0}
.community-service-points>div{padding-left:18px;border-left:3px solid #4f9bc3;min-width:0}
.community-service-points h3{font-size:19px;line-height:1.35;margin:0 0 8px}
.community-service-points p{font-size:16px;line-height:1.6;margin:0;color:var(--muted)}
.community-service-points a{display:inline-flex;align-items:center;min-height:44px;padding-top:10px;font-weight:700;font-size:15px;line-height:1.5}
.community-guide-links{display:flex;flex-wrap:wrap;gap:8px 26px;margin-top:12px}
.community-guide-link{display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:10px 0;font-weight:750;line-height:1.5;overflow-wrap:anywhere}
.community-overview-compact{padding-block:28px}
.community-overview-compact h2{font-size:clamp(23px,2.5vw,30px)}
@media(max-width:760px){.community-service-points{grid-template-columns:1fr;gap:17px}.community-guide-link{align-items:flex-start}.community-guide-link span{flex:none}}
`;
