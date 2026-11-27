import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {selectCoverage,distanceKm,BASQUE_COVERAGE_PRIORITIES,BURGOS_COVERAGE_PRIORITIES,GETARIA_ALIASES,GETARIA_CANONICAL_PATH} from '../scripts/municipal-coverage.mjs';
test('every municipality keeps its own page, including small towns beside a large city',()=>{
 const towns=Array.from({length:12},(_,i)=>({code:String(i).padStart(5,'0'),name:'Pueblo '+i,province:'A',population:i===0?100000:10,lat:43,lon:-3+i*.001}));
 towns.push({code:'99999',name:'Otra provincia',province:'B',population:5,lat:43,lon:-3.001});
 const before=JSON.stringify(towns),{retained,assignments}=selectCoverage(towns);
 assert.equal(retained.length,towns.length);
 for(const {town,hub,distanceKm:distance} of assignments){assert.equal(hub,town);assert.equal(distance,0);}
 assert.equal(JSON.stringify(towns),before,'Selection must not mutate the inventory');
});
test('incomplete or duplicate geography fails instead of producing a misleading destination',()=>{
 assert.throws(()=>selectCoverage([{code:'00001',name:'Sin datos',province:'A',population:100}]),/Geografía incompleta/);
 const town={code:'00001',name:'Pueblo',province:'A',population:10,lat:43,lon:-3};
 assert.throws(()=>selectCoverage([town,{...town}]),/Municipio duplicado/);
});
test('the full original inventory restores all 2007 towns across eleven provinces',()=>{
 const geography=JSON.parse(fs.readFileSync(new URL('../content/municipal-geography.json',import.meta.url),'utf8'));
 const towns=geography.municipalities.map(t=>({...t,province:t.code.slice(0,2)}));
 const {retained,assignments}=selectCoverage(towns);
 assert.equal(retained.length,2007);
 assert.deepEqual(new Set(retained.map(t=>t.code)),new Set(towns.map(t=>t.code)));
 for(const [province,count] of [['48',113],['20',88],['01',51],['09',371],['39',102],['31',272],['26',174],['24',211],['34',191],['47',225],['40',209]])assert.equal(retained.filter(t=>t.province===province).length,count);
 for(const row of assignments)assert.equal(row.town.code,row.hub.code);
 for(const priority of [...BASQUE_COVERAGE_PRIORITIES,...BURGOS_COVERAGE_PRIORITIES])assert(retained.some(t=>t.code===priority.code),priority.name);
 for(const name of ['Amoroto','Adiós','Aldea Real','Berberana'])assert(retained.some(t=>t.name===name),`Small town lost: ${name}`);
});
test('Getaria aliases preserve one canonical destination for both spellings',()=>{
 assert.equal(new Set(GETARIA_ALIASES).size,GETARIA_ALIASES.length);
 assert.equal(GETARIA_ALIASES.length,23);
 assert(!GETARIA_ALIASES.includes(GETARIA_CANONICAL_PATH));
 for(const route of ['/antenas-guipuzcoa/guetaria','/Antenas-Guipuzcoa/getaria.html','/antenas-gipuzkoa/getaria'])assert(GETARIA_ALIASES.includes(route));
});
test('Getaria cannot match its own forced redirect after Netlify trailing-slash normalization',()=>{
 // Netlify ignores a trailing slash during rule matching, but preserves case.
 const routeKey=route=>route.replace(/\/+$/,'')||'/';
 const rules=new Map(GETARIA_ALIASES.map(alias=>[routeKey(alias),GETARIA_CANONICAL_PATH]));
 for(const canonical of [GETARIA_CANONICAL_PATH,GETARIA_CANONICAL_PATH+'/']){
  assert(!rules.has(routeKey(canonical)),`Canonical URL would loop: ${canonical}`);
 }
 for(const alias of GETARIA_ALIASES){
  assert(!alias.endsWith('/'),'A trailing-slash variant duplicates a Netlify rule');
  assert.notEqual(routeKey(alias),routeKey(GETARIA_CANONICAL_PATH));
  assert.equal(rules.get(routeKey(alias+'/')),GETARIA_CANONICAL_PATH,'Native slash matching must preserve aliases');
 }
 assert(rules.has('/Antenas-Guipuzcoa/getaria'),'Case-sensitive historical path must remain supported');
});
