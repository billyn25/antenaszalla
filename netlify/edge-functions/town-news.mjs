import {selectTownNews,insertTownNews,townForNewsPath,TOWN_NEWS_RELEASE} from '../../src/town-news.mjs';

export {selectTownNews,insertTownNews};

// Each exact municipal route is verified against the shared INE allowlist.
// Visitors and crawlers receive the same three sourced headlines in the HTML.
export function createTownNewsHandler({fetchImpl=fetch,now=Date.now}={}){
  return async function townNews(request,context){
    const pathname=new URL(request.url).pathname;
    if(request.method!=='GET'||!townForNewsPath(pathname))return context.next();
    const response=await context.next();
    if(response.status!==200||!response.headers.get('content-type')?.includes('text/html'))return response;
    try{
      const endpoint=new URL('/api/noticias-television',request.url);
      const news=await fetchImpl(endpoint.href,{
        signal:AbortSignal.timeout(4500),headers:{accept:'application/json'}
      });
      if(!news.ok||!news.headers.get('content-type')?.includes('application/json'))return response;
      const data=await news.json();
      if(data?.version!==1)return response;
      const articles=selectTownNews(data,pathname,3,{now:now()});
      if(!articles.length)return response;
      // Keep the original body untouched for errors, so a failed news request
      // cannot return a consumed or truncated municipal page.
      const original=await response.clone().text();
      const html=insertTownNews(original,pathname,articles,{mode:data.state==='reserve'?'reserve':'current'});
      if(html===original)return response;
      const headers=new Headers(response.headers);
      for(const field of ['content-length','content-encoding','etag','last-modified'])headers.delete(field);
      headers.set('cache-control','public, max-age=0, must-revalidate');
      headers.set('x-antenas-zalla-town-news','server-rendered');
      headers.set('x-antenas-zalla-town-news-release',TOWN_NEWS_RELEASE);
      return new Response(html,{status:response.status,headers});
    }catch{
      // The complete static page and its dated reserve remain available.
      return response;
    }
  };
}

// Distribution is static at build time. Never replace own guides with external headlines.
export default async function editorialTownPage(_request,context){return context.next();}
// Literal regex lets Netlify declare all eleven provinces without 2,007 routes.
// The exact route/INE check above rejects unknown slugs and other page types.
export const config={
  pattern:'^/antenas-(?:alava|bizkaia|burgos|cantabria|guipuzcoa|la-rioja|leon|navarra|palencia|segovia|valladolid)/[a-z0-9_-]+/?$',
  method:'GET',onError:'bypass'
};
