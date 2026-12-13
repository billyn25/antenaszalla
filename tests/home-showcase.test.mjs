import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {homeShowcase,townAliases} from '../scripts/home-showcase.mjs';

test('verified neighbourhood names resolve to the original municipal codes only',()=>{
 const rows=fs.readFileSync(new URL('../docs/cobertura-municipal.csv',import.meta.url),'utf8').split('\n');
 for(const [code,name,alias] of [
  ['48096','Zalla','Aranguren'],['48045','Güeñes','Sodupe'],['48086','Sopuerta','Mercadillo'],
  ['48071','Muskiz','Pobeña'],['09410','Valle de Mena','Villasana de Mena'],
  ['39101','Valle de Villaverde','Villaverde de Trucios'],['20039','Getaria','Guetaria']
 ]){
  assert.ok(rows.some(row=>row.startsWith(`${code},${name},`)));
  assert.ok(townAliases(code).includes(alias));
 }
 assert.ok(!townAliases('31023').includes('Aranguren'));
});

test('home feature preserves the title and contact with existing anchors',()=>{
 const h='<html><head><link rel="canonical" href="https://antenaszalla.com/"></head><main><section class="hero zalla-fault-hero zallatel-home-hero"><h1>Título vivo</h1><p class="lead">Descripción útil.</p><div class="actions"><a href="tel:+34670042626">Llamar</a><a href="https://wa.me/34670042626">WhatsApp</a></div></section><article id="averias-tdt"></article><article id="averias-portero"></article><input id="find-your-town"><section id="galeria"></section></main></html>';
 const out=homeShowcase(h);
 assert.equal((out.match(/<h1\b/g)||[]).length,1);
 for(const content of ['Título vivo','localizamos el fallo','tel:+34670042626','https://wa.me/34670042626','rel="canonical"','href="#averias-tdt"','href="#averias-portero"','href="#find-your-town"','href="#galeria"','/assets/zalla-home.css']) assert.ok(out.includes(content),content);
 assert.throws(()=>homeShowcase(h.replace('id="galeria"','id="otra"')));
});
