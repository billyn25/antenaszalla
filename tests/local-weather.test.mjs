import test from 'node:test';
import assert from 'node:assert/strict';
import { createWeatherHandler, parseAemetForecast } from '../netlify/functions/local-weather.mjs';
import { renderLocalWeather, localWeatherAssetTags, LOCAL_WEATHER_RELEASE } from '../scripts/local-weather.mjs';

const now = Date.parse('2026-11-27T11:00:00Z');
const town = { code: '48096', name: 'Zalla' };
const towns = new Map([[town.code, town], ['48020', { code: '48020', name: 'Bilbao' }]]);
const fixture = ({ code = '48096', issue = '2026-11-27T08:59:07', extra = '' } = {}) => `<?xml version="1.0" encoding="UTF-8"?><root id="${code}"><origen><enlace>https://www.aemet.es/es/eltiempo/prediccion/municipios/zalla-mimetiz-id${code}</enlace><copyright>© AEMET</copyright></origen><elaborado>${issue}</elaborado><nombre>Zalla</nombre><prediccion><dia fecha="2026-11-27"><prob_precipitacion periodo="00-24"/><prob_precipitacion periodo="12-24">0</prob_precipitacion><estado_cielo periodo="12-24" descripcion="Nuboso"/><viento periodo="12-24"><direccion>C</direccion><velocidad>0</velocidad></viento><temperatura><minima>0</minima><maxima>18</maxima></temperatura></dia><dia fecha="2026-11-28"><prob_precipitacion periodo="00-24">70</prob_precipitacion><estado_cielo periodo="00-24" descripcion="Nuboso con lluvia"/><temperatura><minima>4</minima><maxima>16</maxima></temperatura></dia><dia fecha="2026-11-29"><temperatura><minima>-2</minima><maxima>10</maxima></temperatura></dia>${extra}</prediccion></root>`;
const request = query => new Request(`https://antenaszalla.com/api/tiempo?${query}`);
const xmlResponse = xml => new Response(xml, { headers: { 'Content-Type': 'application/xml' } });

test('weather preserves real zero values, missing fields, publication date and original intervals', () => {
  const data = parseAemetForecast(fixture(), { town, now });
  assert.equal(data.code, town.code);
  assert.equal(data.issuedAt, '2026-11-27T08:59:07');
  assert.equal(data.forecast.length, 3);
  assert.equal(data.forecast[0].minC, 0);
  assert.deepEqual(data.forecast[0].periods, [{ period: '12-24', sky: 'Nuboso', rainProbability: 0, windKmh: 0, windDirection: 'C' }]);
  assert.equal(data.forecast[2].minC, -2);
  assert.equal(data.source.url, 'https://www.aemet.es/es/eltiempo/prediccion/municipios/zalla-mimetiz-id48096');
  assert.equal(data.source.intervalTimeZone, 'UTC');
  assert.equal(data.source.copyright, '© AEMET');
});

test('wrong municipalities, obsolete/future forecasts, malformed XML and DTDs cannot become current forecasts', () => {
  for (const xml of [fixture({ code: '48020' }), fixture({ issue: '2026-11-24T12:00:00' }), fixture({ issue: '2099-11-27T12:00:00' }), '<html>error</html>', '<!DOCTYPE root [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + fixture(), fixture().replace('</root>', '')]) {
    assert.throws(() => parseAemetForecast(xml, { town, now }));
  }
});

test('the endpoint accepts only our exact municipal codes and one closed query parameter', async () => {
  let calls = 0;
  const handler = createWeatherHandler({ fetcher: async () => { calls++; return xmlResponse(fixture()); }, now: () => now, towns });
  for (const query of ['', 'code=48096&code=48020', 'code=48096&url=https://evil.example', 'code=../../etc', 'code=99999', 'code=48096.xml']) {
    const response = await handler(request(query));
    assert.ok([400, 404].includes(response.status));
    assert.equal(calls, 0);
  }
  const post = await handler(new Request('https://antenaszalla.com/api/tiempo?code=48096', { method: 'POST' }));
  assert.equal(post.status, 405);
  assert.equal(calls, 0);
});

test('weather cache coalesces concurrent requests and separates municipalities', async () => {
  let calls = 0;
  const handler = createWeatherHandler({ fetcher: async url => {
    calls++; const code = url.match(/localidad_(\d+)\.xml$/)[1];
    await new Promise(resolve => setTimeout(resolve, 5));
    return xmlResponse(fixture({ code }));
  }, now: () => now, towns });
  const responses = await Promise.all([handler(request('code=48096')), handler(request('code=48096'))]);
  assert.equal(calls, 1);
  for (const response of responses) {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Netlify-Vary'), 'query=code');
    assert.match(response.headers.get('Netlify-CDN-Cache-Control'), /durable/);
    assert.equal((await response.json()).code, '48096');
  }
  await handler(request('code=48096'));
  assert.equal(calls, 1);
  const bilbao = await handler(request('code=48020'));
  assert.equal((await bilbao.json()).code, '48020');
  assert.equal(calls, 2);
});

test('failed refresh removes expired weather values and preserves an official fallback', async () => {
  let time = now, calls = 0;
  const handler = createWeatherHandler({ fetcher: async () => {
    calls++;
    return calls === 1 ? xmlResponse(fixture()) : new Response('Unavailable', { status: 503 });
  }, now: () => time, cacheMs: 100, towns });
  assert.equal((await handler(request('code=48096'))).status, 200);
  time += 101;
  const response = await handler(request('code=48096'));
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.available, false);
  assert.equal(data.forecast, undefined);
  assert.match(data.source.url, /^https:\/\/www\.aemet\.es\//);
  await handler(request('code=48096'));
  assert.equal(calls, 2);
});

test('upstream deadline and body size remain bounded without fabricated weather', async () => {
  const slow = createWeatherHandler({ fetcher: () => new Promise(() => {}), timeoutMs: 10, now: () => now, towns });
  assert.equal((await slow(request('code=48096'))).status, 503);
  const large = createWeatherHandler({ fetcher: async () => xmlResponse('x'.repeat(200001)), now: () => now, towns });
  const response = await large(request('code=48096'));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).forecast, undefined);
});

test('ISO-8859-15 source decodes accents and copyright correctly', async () => {
  const xml = fixture().replace('UTF-8', 'ISO-8859-15').replace('Nuboso"', 'Nubosidad y claros"');
  const bytes = Uint8Array.from([...xml].map(character => character.charCodeAt(0)));
  const handler = createWeatherHandler({ fetcher: async () => new Response(bytes, { headers: { 'Content-Type': 'application/xml' } }), now: () => now, towns });
  const response = await handler(request('code=48096'));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).source.copyright, '© AEMET');
});

test('static weather panel has plain attribution, no external links or explanatory copy, and escapes local names', () => {
  const html = renderLocalWeather({ code: '48096', name: '<Zalla & entorno>' });
  assert.match(html, /El tiempo en &lt;Zalla &amp; entorno&gt;/);
  assert.match(html, /data-weather-code="48096"/);
  assert.match(html, /© AEMET/);
  assert.match(html, />Reintentar<\/button>/);
  assert.doesNotMatch(html, /<a\b|href=|https?:\/\/|avisos|nota.legal|capital del municipio|Puede variar|se confirma|Para preparar|\d+°C|\d+%|iframe|localStorage/);
  assert.ok(localWeatherAssetTags().includes(`local-weather.js?v=${LOCAL_WEATHER_RELEASE}" defer`));
});
