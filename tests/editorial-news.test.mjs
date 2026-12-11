import test from 'node:test';
import assert from 'node:assert/strict';
import {editorialNews,validateEditorialNews,selectEditorialNews,newsRoute} from '../scripts/editorial-news.mjs';

test('editorial news uses unique stable URLs and dated sourced content',()=>{
 assert(editorialNews.length>0);
 for(const a of editorialNews){assert.match(newsRoute(a),/^\/blog\/noticias\/[a-z0-9-]+\/$/);assert(a.updated>=a.published);assert(a.sources.length);}
 const a=structuredClone(editorialNews[0]);
 assert.throws(()=>validateEditorialNews([a,a]),/duplicada/);
 assert.throws(()=>validateEditorialNews([{...a,slug:'../untrusted'}]),/no válida/);
 assert.throws(()=>validateEditorialNews([{...a,sources:[{name:'Fuente',url:'javascript:alert(1)'}]}]),/Fuentes/);
 assert.throws(()=>validateEditorialNews([{...a,updated:'2026-02-30'}]),/Metadatos/);
});
test('regional articles are not linked from unrelated municipalities',()=>{
 const a=editorialNews[0];const local={...a,id:'regional',slug:'regional',provinces:['bizkaia']};
 assert.deepEqual(selectEditorialNews([local,a],'bizkaia'),[local,a]);
 assert.deepEqual(selectEditorialNews([local,a],'burgos'),[a]);
 assert.deepEqual(selectEditorialNews([local,a],'bizkaia',1),[local]);
});
