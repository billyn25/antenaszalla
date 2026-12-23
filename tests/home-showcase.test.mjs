import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {homeShowcase,townAliases,expandHomeTownLinks} from '../scripts/home-showcase.mjs';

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

test('home expands existing groups without new duplicates or modifying the rest of the page',()=>{
 const province='/antenas-bizkaia/';
 const entries=['visible','hidden','other','larger','smaller','unused'].map((name,i)=>({name:name+' & zona',publicPath:province+name,population:[100,99,98,97,96,95][i]}));
 const home='<main><section id="pueblos-destacados"><article class="featured-province"><h3><a href="'+province+'">Bizkaia</a></h3><div class="featured-towns"><a href="'+province+'visible">Principal</a></div><details><a href="'+province+'hidden">Oculto</a></details></article></section><a href="'+province+'other">Otro acceso</a></main>';
 const next=expandHomeTownLinks(home,entries,2);
 const links='<a href="'+province+'larger">Antenista en larger &amp; zona</a><a href="'+province+'smaller">Antenista en smaller &amp; zona</a>';
 assert.equal(next,home.replace('Principal</a></div>','Principal</a>'+links+'</div>'));
 for(const item of entries.slice(0,5))assert.equal(next.split('href="'+item.publicPath+'"').length,2);
 assert.throws(()=>expandHomeTownLinks(home,entries,4),/Faltan fichas/);
});
