import fs from 'node:fs';
import path from 'node:path';
import {publicPath} from './public-seo.mjs';
import {selectTownNews,insertTownNews,townForNewsPath,townNewsLocalities,TOWN_NEWS_CSS,TOWN_NEWS_RELEASE} from '../src/town-news.mjs';

export function writeTownNewsFallbacks(root,news,{now=Date.now()}={}){
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'local-pages-manifest.json'),'utf8'));
  const seen=new Set();
  for(const page of manifest){
    const route=publicPath(page.path),town=townForNewsPath(route);
    if(!town||seen.has(route)||(page.municipioId&&page.municipioId!==town.code)){
      throw new Error('Municipio no válido en la reserva de noticias: '+page.path);
    }
    const file=path.join(root,page.path.replace(/^\//,''));
    const original=fs.readFileSync(file,'utf8');
    const articles=selectTownNews(news,route,3,{now});
    const html=insertTownNews(original,route,articles,{mode:'reserve'});
    if(!html.includes(`data-town-news-code="${town.code}"`))throw new Error('No se pudo añadir la reserva de noticias: '+route);
    fs.writeFileSync(file,html);
    seen.add(route);
  }
  if(seen.size!==townNewsLocalities.length)throw new Error(`Reserva incompleta: ${seen.size} de ${townNewsLocalities.length} municipios`);
  fs.mkdirSync(path.join(root,'assets'),{recursive:true});
  fs.writeFileSync(path.join(root,'assets/town-news.css'),TOWN_NEWS_CSS);
  fs.writeFileSync(path.join(root,'town-news-manifest.json'),JSON.stringify({
    release:TOWN_NEWS_RELEASE,municipalities:seen.size,maxHeadlinesPerTown:3,
    feed:'/api/noticias-television',selection:'stable-by-town-and-news',sourceDatesPreserved:true
  },null,2)+'\n');
  return seen.size;
}
