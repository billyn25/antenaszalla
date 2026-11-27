import test from 'node:test';
import assert from 'node:assert/strict';
import {createTownNewsFeedHandler,config,TOWN_NEWS_FEED_PATH,TOWN_NEWS_FEED_RELEASE} from '../netlify/functions/town-news-feed.mjs';

const now=Date.parse('2026-11-27T12:00:00Z');
const item=i=>({type:i%3===0?'Satélite':'TDT',label:`Cambio de emisiones ${i}`,
  url:`https://www.mundoplus.tv/tv-digital/cambio-${i}/`,
  date:new Date(now-3600000-i*60000).toISOString(),publisher:'Mundoplus',
  paragraphs:['Este contenido no debe viajar en el endpoint compacto.']});
const reserve={backup:true,items:[{...item(99),date:'2026-11-06T10:00:00.000Z'}]};
const req=method=>new Request('https://antenaszalla.com'+TOWN_NEWS_FEED_PATH,{method:method||'GET'});
const snapshot=(items=[item(1)])=>({version:1,fetchedAt:now-4*3600000,data:{items}});

test('the compact endpoint reads the same durable collection without collecting or writing',async()=>{
  let reads=0;
  const stored=snapshot(Array.from({length:52},(_,i)=>item(i)));
  const handler=createTownNewsFeedHandler({now:()=>now,reserve,store:{
    read:async()=>{reads++;return stored;},
    write:async()=>{throw new Error('A feed must never write or collect news');}
  }});
  const response=await handler(req());
  const data=await response.json();
  assert.equal(reads,1);
  assert.equal(response.status,200);
  assert.equal(data.version,1);
  assert.equal(data.state,'saved');
  assert.equal(data.items.length,45);
  assert.equal(response.headers.get('content-type'),'application/json; charset=utf-8');
  assert.equal(response.headers.get('x-robots-tag'),'noindex');
  assert.equal(response.headers.get('x-antenas-zalla-town-news-feed'),TOWN_NEWS_FEED_RELEASE);
  assert.equal(response.headers.get('netlify-cdn-cache-control'),'public, durable, max-age=300');
  assert.equal(response.headers.get('x-antenas-zalla-news-fetched-at'),new Date(stored.fetchedAt).toISOString());
  for(const entry of data.items){
    assert.deepEqual(Object.keys(entry).sort(),['date','source','title','type','url']);
    const original=stored.data.items.find(candidate=>candidate.url===entry.url);
    assert.equal(entry.title,original.label);
    assert.equal(entry.date,original.date);
    assert.equal(entry.source,original.publisher);
  }
  assert.equal(config.path,TOWN_NEWS_FEED_PATH);
  assert.equal(config.preferStatic,false);
});

test('feed failures or invalid snapshots retain reserve publication dates without claiming a refresh',async()=>{
  const invalids=[null,{},snapshot([]),
    {...snapshot(),version:2},
    {...snapshot(),fetchedAt:now+1},
    {...snapshot(),fetchedAt:0},
    {...snapshot(),fetchedAt:NaN},
    {...snapshot(),data:{...snapshot().data,backup:true}},
    snapshot([{...item(2),date:'2025-01-01T00:00:00Z'}])
  ];
  const readers=invalids.map(value=>async()=>value);
  readers.push(async()=>{throw new Error('Storage offline');});
  for(const read of readers){
    const response=await createTownNewsFeedHandler({now:()=>now,reserve,store:{read}})(req());
    const data=await response.json();
    assert.equal(data.state,'reserve');
    assert.equal(data.items.length,1);
    assert.equal(data.items[0].date,reserve.items[0].date);
    assert.equal(response.headers.get('x-antenas-zalla-news'),'reserva');
    assert.equal(response.headers.get('x-antenas-zalla-news-fetched-at'),null);
    assert.equal(response.headers.get('netlify-cdn-cache-control'),'public, durable, max-age=30');
  }
});

test('the feed preserves verified syndication source and link provenance',async()=>{
  const google={...item(1),url:'https://news.google.com/rss/articles/CBMi_Test123?oc=5',via:'Google Noticias'};
  const response=await createTownNewsFeedHandler({now:()=>now,reserve,store:{read:async()=>snapshot([google])}})(req());
  const [article]=(await response.json()).items;
  assert.equal(article.url,google.url);
  assert.equal(article.source,'Mundoplus');
  assert.equal(article.via,'Google Noticias');
  assert.equal(article.date,google.date);
});

test('the feed uses bodyless HEAD and rejects other methods before reading storage',async()=>{
  let reads=0;
  const handler=createTownNewsFeedHandler({now:()=>now,reserve,store:{read:async()=>{reads++;return snapshot();}}});
  const denied=await handler(req('POST'));
  assert.equal(denied.status,405);
  assert.equal(denied.headers.get('allow'),'GET, HEAD');
  assert.equal(reads,0);
  const head=await handler(req('HEAD'));
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
  assert.equal(reads,1);
});
