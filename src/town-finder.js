(() => {
 const panel=document.querySelector('[data-town-finder]');
 if(!panel)return;
 const input=panel.querySelector('input');
 const results=panel.querySelector('[data-town-results]');
 const status=panel.querySelector('[role="status"]');
 const normalize=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/[^a-z0-9]+/g,' ').trim();
 let towns=null,loading=null;
 const load=()=>{
  if(!loading){
   globalThis.zallaTownDirectoryPromise ||= fetch('/assets/municipios-consulta.json?v=20261127',{credentials:'omit'}).then(response=>{
    if(!response.ok)throw new Error('No se ha podido cargar el directorio');
    return response.json();
   }).catch(error=>{globalThis.zallaTownDirectoryPromise=null;throw error;});
   loading=globalThis.zallaTownDirectoryPromise.then(data=>{
    towns=data.map(t=>({...t,search:normalize([t.name,t.province,...(t.aliases||[])].join(' '))}));
    return towns;
   }).catch(error=>{loading=null;throw error;});
  }
  return loading;
 };
 const render=async()=>{
  const query=normalize(input.value);
  results.replaceChildren();results.hidden=true;
  if(query.length<2){status.textContent='Escribe al menos dos letras. También puedes elegir una provincia debajo.';return;}
  status.textContent='Buscando tu pueblo…';
  try{await load();}catch{
   status.textContent='Puedes encontrar tu pueblo en los listados de provincias que aparecen debajo.';return;
  }
  if(query!==normalize(input.value))return;
  const words=query.split(' ');
  const matches=towns.filter(t=>words.every(word=>t.search.includes(word)))
   .sort((a,b)=>Number(normalize(b.name)===query)-Number(normalize(a.name)===query)||a.name.localeCompare(b.name,'es'));
  for(const town of matches.slice(0,20)){
   const li=document.createElement('li'),link=document.createElement('a'),name=document.createElement('strong'),info=document.createElement('span');
   link.href=town.route;name.textContent=town.name;
   info.textContent=`${town.province} · ${town.journey} desde Bilbao`;
   link.append(name,info);li.append(link);results.append(li);
  }
  results.hidden=matches.length===0;
  status.textContent=matches.length===0?'No encontramos ese nombre. Prueba otra forma del nombre o elige la provincia.':matches.length>20?`${matches.length} coincidencias. Mostramos las primeras 20; añade letras para afinar la búsqueda.`:`${matches.length} ${matches.length===1?'localidad encontrada':'localidades encontradas'}. Abre su ficha para ver el servicio y el recorrido.`;
 };
 input.addEventListener('input',render);
 input.addEventListener('focus',()=>load().catch(()=>{}),{once:true});
 input.addEventListener('keydown',event=>{
  if(event.key==='Escape'){input.value='';render();}
 });
})();
