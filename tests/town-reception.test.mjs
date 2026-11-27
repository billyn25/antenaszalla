import test from 'node:test';
import assert from 'node:assert/strict';
import {townReception,regionalTdtFor,regionalTdtSection,tdtRegionalData} from '../scripts/town-reception.mjs';
import {applyLocalTownGuide} from '../scripts/local-town-guides.mjs';

test('national changes distinguish La Séptima HD from the DVB-T2 UHD group',()=>{
 const network=Object.fromEntries(tdtRegionalData.national.map(row=>[row.network,row]));
 assert.deepEqual(network.RGE2.channels,['La 1 UHD','La 2 UHD','Antena 3 UHD','Telecinco UHD']);
 assert.equal(network.RGE2.format,'UHD · DVB-T2');
 assert(network.MPE5.channels.includes('La Séptima'));
 assert(network.MPE5.channels.includes('DKISS'));
 assert.equal(network.MPE5.format,'HD · DVB-T');
 assert(network.MPE2.channels.includes('Atreseries'));
 assert(network.MPE3.channels.includes('Be Mad'));
 assert(network.RGE1.channels.includes('Clan'));
 const html=regionalTdtSection({province:'Bizkaia'});
 assert.match(html,/La Séptima se emite en HD en MPE5/);
 assert.match(html,/DVB-T2 y decodificación HEVC\/H\.265/);
 assert.match(html,/versiones HD continúan/);
 assert.match(html,/frecuencia UHF depende del emisor/);
 assert.doesNotMatch(html,/\b\d{2,3}\s*(?:MHz|UHF)\b/,'no province-wide physical frequencies');
});

test('all eleven provinces receive only their relevant regional offer',()=>{
 const regions={
  'Álava':'Euskadi',Bizkaia:'Euskadi',Gipuzkoa:'Euskadi',Navarra:'Navarra',Cantabria:'Cantabria',
  'La Rioja':'La Rioja',Burgos:'Castilla y León','León':'Castilla y León',Palencia:'Castilla y León',Segovia:'Castilla y León',Valladolid:'Castilla y León'
 };
 assert.deepEqual(Object.keys(tdtRegionalData.provinceRegions).sort(),Object.keys(regions).sort());
 for(const [province,name] of Object.entries(regions)){
  assert.equal(regionalTdtFor({province}).name,name);
  assert.equal(regionalTdtFor({type:'province',name:province}).name,name);
  const html=regionalTdtSection({province});
  assert.doesNotMatch(html,/Telemadrid/);
  if(!['Álava','Bizkaia','Gipuzkoa','Navarra'].includes(province))assert.doesNotMatch(html,/ETB1|ETB2/);
 }
 assert.deepEqual(regionalTdtFor({province:'Bizkaia'}).channels,['ETB1','ETB2','ETB1 ON','ETB2 ON']);
 assert.match(regionalTdtSection({province:'Navarra'}),/ETB1 ON: según la demarcación local/);
 assert.match(regionalTdtSection({province:'Cantabria'}),/Popular TV Cantabria/);
 assert.match(regionalTdtSection({province:'La Rioja'}),/TVR · La 7 Rioja/);
 assert.match(regionalTdtSection({province:'León'}),/La 8 León y La 8 Bierzo, según la zona/);
 assert.equal(regionalTdtSection({province:'Madrid'}),'','unsupported provinces must not inherit another region');
});

test('municipal reception advice does not fabricate a symptom, brand or channel from the URL',()=>{
 const one=townReception({name:'Ejemplo',province:'Bizkaia',publicPath:'/ejemplo-a.html'});
 const two=townReception({name:'Ejemplo',province:'Bizkaia',publicPath:'/ejemplo-b.html'});
 assert.equal(one,two);
 assert.doesNotMatch(one,/Telecinco|Antena 3|laSexta|se corta cuando llueve/);
 assert.match(townReception({name:'<prueba>'}),/&lt;prueba&gt;/);
});

test('a reviewed local guide cannot remove the separate channel offer',()=>{
 const town={name:'Lekeitio',province:'Bizkaia',municipioId:'48057',type:'town'};
 const html=townReception(town)+regionalTdtSection(town);
 const result=applyLocalTownGuide(html,town);
 assert.match(result,/data-local-town-guide=/,'the fixture must exercise a real local override');
 assert.equal((result.match(/id="canales-tdt-provincia"/g)||[]).length,1);
 assert.match(result,/ETB1 ON/);
 assert.match(result,/href="\/guias\/la-septima-tdt-uhd\/"/);
 assert.match(result,/<caption>/);
 assert.match(result,/<th scope="col">/);
 assert.match(result,/aria-label="Tabla de canales nacionales de TDT" tabindex="0"/);
 assert.match(result,/data-tdt-reviewed="2026-11-27"/);
 for(const region of Object.values(tdtRegionalData.regions)){
  for(const sourceId of region.sources){
   const source=tdtRegionalData.sources[sourceId];
   assert(source?.label&&source?.evidence,sourceId);
   assert.equal(new URL(source.url).protocol,'https:');
  }
 }
});

test('regional blocks keep channels and necessary territorial limits without visible source lists or review dates',()=>{
 for(const province of Object.keys(tdtRegionalData.provinceRegions)){
  const html=regionalTdtSection({province});
  assert.doesNotMatch(html,/<a\b[^>]*href="https?:\/\//);
  assert.doesNotMatch(html,/<time\b|Revisado el|Fuentes:|Referencia autonómica|de referencia|cobertura prevista es teórica/);
  assert.equal((html.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0].match(/<tr>/g)||[]).length,7);
  assert.match(html,/href="\/guias\/la-septima-tdt-uhd\/"/);
  assert.match(html,/DVB-T2 y decodificación HEVC\/H\.265/);
 }
 assert.match(regionalTdtSection({province:'Navarra'}),/según la demarcación local/);
 assert.match(regionalTdtSection({province:'León'}),/La 8 León y La 8 Bierzo, según la zona/);
 assert(tdtRegionalData.sources.ministerio.url,'source data remains in the repository');
});
