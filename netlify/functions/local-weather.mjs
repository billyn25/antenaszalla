import { SaxesParser } from 'saxes';
import geography from '../../content/municipal-geography.json' with { type: 'json' };

export const WEATHER_RELEASE = 'aemet-local-v1';
const MUNICIPALITIES = new Map(geography.municipalities.map(town => [town.code, town]));
const CACHE_MS = 20 * 60 * 1000;
const MAX_ISSUE_AGE_MS = 36 * 60 * 60 * 1000;
const MAX_XML_BYTES = 200000;
const LEGAL_URL = 'https://www.aemet.es/es/nota_legal';
const dateInSpain = now => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const slug = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function aemetPageUrl(town) {
  return `https://www.aemet.es/es/eltiempo/prediccion/municipios/${slug(town.name)}-id${town.code}`;
}

function xmlTree(xml) {
  if (typeof xml !== 'string' || xml.length > MAX_XML_BYTES || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('XML meteorológico no válido');
  const parser = new SaxesParser({ xmlns: false });
  const stack = [];
  let root, count = 0;
  parser.on('opentag', tag => {
    if (++count > 4000 || stack.length > 16) throw new Error('XML meteorológico demasiado grande');
    const node = { name: tag.name, attrs: tag.attributes, text: '', children: [] };
    if (stack.length) stack.at(-1).children.push(node);
    else root = node;
    stack.push(node);
  });
  parser.on('text', text => { if (stack.length) stack.at(-1).text += text; });
  parser.on('cdata', text => { if (stack.length) stack.at(-1).text += text; });
  parser.on('closetag', () => stack.pop());
  parser.on('error', error => { throw error; });
  parser.write(xml).close();
  if (root?.name !== 'root') throw new Error('La fuente no contiene una previsión municipal');
  return root;
}

const children = (node, name) => node?.children.filter(child => child.name === name) || [];
const child = (node, name) => children(node, name)[0];
const text = (node, name) => child(node, name)?.text.trim() || '';
function number(value, minimum, maximum) {
  if (!/^-?\d+(?:\.\d+)?$/.test(String(value).trim())) return null;
  const result = Number(value);
  return Number.isFinite(result) && result >= minimum && result <= maximum ? result : null;
}
function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().startsWith(value);
}
function safeSourceUrl(value, code, fallback) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.hostname === 'www.aemet.es' && !url.username && !url.password && !url.port &&
      url.pathname.startsWith('/es/eltiempo/prediccion/municipios/') && url.pathname.endsWith(`-id${code}`) && !url.search && !url.hash) return url.href;
  } catch { /* The closed fallback is retained. */ }
  return fallback;
}

function extractPeriods(day) {
  const values = new Map();
  const entry = node => {
    const period = node.attrs.periodo || '00-24';
    if (!/^(?:00-24|00-12|12-24|00-06|06-12|12-18|18-24)$/.test(period)) return null;
    if (!values.has(period)) values.set(period, { period, sky: null, rainProbability: null, windKmh: null, windDirection: null });
    return values.get(period);
  };
  for (const node of children(day, 'estado_cielo')) {
    const row = entry(node), description = String(node.attrs.descripcion || '').trim();
    if (row && description && description.length <= 140) row.sky = description;
  }
  for (const node of children(day, 'prob_precipitacion')) {
    const row = entry(node);
    if (row) row.rainProbability = number(node.text, 0, 100);
  }
  for (const node of children(day, 'viento')) {
    const row = entry(node);
    if (row) {
      row.windKmh = number(text(node, 'velocidad'), 0, 300);
      const direction = text(node, 'direccion');
      row.windDirection = /^(?:N|NE|E|SE|S|SO|O|NO|C)$/.test(direction) ? direction : null;
    }
  }
  // Retain the source's intervals. Never turn a half-day rain probability into
  // a daily probability, nor a missing numeric field into a zero.
  return [...values.values()].filter(row => row.sky || row.rainProbability !== null || row.windKmh !== null);
}

export function parseAemetForecast(xml, { town, now = Date.now(), fetchedAt = now } = {}) {
  if (!town || !/^\d{5}$/.test(town.code)) throw new Error('Municipio no válido');
  const root = xmlTree(xml);
  if (root.attrs.id !== town.code) throw new Error('La previsión corresponde a otro municipio');
  const issuedAt = text(root, 'elaborado');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})?$/.test(issuedAt) || !validDate(issuedAt.slice(0, 10))) throw new Error('La previsión no tiene fecha de elaboración válida');
  // Some XML files omit the offset. Keep the original value unchanged and
  // display its date, without inventing a timezone for its publication hour.
  const issuedTimestamp = Date.parse(/[Z]|[+-]\d{2}:\d{2}$/.test(issuedAt) ? issuedAt : `${issuedAt}Z`);
  if (!Number.isFinite(issuedTimestamp) || now - issuedTimestamp > MAX_ISSUE_AGE_MS || issuedTimestamp - now > 3 * 60 * 60 * 1000) throw new Error('La previsión no está vigente');
  const today = dateInSpain(now);
  const lastDay = new Date(Date.parse(`${today}T12:00:00Z`) + 2 * 86400000).toISOString().slice(0, 10);
  const forecast = children(child(root, 'prediccion'), 'dia').filter(day => validDate(day.attrs.fecha) && day.attrs.fecha >= today && day.attrs.fecha <= lastDay).map(day => {
    const temperature = child(day, 'temperatura');
    const minC = number(text(temperature, 'minima'), -70, 70);
    const maxC = number(text(temperature, 'maxima'), -70, 70);
    if (minC !== null && maxC !== null && minC > maxC) throw new Error('Temperaturas incoherentes');
    return { date: day.attrs.fecha, minC, maxC, periods: extractPeriods(day) };
  }).filter(day => day.minC !== null || day.maxC !== null || day.periods.length).sort((a, b) => a.date.localeCompare(b.date));
  if (!forecast.length || new Set(forecast.map(day => day.date)).size !== forecast.length) throw new Error('No hay días vigentes en la previsión');
  const source = child(root, 'origen');
  return {
    available: true, version: 1, code: town.code, town: town.name,
    issuedAt, fetchedAt: new Date(fetchedAt).toISOString(),
    validUntil: new Date(Math.min(fetchedAt + CACHE_MS, issuedTimestamp + MAX_ISSUE_AGE_MS)).toISOString(),
    source: { name: 'AEMET', url: safeSourceUrl(text(source, 'enlace'), town.code, aemetPageUrl(town)), legalUrl: LEGAL_URL,
      attribution: '© AEMET', copyright: text(source, 'copyright').slice(0, 400), intervalTimeZone: 'UTC' },
    forecast
  };
}

async function readXml(response) {
  if (Number(response.headers.get('content-length')) > MAX_XML_BYTES) throw new Error('Respuesta meteorológica demasiado grande');
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Respuesta meteorológica vacía');
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_XML_BYTES) { await reader.cancel(); throw new Error('Respuesta meteorológica demasiado grande'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const declaration = new TextDecoder('ascii').decode(bytes.slice(0, 160));
  const encoding = declaration.match(/encoding=['"]([^'"]+)['"]/i)?.[1].toLowerCase() || 'utf-8';
  if (!['utf-8', 'iso-8859-15', 'iso-8859-1'].includes(encoding)) throw new Error('Codificación meteorológica no admitida');
  return new TextDecoder(encoding, { fatal: true }).decode(bytes);
}

export function createWeatherHandler({ fetcher = fetch, now = Date.now, timeoutMs = 7500, cacheMs = CACHE_MS,
  maxEntries = 256, maxConcurrent = 8, towns = MUNICIPALITIES } = {}) {
  const cache = new Map(), pending = new Map();
  const headers = {
    'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex', 'Netlify-Vary': 'query=code', 'X-Antenas-Zalla-Weather': WEATHER_RELEASE,
    'Cache-Control': 'public, max-age=0, must-revalidate'
  };
  function reply(data, status, ttl = 0, method = 'GET') {
    return new Response(method === 'HEAD' ? null : JSON.stringify(data), { status, headers: {
      ...headers, 'Netlify-CDN-Cache-Control': ttl ? `public, durable, max-age=${ttl}` : 'no-store',
      ...(status === 405 ? { Allow: 'GET, HEAD' } : {}), ...(status === 503 ? { 'Retry-After': '60' } : {})
    } });
  }
  function remember(code, value) {
    cache.delete(code); cache.set(code, value);
    while (cache.size > maxEntries) cache.delete(cache.keys().next().value);
    return value;
  }
  async function collect(town) {
    const controller = new AbortController();
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => { controller.abort(); reject(new Error('Plazo de consulta agotado')); }, timeoutMs);
    });
    try {
      const data = await Promise.race([(async () => {
        const response = await fetcher(`https://www.aemet.es/xml/municipios/localidad_${town.code}.xml`, {
          signal: controller.signal, redirect: 'error',
          headers: { Accept: 'application/xml,text/xml', 'User-Agent': 'AntenasZalla-Weather/1.0 (+https://antenaszalla.com/)' }
        });
        if (!response.ok) throw new Error('Fuente meteorológica no disponible');
        const xml = await readXml(response);
        const timestamp = now();
        return parseAemetForecast(xml, { town, now: timestamp, fetchedAt: timestamp });
      })(), deadline]);
      return remember(town.code, { data, status: 200, expires: Math.min(now() + cacheMs, Date.parse(data.validUntil)) });
    } catch {
      return remember(town.code, { status: 503, expires: now() + 60000,
        data: { available: false, code: town.code, town: town.name, source: { name: 'AEMET', url: aemetPageUrl(town), legalUrl: LEGAL_URL, attribution: '© AEMET' } } });
    } finally { clearTimeout(timer); }
  }
  return async function handleWeather(request) {
    if (!['GET', 'HEAD'].includes(request.method)) return reply({ available: false }, 405, 0, request.method);
    const params = new URL(request.url).searchParams;
    const code = params.get('code');
    if (params.getAll('code').length !== 1 || [...params.keys()].some(key => key !== 'code') || !/^\d{5}$/.test(code || '')) return reply({ available: false }, 400, 0, request.method);
    const town = towns.get(code);
    if (!town) return reply({ available: false }, 404, 0, request.method);
    let value = cache.get(code);
    if (value && value.expires <= now()) { cache.delete(code); value = null; }
    if (!value && request.method === 'HEAD') return reply(null, 200, 0, 'HEAD');
    if (!value) {
      if (!pending.has(code)) {
        if (pending.size >= maxConcurrent) return reply({ available: false, code }, 503);
        pending.set(code, collect(town).finally(() => pending.delete(code)));
      }
      value = await pending.get(code);
    }
    const ttl = Math.max(1, Math.min(1200, Math.floor((value.expires - now()) / 1000)));
    return reply(value.data, value.status, ttl, request.method);
  };
}

export default createWeatherHandler();
export const config = { path: '/api/tiempo', preferStatic: false };
