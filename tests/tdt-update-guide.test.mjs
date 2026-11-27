import test from 'node:test';
import assert from 'node:assert/strict';
import {guide,TDT_GUIDE_ROUTE,renderTdtGuide,addTdtGuideTeaser} from '../scripts/tdt-update-guide.mjs';

test('La Séptima and UHD retain technical content and internal navigation without visible sources or review dates',()=>{
  const html=renderTdtGuide({header:'<header><a href="/">Inicio</a></header>',footer:'<footer></footer>',towns:[{name:'Getaria',path:'/antenas-guipuzcoa/getaria'},{name:'Lekeitio',path:'/antenas-bizkaia/lekeitio'}],provinces:[{name:'Gipuzkoa',path:'/antenas-guipuzcoa/'}]});
  assert.equal((html.match(/<h1\b/g)||[]).length,1);
  assert.ok(html.includes(`rel="canonical" href="https://antenaszalla.com${TDT_GUIDE_ROUTE}"`));
  assert.ok(html.includes('<strong>HD en el múltiple MPE5</strong>'));
  assert.ok(html.includes('DVB-T2 y HEVC'));
  assert.doesNotMatch(html,/<time\b|Revisado el|Información contrastada|Fuentes y fecha/);
  assert.ok(guide.title.length<=65&&guide.description.length<=160);
  assert.ok(html.includes('href="/antenas-guipuzcoa/getaria"'));
  assert.ok(html.includes('href="/antenas-bizkaia/lekeitio"'));
  assert.ok(guide.sources.every(source=>!html.includes(`href="${source.url}"`)));
  const externalLinks=[...html.matchAll(/<a\b[^>]*href="(https?:\/\/[^\"]+)"/g)].map(match=>new URL(match[1]));
  assert.ok(externalLinks.every(url=>url.hostname==='wa.me'),'only the existing WhatsApp contact may leave the site');
  assert.equal((html.match(/href="tel:/g)||[]).length,1);
  assert.ok(html.includes('>Llamar para consultar</a>'));
  assert.doesNotMatch(html,/id="fuentes"/);
  assert.ok(html.includes('href="/servicios/reparacion-antenas-tdt/"'));
  assert.ok(html.includes('href="/servicios/amplificadores-antena/"'));
  assert.ok(html.indexOf('id="contacto"')>html.indexOf('id="consulta-por-localidad"'));
  const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
  assert.equal(ids.size,(html.match(/\bid="/g)||[]).length);
  for(const [,id]of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.has(id),'missing guide anchor '+id);
  const schema=JSON.parse(html.match(/type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.ok(schema['@graph'].some(entity=>entity['@type']==='WebPage'&&entity.dateModified===guide.reviewed));
  assert.deepEqual(schema['@graph'].find(entity=>entity['@type']==='WebPage').citation,guide.sources.map(source=>source.url),'research remains available in metadata');
  assert.ok(!schema['@graph'].some(entity=>entity['@type']==='Service'));
});

test('guide teaser remains short, escapes names and does not duplicate',()=>{
  const source='<html><head></head><body><main><section id="servicios"></section></main></body></html>';
  const html=addTdtGuideTeaser(source,'Getaria & <test>');
  assert.ok(html.includes('Getaria &amp; &lt;test&gt;'));
  assert.ok(html.indexOf('id="guia-septima-uhd"')<html.indexOf('id="servicios"'));
  assert.equal(addTdtGuideTeaser(html,'Getaria'),html);
  const text=html.match(/<p>(.*?)<\/p>/)[1];
  assert.ok(text.split(/\s+/).length<=30);
});

test('guide link stays outside the dynamically replaced blog news',()=>{
  const source='<main><!-- BLOG_CONTENT_START -->old news<!-- BLOG_CONTENT_END --></main>';
  const html=addTdtGuideTeaser(source);
  const refreshed=html.replace(/<!-- BLOG_CONTENT_START -->[\s\S]*?<!-- BLOG_CONTENT_END -->/,'new news');
  assert.ok(refreshed.includes(`href="${TDT_GUIDE_ROUTE}"`));
  assert.equal((html.match(/id="guia-septima-uhd"/g)||[]).length,1);
});
