import backup from './novedades-tdt-backup.json' with {type:'json'};
import {normaliseNews} from '../../src/news-data.mjs';
import {createDurableNewsStore} from '../lib/blog-news-cache.mjs';

export const TOWN_NEWS_FEED_PATH='/api/noticias-television';
export const TOWN_NEWS_FEED_RELEASE='municipal-news-feed-v1';

// A compact view of the existing blog collection. Reading a town never starts
// another source collection: /blog/ and refresh-blog already own that work.
export function createTownNewsFeedHandler({store=createDurableNewsStore(),reserve=backup,now=Date.now}={}){
  return async function townNewsFeed(request){
    if(!['GET','HEAD'].includes(request.method))return new Response('Método no permitido',{
      status:405,headers:{allow:'GET, HEAD','cache-control':'no-store'}
    });
    const timestamp=now();
    let snapshot;
    try{snapshot=await store?.read();}catch{ /* Keep the dated reserve available. */ }
    const valid=snapshot?.version===1&&Number.isFinite(snapshot.fetchedAt)&&
      snapshot.fetchedAt>0&&snapshot.fetchedAt<=timestamp&&snapshot.data?.backup!==true;
    const saved=valid?normaliseNews(snapshot.data,timestamp):null;
    const useSaved=Boolean(saved?.items.length);
    const collection=useSaved?saved:normaliseNews(reserve,timestamp);
    const items=collection.items.map(item=>({
      type:item.type,title:item.label,url:item.url,date:item.date,source:item.publisher,
      ...(item.via?{via:item.via}:{})
    }));
    const headers=new Headers({
      'content-type':'application/json; charset=utf-8',
      'cache-control':'public, max-age=0, must-revalidate',
      'netlify-cdn-cache-control':`public, durable, max-age=${useSaved?300:30}`,
      'x-content-type-options':'nosniff','x-robots-tag':'noindex',
      'x-antenas-zalla-town-news-feed':TOWN_NEWS_FEED_RELEASE,
      'x-antenas-zalla-news':useSaved?'guardada':'reserva'
    });
    if(useSaved)headers.set('x-antenas-zalla-news-fetched-at',new Date(snapshot.fetchedAt).toISOString());
    return new Response(request.method==='HEAD'?null:JSON.stringify({version:1,state:useSaved?'saved':'reserve',items}),{headers});
  };
}

export default createTownNewsFeedHandler();
export const config={path:'/api/noticias-television',preferStatic:false};
