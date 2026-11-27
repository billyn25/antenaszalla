import test from 'node:test';
import assert from 'node:assert/strict';
import {reduceTown,replaceSection} from '../scripts/reduce-town-boilerplate.mjs';
import {problemSections} from '../scripts/zalla-problem-focus.mjs';

test('consolidation preserves SEO, photographs, service anchors and the enquiry form',()=>{
 const html='<head><title>Antenista en Lerma</title><meta name="description" content="Descripción propia"><link rel="canonical" href="https://example.test/lerma"></head><main id="contenido"><h1>Antenista en Lerma</h1><section id="servicios"><article id="tdt"><img src="antena.jpg" alt="Antena"><h3>TDT</h3></article><article id="porteros">Porteros</article></section><section class="doorphones section" id="porteros-videoporteros"><div class="doorphone-work"><article><h3>Audio</h3><p>Revisión de audio</p></article><article><h3>Imagen</h3><p>Revisión de imagen</p></article><article><h3>Apertura</h3><p>Revisión de apertura</p></article></div><p class="doorphone-note">Otra preparación del aviso</p></section><section id="cobertura-movil"><p>Explicación repetida</p></section><section id="experiencia"><div class="stars" aria-label="Decoración">★★★★★</div><span>Fermax</span><span>Televés</span></section><section id="contacto"><form data-whatsapp-form><input name="town" value="Lerma"></form></section></main>';
 const page={name:'Lerma',path:'/Antenas-Burgos/lerma.html',municipioId:'09194'};
 const result=reduceTown(html,page);
 for(const token of ['<title>Antenista en Lerma</title>','Descripción propia','https://example.test/lerma','<h1>Antenista en Lerma</h1>','<img src="antena.jpg" alt="Antena">','id="tdt"','id="porteros"','<form data-whatsapp-form>','value="Lerma"','★★★★★'])assert(result.includes(token),token);
 assert.equal((result.match(/Revisión de (audio|imagen|apertura)/g)||[]).length,1);
 assert.equal(reduceTown(result,page),result,'a second pass must be harmless');
});
test('nested sections are replaced without removing following contact content',()=>{
 const html='<main><section id="target"><section>inside</section>tail</section><section id="contacto">form</section></main>';
 assert.equal(replaceSection(html,'target',()=>'<section id="target">brief</section>'),'<main><section id="target">brief</section><section id="contacto">form</section></main>');
});

test('consolidation removes upstream symptom permutations without losing service links',()=>{
 const first={name:'Ejemplo',type:'town',path:'/a.html',municipioId:'00001'};
 const second={...first,path:'/b.html',municipioId:'00002'};
 const originalOne='<main id="contenido">'+problemSections(first)+'</main>';
 const originalTwo='<main id="contenido">'+problemSections(second)+'</main>';
 assert.notEqual(originalOne,originalTwo,'exercise the legacy URL-dependent input');
 const one=reduceTown(originalOne,first);
 const two=reduceTown(originalTwo,second);
 assert.equal(one,two,'the same enquiry must not change with the page URL');
 assert.equal((one.match(/<details>/g)||[]).length,3);
 for(const target of ['reparacion-antenas-tdt','porteros-automaticos','videoporteros'])assert(one.includes(`data-guide-target="${target}"`));
});

test('SAT-TDT and Starlink keep useful explanations, conditions, photos and links',()=>{
 const page={name:'Ejemplo',type:'town',path:'/ejemplo.html'};
 const original='<main id="contenido">'+problemSections(page)+'</main>';
 const result=reduceTown(original,page);
 assert.match(result,/SAT-TDT permite recibir televisión/);
 assert.match(result,/tras descartar una avería de instalación o receptor/);
 assert.match(result,/parabólica y receptor SAT-TDT compatible/);
 assert.match(result,/Starlink proporciona conexión a internet/);
 assert.match(result,/El montaje no incluye automáticamente el suministro ni la cuota de Starlink/);
 assert.match(result,/distribuidores autorizados/);
 for(const marker of ['satellite-photo-tdt','satellite-photo-starlink','data-guide-target="tdt-por-satelite-hd"','data-guide-target="montaje-antenas-starlink"'])assert(result.includes(marker));
 assert.equal((result.match(/href="https:\/\/wa\.me\//g)||[]).length,(original.match(/href="https:\/\/wa\.me\//g)||[]).length);
 assert.equal(reduceTown(result,page),result);
});

test('an old consolidation marker can be upgraded without duplicating attributes',()=>{
 const page={name:'Ejemplo',type:'town',path:'/ejemplo.html'};
 const old='<main data-editorial-consolidation="20261022" id="contenido">'+problemSections(page)+'</main>';
 const result=reduceTown(old,page);
 assert.equal((result.match(/data-editorial-consolidation=/g)||[]).length,1);
 assert.match(result,/data-editorial-consolidation="20261127"/);
 assert.equal(reduceTown(result,page),result);
});
