import { selectNews, newsMaxAge } from './news-sources.mjs';

const allowedSources = new Map([
  ['www.mundoplus.tv', 'Mundoplus'], ['satcesc.com', 'SatCesc'],
  ['www.uhdspain.com', 'UHD Spain'], ['www.ses.com', 'SES / Astra TV'],
  ['television.digital.gob.es', 'Televisión Digital'],
  ['digital.gob.es', 'Ministerio para la Transformación Digital']
]);
const syndicatedHost = 'news.google.com';
const syndicatedPublishers = new Set(['Mundoplus', 'SatCesc']);
const allowedNewsHosts = new Set([...allowedSources.keys(), syndicatedHost]);
const asText = value => typeof value === 'string' ? value.trim() : '';

function sourceUrl(value, allowed) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !allowed.has(url.hostname)) return null;
    if (url.hostname === syndicatedHost && url.hash) return null;
    url.hash = '';
    return url;
  } catch { return null; }
}

export function normaliseNews(data, now = Date.now()) {
  const items = (Array.isArray(data?.items) ? data.items : []).flatMap(item => {
    if (!item || typeof item !== 'object') return [];
    const url = sourceUrl(item.url, allowedNewsHosts);
    const date = Date.parse(item.date);
    const label = asText(item.label);
    const age = url?.hostname === 'www.ses.com' ? 180 * 86400000 : newsMaxAge;
    if (!url || !label || !Number.isFinite(date) || date > now || now - date > age) return [];
    const syndicated = url.hostname === syndicatedHost;
    if (syndicated) {
      const params = [...url.searchParams];
      if (!/^\/rss\/articles\/[A-Za-z0-9_-]+$/.test(url.pathname) ||
          !syndicatedPublishers.has(item.publisher) || item.via !== 'Google Noticias' ||
          params.length > 1 || params.some(([key, value]) => key !== 'oc' || !/^\d+$/.test(value))) return [];
    }
    const headlineWords = label.split(/\s+/);
    const headline = headlineWords.length > 25 ? headlineWords.slice(0, 25).join(' ') + '…' : label;
    return [{
      type: (asText(item.type) || 'Televisión').slice(0, 60), label: headline.slice(0, 300), url: url.href,
      date: new Date(date).toISOString(), publisher: syndicated ? item.publisher : allowedSources.get(url.hostname),
      ...(syndicated ? { via: 'Google Noticias' } : {})
    }];
  });
  const satelliteChanges = (Array.isArray(data?.satelliteChanges) ? data.satelliteChanges : []).flatMap(item => {
    if (!item || typeof item !== 'object') return [];
    const url = sourceUrl(item.url, new Set(['es.kingofsat.tv']));
    const date = Date.parse(item.date);
    if (!url || !/^\/news(?:19\.2E|30W)$/.test(url.pathname) || !Number.isFinite(date) || date > now || now - date > 30 * 86400000 || !asText(item.channel)) return [];
    if (!['Cambio de frecuencia', 'Nuevo canal', 'Fin de emisión'].includes(item.change)) return [];
    return [{
      channel: asText(item.channel).slice(0, 100), change: item.change,
      position: url.pathname === '/news19.2E' ? 'Astra 19,2° Este' : 'Hispasat 30° Oeste',
      date: new Date(date).toISOString(), url: url.href,
      ...(/^\d{4,5}(?:[.,]\d+)?$/.test(item.frequency) && /^[HV]$/.test(item.polarization)
        ? { frequency: item.frequency, polarization: item.polarization } : {})
    }];
  }).slice(0, 5);
  return { items: selectNews(items), satelliteChanges, backup: data?.backup === true,
    partial: data?.partial === true, partialBackup: data?.partialBackup === true };
}

