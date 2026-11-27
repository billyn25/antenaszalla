import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const client = fs.readFileSync(new URL('../src/local-weather.js', import.meta.url), 'utf8');

// Exercise the delivered browser script and its visible output, including the
// lazy-fetch fallback used in browsers without IntersectionObserver.
async function renderPeriods(now, periods, date = '2026-11-27') {
  class Element {
    constructor(tag = 'div') { this.tag = tag; this.children = []; this.text = ''; }
    get childNodes() { return this.children; }
    get textContent() { return this.text + this.children.map(child => child.textContent).join(' '); }
    set textContent(value) { this.text = String(value); this.children = []; }
    append(...children) {
      for (const child of children) this.children.push(...(child.tag === 'fragment' ? child.children : [child]));
    }
    replaceChildren(...children) { this.children = []; this.append(...children); }
    addEventListener() {}
  }
  const elements = Object.fromEntries(['status', 'days', 'issued', 'source', 'refresh'].map(name => [name, new Element()]));
  const panel = new Element();
  panel.dataset = { weatherCode: '48096' };
  panel.querySelector = selector => elements[selector.match(/data-weather-([a-z]+)/)[1]];
  const timestamp = Date.parse(now);
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [timestamp])); }
    static now() { return timestamp; }
  }
  const document = {
    hidden: false, querySelectorAll: () => [panel], addEventListener() {},
    createElement: tag => new Element(tag), createDocumentFragment: () => new Element('fragment')
  };
  let requests = 0;
  vm.runInNewContext(client, {
    document, window: {}, Date: Clock, Intl, URL, AbortController,
    setTimeout: () => 1, clearTimeout() {},
    fetch: async url => {
      requests++;
      assert.equal(url, '/api/tiempo?code=48096');
      return { ok: true, json: async () => ({
        available: true, code: '48096', issuedAt: '2026-11-27T08:59:07',
        validUntil: new Date(timestamp + 1200000).toISOString(),
        source: { url: 'https://www.aemet.es/es/eltiempo/prediccion/municipios/zalla-mimetiz-id48096' },
        forecast: [{ date, minC: 6, maxC: 12, periods }]
      }) };
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests, 1);
  assert.equal(elements.days.hidden, false, elements.status.textContent);
  const result = [];
  const visit = node => {
    if (node.className === 'local-weather-period') result.push(node.textContent);
    node.children.forEach(visit);
  };
  visit(elements.days);
  return result;
}

test('the current six-hour forecast precedes a future half-day without changing either probability', async () => {
  const result = await renderPeriods('2026-11-27T11:28:00Z', [
    { period: '00-24', rainProbability: null, sky: '' },
    { period: '12-24', rainProbability: 0, sky: 'Poco nuboso' },
    { period: '00-06', rainProbability: 80, sky: 'Lluvia' },
    { period: '06-12', rainProbability: 90, sky: 'Cubierto con lluvia' },
    { period: '12-18', rainProbability: 0, sky: 'Poco nuboso' }
  ]);
  assert.equal(result.length, 2);
  assert.match(result[0], /07:00–13:00/);
  assert.match(result[0], /Probabilidad de precipitación: 90%/);
  assert.match(result[1], /13:00–01:00 del día siguiente/);
  assert.match(result[1], /Probabilidad de precipitación: 0%/);
  assert.ok(result.every(text => !text.includes('80%')));
});

test('at a six-hour boundary the expired interval disappears and remaining intervals do not overlap', async () => {
  const result = await renderPeriods('2026-11-27T12:00:00Z', [
    { period: '12-24', rainProbability: 20, sky: 'Intervalos nubosos' },
    { period: '06-12', rainProbability: 90, sky: 'Lluvia' },
    { period: '12-18', rainProbability: 0, sky: 'Poco nuboso' },
    { period: '18-24', rainProbability: 40, sky: 'Nuboso' }
  ]);
  assert.equal(result.length, 2);
  assert.match(result[0], /13:00–19:00/);
  assert.match(result[0], /Probabilidad de precipitación: 0%/);
  assert.match(result[1], /19:00–01:00 del día siguiente/);
  assert.match(result[1], /Probabilidad de precipitación: 40%/);
  assert.ok(result.every(text => !text.includes('90%') && !text.includes('20%')));
});

test('a future day retains its two half-day forecasts', async () => {
  const result = await renderPeriods('2026-11-27T11:28:00Z', [
    { period: '00-12', rainProbability: 10, sky: 'Intervalos nubosos' },
    { period: '12-24', rainProbability: 30, sky: 'Nuboso' },
    { period: '00-06', rainProbability: 0, sky: 'Poco nuboso' }
  ], '2026-11-28');
  assert.equal(result.length, 2);
  assert.match(result[0], /01:00–13:00/);
  assert.match(result[0], /Probabilidad de precipitación: 10%/);
  assert.match(result[1], /13:00–01:00 del día siguiente/);
  assert.match(result[1], /Probabilidad de precipitación: 30%/);
});
