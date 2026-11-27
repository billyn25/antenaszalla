import localityRows from '../content/town-news-localities.json' with {type:'json'};
import {normaliseNews} from './news-data.mjs';
import {topicFor} from './news-sources.mjs';

export const TOWN_NEWS_RELEASE='20261127-all-municipalities';
export const TOWN_NEWS_PATTERN='^/antenas-(?:alava|bizkaia|burgos|cantabria|guipuzcoa|la-rioja|leon|navarra|palencia|segovia|valladolid)/[a-z0-9_-]+/?$';
const provinces={
  '01':['alava','Álava'],'48':['bizkaia','Bizkaia'],'09':['burgos','Burgos'],
  '39':['cantabria','Cantabria'],'20':['guipuzcoa','Gipuzkoa'],'26':['la-rioja','La Rioja'],
  '24':['leon','León'],'31':['navarra','Navarra'],'34':['palencia','Palencia'],
  '40':['segovia','Segovia'],'47':['valladolid','Valladolid']
};
const pattern=new RegExp(TOWN_NEWS_PATTERN);
const towns=new Map(),codes=new Set();
for(const [code,name,route] of localityRows){
  const province=provinces[code?.slice(0,2)];
  if(!/^\d{5}$/.test(code)||!name||!province||!pattern.test(route)||route.endsWith('/')||
    !route.startsWith(`/antenas-${province[0]}/`)||codes.has(code)||towns.has(route))throw new Error('Invalid municipality news allowlist: '+code);
  codes.add(code);towns.set(route,Object.freeze({code,name,route,province:province[1]}));
}
if(towns.size!==2007)throw new Error('The news allowlist must cover the 2007 municipalities');
export const townNewsLocalities=Object.freeze([...towns.values()]);
export function townForNewsPath(pathname){
  if(typeof pathname!=='string'||!pattern.test(pathname))return null;
  return towns.get(pathname.replace(/\/$/,''))||null;
}

const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const normalize=value=>String(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const dateFormat=new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Madrid'});
function hash(value){let n=2166136261;for(const ch of value)n=Math.imul(n^ch.charCodeAt(0),16777619);return n>>>0;}
function groupFor(item){
  const type=normalize(item.type||topicFor(item.label)?.type);
  if(type==='satelite')return 'satellite';
  if(type==='tdt'||type==='uhd')return 'terrestrial';
  if(['rtve','canales','tv de pago','movistar plus+'].includes(type))return 'channels';
  return null;
}
function regionMatches(item,town){
  const title=normalize(item.label),province=town.code.slice(0,2);
  const scopes=[
    [/\b(?:etb\d*|eitb|euskadi|pais vasco)\b/,['01','20','31','48']],
    [/\b(?:navarra television|navarra tv|navarratv)\b/,['31']],
    [/\b(?:castilla y leon|cyltv|rtvcyl)\b/,['09','24','34','40','47']],
    [/\b(?:rioja television|tvr)\b/,['26']],
    [/\b(?:cantabria television|cantabria tv)\b/,['39']]
  ];
  const scope=scopes.find(([words])=>words.test(title));
  return !scope||scope[1].includes(province);
}

// Inputs come from the same durable collection used by /blog/. No request,
// random seed, current date label or locality-specific news claim is generated.
export function selectTownNews(data,pathname,count=3,{now=Date.now()}={}){
  const town=townForNewsPath(pathname);
  if(!town)return [];
  const items=Array.isArray(data?.items)?data.items:[];
  const news=normaliseNews({items:items.filter(item=>item&&typeof item==='object').map(item=>({
    ...item,label:item.title??item.label,publisher:item.source??item.publisher
  }))},now);
  const eligible=news.items.filter(item=>groupFor(item)&&regionMatches(item,town));
  const latest=Math.max(...eligible.map(item=>Date.parse(item.date)),0);
  const candidates=eligible.map(item=>({
    ...item,group:groupFor(item),
    score:hash(`${town.route}|${item.url}`)%900+
      Math.max(0,30-(latest-Date.parse(item.date))/86400000)*25
  }));
  const chosen=[],topics=new Set(),publishers=new Set();
  const limit=Math.max(0,Math.min(3,Number.isFinite(count)?Math.floor(count):3));
  while(chosen.length<limit&&candidates.length){
    // Start with reception/TDT when available, then balance topics and sources.
    const firstPool=chosen.length===0?candidates.filter(item=>item.group==='terrestrial'):[];
    const pool=firstPool.length?firstPool:candidates;
    const score=item=>item.score-(topics.has(item.group)?450:0)-(publishers.has(item.publisher)?100:0);
    pool.sort((a,b)=>score(b)-score(a)||b.date.localeCompare(a.date)||a.url.localeCompare(b.url));
    const selected=pool[0];chosen.push(selected);topics.add(selected.group);publishers.add(selected.publisher);
    candidates.splice(candidates.indexOf(selected),1);
  }
  return chosen.map(item=>({
    href:item.url,title:item.label,iso:item.date,date:dateFormat.format(new Date(item.date)),
    source:`Fuente: ${item.publisher}${item.via==='Google Noticias'?' · vía Google Noticias':''}`,
    type:item.type
  }));
}

const start='<!-- TOWN_NEWS_START -->',end='<!-- TOWN_NEWS_END -->';
export function insertTownNews(html,pathname,articles,{mode='current'}={}){
  const town=townForNewsPath(pathname);
  if(!town||!html.includes('</main>'))return html;
  const cards=articles.slice(0,3).map(item=>`<li><article><p class="town-news-type">${escape(item.type)}</p><h3><a href="${escape(item.href)}">${escape(item.title)}</a></h3><p class="town-news-meta"><time datetime="${escape(item.iso)}">${escape(item.date)}</time></p><p class="town-news-source">${escape(item.source)}</p></article></li>`).join('');
  const block=`<section class="section wrap town-news" id="actualidad-television-local" data-town-news-release="${TOWN_NEWS_RELEASE}" data-town-news-code="${town.code}" data-town-news-mode="${mode==='reserve'?'reserve':'current'}">${start}<span class="eyebrow">TDT · Canales · Satélite</span><h2>Actualidad de televisión</h2><p>Noticias generales de televisión con fecha y fuente original.</p>${cards?`<ul class="town-news-grid">${cards}</ul>`:''}<p class="town-news-links"><a href="/blog/">Todas las noticias de televisión</a><a href="/servicios/reparacion-antenas-tdt/">Guía de averías TDT</a></p>${end}</section>`;
  let updated;
  const section=/<section\b[^>]*\bid="actualidad-television-local"[^>]*>[\s\S]*?<\/section>/;
  if(html.includes(start)||html.includes(end)){
    const existing=html.match(section)?.[0];
    if(!existing||!existing.includes(start)||!existing.includes(end)||existing.indexOf(end)<existing.indexOf(start))return html;
    updated=html.replace(section,()=>block);
  }else if(html.includes('id="actualidad-television-local"')){
    updated=html.replace(section,()=>block);
  }else updated=html.replace('</main>',()=>block+'</main>');
  if(!updated.includes('/assets/town-news.css'))updated=updated.replace('</head>',`<link rel="stylesheet" href="/assets/town-news.css?v=${TOWN_NEWS_RELEASE}"></head>`);
  return updated;
}

export const TOWN_NEWS_CSS=`.town-news{scroll-margin-top:100px}.town-news>p{max-width:80ch}.town-news-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;list-style:none;padding:0;margin:24px 0}.town-news-grid li{min-width:0}.town-news-grid article{height:100%;padding:22px;border:1px solid var(--line,#d5e2e9);border-radius:12px;background:#fff;display:flex;flex-direction:column}.town-news-grid h3{font-size:1.1rem;line-height:1.5;margin:8px 0 16px;overflow-wrap:anywhere}.town-news-grid a:focus-visible,.town-news-links a:focus-visible{outline:3px solid #2d789f;outline-offset:4px}.town-news-type{font-size:.875rem;font-weight:750;color:#235a77;margin:0}.town-news-meta,.town-news-source{font-size:.875rem;line-height:1.5;color:#526875;margin:4px 0;overflow-wrap:anywhere}.town-news-meta{margin-top:auto}.town-news-links{display:flex;flex-wrap:wrap;gap:8px 24px}.town-news-links a{display:inline-flex;min-height:44px;align-items:center;font-weight:700}@media(max-width:800px){.town-news-grid{grid-template-columns:1fr}.town-news-grid article{padding:20px}}`;
