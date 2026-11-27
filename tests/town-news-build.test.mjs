import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {writeTownNewsFallbacks} from '../scripts/build-town-news.mjs';
import {townNewsLocalities,TOWN_NEWS_CSS,TOWN_NEWS_RELEASE} from '../src/town-news.mjs';
import {organizeDocument} from '../scripts/content-flow.mjs';
import {insertTownNews,selectTownNews} from '../src/town-news.mjs';

const now=Date.parse('2026-11-27T12:00:00Z');
const news={items:[
  {type:'TDT',label:'Aviso de TDT',url:'https://www.mundoplus.tv/tv-digital/aviso-tdt/',date:'2026-11-20T10:00:00Z'},
  {type:'Satélite',label:'Aviso de Astra',url:'https://satcesc.com/2026/11/20/aviso-astra/',date:'2026-11-20T11:00:00Z'}
]};

test('the build reserves sourced HTML in every municipality before final URL normalisation',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'antenas-town-news-'));
  try{
    const manifest=townNewsLocalities.map(town=>({
      // Pre-normalisation builds can still contain uppercase legacy filenames.
      path:town.route.replace('/antenas-','/Antenas-')+'.html',name:town.name,municipioId:town.code
    }));
    const original='<html><head><title>Ficha</title></head><body><main><h1>Municipio</h1><section id="trabajos">Fotos y texto existentes</section></main></body></html>';
    for(const page of manifest){
      const file=path.join(root,page.path);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,original);
    }
    fs.writeFileSync(path.join(root,'local-pages-manifest.json'),JSON.stringify(manifest));
    assert.equal(writeTownNewsFallbacks(root,news,{now}),2007);
    const report=JSON.parse(fs.readFileSync(path.join(root,'town-news-manifest.json'),'utf8'));
    assert.equal(report.municipalities,2007);
    assert.equal(report.release,TOWN_NEWS_RELEASE);
    assert.equal(report.maxHeadlinesPerTown,3);
    assert.equal(report.sourceDatesPreserved,true);
    assert.equal(fs.readFileSync(path.join(root,'assets/town-news.css'),'utf8'),TOWN_NEWS_CSS);
    for(const page of manifest){
      const html=fs.readFileSync(path.join(root,page.path),'utf8');
      assert.ok(html.includes(`data-town-news-code="${page.municipioId}"`),page.path);
      assert.match(html,/data-town-news-mode="reserve"/);
      assert.match(html,/<section id="trabajos">Fotos y texto existentes<\/section>/);
      assert.equal((html.match(/id="actualidad-television-local"/g)||[]).length,1);
      assert.equal((html.match(/<time datetime=/g)||[]).length,2);
      assert.match(html,/2026-11-20T10:00:00.000Z/);
      assert.match(html,/href="\/assets\/town-news.css/);
    }
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test('an incomplete or mismatched municipal inventory cannot pass the news build gate',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'antenas-town-news-invalid-'));
  try{
    fs.writeFileSync(path.join(root,'local-pages-manifest.json'),'[]');
    assert.throws(()=>writeTownNewsFallbacks(root,news,{now}),/Reserva incompleta/);
    fs.writeFileSync(path.join(root,'local-pages-manifest.json'),JSON.stringify([{path:'/antenas-bizkaia/zalla.html',municipioId:'99999'}]));
    assert.throws(()=>writeTownNewsFallbacks(root,news,{now}),/Municipio no válido/);
    assert.equal(fs.existsSync(path.join(root,'town-news-manifest.json')),false);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test('news markers survive the existing complete-block editorial layout',()=>{
  const route='/antenas-bizkaia/zalla';
  const original='<html><head><title>Zalla</title></head><body><main><section class="hero"><h1>Antenista en Zalla</h1></section><section id="trabajos"><p>Trabajo existente</p></section></main></body></html>';
  const reserve=insertTownNews(original,route,selectTownNews(news,route,3,{now}),{mode:'reserve'});
  const ordered=organizeDocument(reserve,{path:route,type:'town'},{name:'Zalla'});
  assert.match(ordered,/id="actualidad-television-local"/);
  assert.match(ordered,/<!-- TOWN_NEWS_START -->/);
  assert.match(ordered,/<!-- TOWN_NEWS_END -->/);
  assert.match(ordered,/<p>Trabajo existente<\/p>/);
  const refreshed=insertTownNews(ordered,route,selectTownNews(news,route,3,{now}));
  assert.equal((refreshed.match(/id="actualidad-television-local"/g)||[]).length,1);
  assert.match(refreshed,/data-town-news-mode="current"/);
});
