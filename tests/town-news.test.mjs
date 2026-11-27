import test from 'node:test';
import assert from 'node:assert/strict';
import geography from '../content/municipal-geography.json' with {type:'json'};
import {selectTownNews,insertTownNews,townForNewsPath,townNewsLocalities,TOWN_NEWS_PATTERN,TOWN_NEWS_RELEASE} from '../src/town-news.mjs';
import {createTownNewsHandler,config} from '../netlify/edge-functions/town-news.mjs';

const now=Date.parse('2026-11-27T12:00:00Z');
const zalla='/antenas-bizkaia/zalla';
const items=Array.from({length:18},(_,i)=>({
  type:['TDT','Satélite','Canales'][i%3],
  label:['Cambios de TDT','Nuevos canales por Astra','Estreno de canal'][i%3]+' '+i,
  url:i%3===1?`https://satcesc.com/2026/11/25/noticia-${i}/`:`https://www.mundoplus.tv/tv-digital/noticia-${i}/`,
  date:new Date(now-86400000-(i%6)*3600000).toISOString()
}));
const data={version:1,state:'saved',items};
const select=(collection,route=zalla)=>selectTownNews(collection,route,3,{now});
const shell='<html><head><title>Ficha existente</title><link rel="canonical" href="https://antenaszalla.com/antenas-bizkaia/zalla"></head><body><main><h1>Antenista en Zalla</h1><section id="trabajos"><img src="/trabajo.webp" alt="Trabajo real"><p>Descripción existente</p></section></main><footer>670 042 626</footer></body></html>';
const json=value=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
const request=(route=zalla,method='GET')=>new Request('https://antenaszalla.com'+route,{method});
const responseFor=(html=shell)=>new Response(html,{headers:{
  'content-type':'text/html; charset=utf-8','content-length':String(html.length),
  etag:'"static-etag"','last-modified':'Fri, 27 Nov 2026 10:00:00 GMT'
}});

test('all 2007 INE municipalities are allowed by one edge pattern and exact canonical route',()=>{
  assert.equal(townNewsLocalities.length,2007);
  assert.equal(config.pattern,TOWN_NEWS_PATTERN);
  assert.equal(config.method,'GET');
  assert.equal(config.onError,'bypass');
  const codes=new Set(geography.municipalities.map(item=>item.code));
  assert.equal(codes.size,2007);
  const provinces=new Set();
  for(const town of townNewsLocalities){
    assert.ok(codes.delete(town.code),town.code);
    assert.match(town.route,new RegExp(config.pattern));
    assert.equal(townForNewsPath(town.route)?.code,town.code);
    assert.equal(townForNewsPath(town.route+'/')?.code,town.code);
    provinces.add(town.code.slice(0,2));
  }
  assert.equal(codes.size,0);
  assert.equal(provinces.size,11);
  for(const route of ['/antenas-bizkaia/otra-localidad','/antenas-burgos/zalla','/antenas-bizkaia/',
    '/antenas-bizkaia/index','/antenas-bizkaia/zalla.html','/antenas-bizkaia/zalla//',
    '/antenas-bizkaia/zalla/extra','/antenas-bizkaia/%7Aalla','/antenas-bizkaia/Zalla',
    '/servicios/reparacion-antenas-tdt/','/blog/','/api/noticias-television']){
    assert.equal(townForNewsPath(route),null,route);
    assert.deepEqual(select(data,route),[],route);
  }
});

test('municipal selection is stable, diverse and limited to dated source headlines',()=>{
  const chosen=select(data);
  assert.deepEqual(chosen,select(data));
  assert.deepEqual(chosen,select(data,zalla+'/'));
  assert.equal(chosen.length,3);
  assert.equal(chosen[0].type,'TDT');
  assert.equal(new Set(chosen.map(item=>item.href)).size,3);
  const combinations=new Set();
  for(const town of townNewsLocalities){
    const selected=select(data,town.route);
    assert.equal(selected.length,3);
    for(const entry of selected){
      const source=items.find(item=>item.url===entry.href);
      assert.ok(source);
      assert.equal(entry.title,source.label);
      assert.equal(entry.iso,source.date);
      assert.match(entry.source,/^(Mundoplus|SatCesc)$/);
    }
    combinations.add(selected.map(item=>item.href).join('|'));
  }
  assert.ok(combinations.size>50,'towns should have many stable combinations from the same collection');
  const updated={items:[...items,{type:'TDT',label:'Nueva emisión de TDT',date:new Date(now-1000).toISOString(),url:'https://www.uhdspain.com/nueva-emision/'}]};
  const changed=townNewsLocalities.slice(0,100).filter(town=>JSON.stringify(select(updated,town.route))!==JSON.stringify(select(data,town.route)));
  assert.ok(changed.length>0,'adding a current headline updates relevant selections');
  assert.deepEqual(selectTownNews(data,zalla,0,{now}),[]);
  assert.equal(selectTownNews(data,zalla,20,{now}).length,3);
});

test('untrusted, future, obsolete and irrelevant data is filtered and source names are verified',()=>{
  const valid=items[0];
  const dirty={items:[valid,valid,null,
    {...valid,url:'javascript:alert(1)'},
    {...valid,url:'https://www.mundoplus.tv.evil.invalid/aviso'},
    {...valid,url:'https://evil@www.mundoplus.tv/tv-digital/credenciales/'},
    {...valid,url:'https://www.mundoplus.tv/tv-digital/futuro/',date:'2026-12-01T00:00:00Z'},
    {...valid,url:'https://www.mundoplus.tv/tv-digital/antiguo/',date:'2026-01-01T00:00:00Z'},
    {...valid,url:'https://www.mundoplus.tv/tv-digital/audiencias/',type:'Audiencias'},
    {...valid,url:'https://www.mundoplus.tv/tv-digital/mal-fechado/',date:'no-date'}
  ]};
  assert.equal(select(dirty).length,1);
  const safe=select({items:[{...valid,publisher:'Fuente inventada',label:'Cambio TDT <script>alert(1)</script> & "canal"'}]});
  assert.equal(safe[0].source,'Mundoplus');
  const html=insertTownNews(shell,zalla,safe);
  assert.doesNotMatch(html,/<script>alert|Fuente inventada/);
  assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html,/&amp; &quot;canal&quot;/);
});

test('known regional headlines are relevant to their documented territories',()=>{
  const regional={items:[{...items[0],label:'ETB1 y ETB2 renuevan las emisiones de TDT'}]};
  for(const prefix of ['01','20','31','48'])assert.equal(select(regional,townNewsLocalities.find(t=>t.code.startsWith(prefix)).route).length,1);
  for(const prefix of ['09','24','26','34','39','40','47'])assert.equal(select(regional,townNewsLocalities.find(t=>t.code.startsWith(prefix)).route).length,0);
});

test('current news replaces only its marked section and keeps work, metadata and contact intact',()=>{
  const reserve=insertTownNews(shell,zalla,select({items:[items[0]]}),{mode:'reserve'});
  const updated=insertTownNews(reserve,zalla,select(data));
  assert.match(updated,/data-town-news-mode="current"/);
  assert.equal((updated.match(/id="actualidad-television-local"/g)||[]).length,1);
  assert.equal((updated.match(/\/assets\/town-news.css/g)||[]).length,1);
  assert.doesNotMatch(updated,/Noticias generales de televisión con fecha y fuente original|Fuente:/);
  assert.equal((updated.match(/class="town-news-source">(?:Mundoplus|SatCesc)<\/p>/g)||[]).length,3);
  assert.ok(updated.includes('<section id="trabajos"><img src="/trabajo.webp" alt="Trabajo real"><p>Descripción existente</p></section>'));
  assert.match(updated,/<h1>Antenista en Zalla<\/h1>/);
  assert.match(updated,/<footer>670 042 626<\/footer>/);
  assert.match(updated,/rel="canonical" href="https:\/\/antenaszalla.com\/antenas-bizkaia\/zalla"/);
  assert.equal(insertTownNews(updated,zalla,select(data)),updated);
  assert.equal(insertTownNews(shell,'/antenas-bizkaia/inventado',select(data)),shell);
  const empty=insertTownNews(shell,zalla,[],{mode:'reserve'});
  assert.match(empty,/id="actualidad-television-local"/);
  assert.match(empty,/href="\/blog\/"/);
  assert.doesNotMatch(empty,/<time/);
  assert.equal(insertTownNews(shell.replace('</main>',''),zalla,select(data)),shell.replace('</main>',''));
});

test('municipal cards retain brief syndication attribution and the exact source link',()=>{
  const syndicated={...items[0],publisher:'Mundoplus',via:'Google Noticias',url:'https://news.google.com/rss/articles/CBMi_Municipal123?oc=5'};
  const selected=select({items:[syndicated]});
  assert.equal(selected[0].source,'Mundoplus · vía Google Noticias');
  const html=insertTownNews(shell,zalla,selected);
  assert.ok(html.includes(`<h3><a href="${syndicated.url}">${syndicated.label}</a></h3>`));
  assert.ok(html.includes(`<time datetime="${syndicated.date}">`));
  assert.match(html,/<p class="town-news-source">Mundoplus · vía Google Noticias<\/p>/);
  assert.doesNotMatch(html,/Fuente:|fuente original/);
});

test('the edge reads one shared JSON feed and returns three server-rendered source links',async()=>{
  let reads=0;
  const reserve=insertTownNews(shell,zalla,select({items:[items[0]]}),{mode:'reserve'});
  const original=responseFor(reserve);
  const handler=createTownNewsHandler({now:()=>now,fetchImpl:async(url,options)=>{
    reads++;
    assert.equal(url,'https://antenaszalla.com/api/noticias-television');
    assert.equal(options.headers.accept,'application/json');
    assert.ok(options.signal instanceof AbortSignal);
    return json(data);
  }});
  const response=await handler(request(),{next:async()=>original});
  const html=await response.text();
  assert.equal(reads,1);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-antenas-zalla-town-news-release'),TOWN_NEWS_RELEASE);
  for(const header of ['etag','last-modified','content-length'])assert.equal(response.headers.get(header),null);
  assert.equal((html.match(/<time datetime=/g)||[]).length,3);
  assert.equal((html.match(/id="actualidad-television-local"/g)||[]).length,1);
  assert.match(html,/data-town-news-mode="current"/);
  assert.equal(await original.text(),reserve,'success also leaves the original response readable');
});

test('source failures preserve the complete static response and its dated reserve',async()=>{
  const reserve=insertTownNews(shell,zalla,select({items:[items[0]]}),{mode:'reserve'});
  for(const fetchImpl of [
    async()=>{throw new TypeError('offline');},
    async()=>new Response('unavailable',{status:503}),
    async()=>new Response('<html>sign in</html>',{headers:{'content-type':'text/html'}}),
    async()=>new Response('{',{headers:{'content-type':'application/json'}}),
    async()=>json({version:2,items}),
    async()=>json({version:1,items:[]})
  ]){
    const original=responseFor(reserve);
    const response=await createTownNewsHandler({fetchImpl,now:()=>now})(request(),{next:async()=>original});
    assert.equal(response,original);
    assert.equal(await response.text(),reserve);
    assert.equal(response.headers.get('etag'),'"static-etag"');
  }
});

test('methods, unknown routes and non-HTML responses never request news',async()=>{
  let reads=0;
  const handler=createTownNewsHandler({fetchImpl:async()=>{reads++;throw new Error('Unexpected request');},now:()=>now});
  for(const [req,original] of [
    [request(zalla,'HEAD'),new Response(null)],
    [request(zalla,'POST'),responseFor()],
    [request('/antenas-bizkaia/inventado'),responseFor()],
    [request('/antenas-burgos/zalla'),responseFor()],
    [request(),new Response('Missing',{status:404,headers:{'content-type':'text/html'}})],
    [request(),new Response('{}',{headers:{'content-type':'application/json'}})]
  ])assert.equal(await handler(req,{next:async()=>original}),original);
  assert.equal(reads,0);
});
