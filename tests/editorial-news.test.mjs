import test from 'node:test';
import assert from 'node:assert/strict';
import {editorialNews,validateEditorialNews,selectEditorialNews,newsRoute,guidesForLocality,guidePool,renderGuideCards,OWN_GUIDES_RELEASE} from '../scripts/editorial-news.mjs';

test('editorial news uses unique stable URLs and dated sourced content',()=>{
 assert(editorialNews.length>0);
 for(const a of editorialNews){assert.match(newsRoute(a),/^\/blog\/(noticias|guias)\/[a-z0-9-]+\/$/);assert(a.updated>=a.published);assert(a.sources.length);}
 const a=structuredClone(editorialNews[0]);
 assert.throws(()=>validateEditorialNews([a,a]),/duplicada/);
 assert.throws(()=>validateEditorialNews([{...a,slug:'../untrusted'}]),/no válida/);
 assert.throws(()=>validateEditorialNews([{...a,sources:[{name:'Fuente',url:'javascript:alert(1)'}]}]),/Fuentes/);
 assert.throws(()=>validateEditorialNews([{...a,updated:'2026-02-30'}]),/Metadatos/);
});
test('regional articles are not linked from unrelated municipalities',()=>{
 const a=editorialNews.find(a=>!a.provinces.length);const local={...a,id:'regional',slug:'regional',provinces:['bizkaia']};
 assert.deepEqual(selectEditorialNews([local,a],'bizkaia'),[local,a]);
 assert.deepEqual(selectEditorialNews([local,a],'burgos'),[a]);
 assert.deepEqual(selectEditorialNews([local,a],'bizkaia',1),[local]);
});

test('local guide selections are stable, varied, relevant and contain only internal links',()=>{
 const local={...editorialNews[0],id:'local',slug:'local',provinces:['bizkaia']};
 const items=[local,...editorialNews];const routes=Array.from({length:70},(_,i)=>'/antenas-bizkaia/pueblo-'+i);
 const variants=new Set(routes.map(route=>guidesForLocality(items,route,'bizkaia').map(a=>a.id).join('|')));
 assert(variants.size>10);const chosen=guidesForLocality(items,routes[0],'bizkaia');assert.deepEqual(chosen,guidesForLocality(items,routes[0],'bizkaia'));
 assert.equal(new Set(chosen.map(a=>a.id)).size,3);assert(!guidesForLocality(items,'/antenas-burgos/pueblo','burgos',99).some(a=>a.id==='local'));
 const html=renderGuideCards(guidePool(items),{full:true});assert(html.includes(OWN_GUIDES_RELEASE));assert(!/href="https?:/.test(html));
});


test('una guía del catálogo no reemplaza las recomendaciones de portada o pueblos',()=>{
 const a=editorialNews.find(x=>x.catalogOnly);assert(a);
 assert(guidePool().some(g=>g.id===a.id));
 assert(renderGuideCards(guidePool(),{full:true}).includes(newsRoute(a)));
 for(const [route,province] of [['/',null],['/antenas-bizkaia/durango','bizkaia'],['/antenas-burgos/lerma','burgos']]){
  assert.deepEqual(guidesForLocality(editorialNews,route,province),guidesForLocality(editorialNews.filter(x=>x.id!==a.id),route,province));
 }
 assert.throws(()=>validateEditorialNews([{...a,catalogOnly:'yes'}]),/Distribución/);
});
