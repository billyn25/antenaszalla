import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const client = fs.readFileSync(new URL('../src/local-weather.js', import.meta.url), 'utf8');

// Exercise the delivered browser script and its visible output, including the
// lazy-fetch fallback used in browsers without IntersectionObserver.
async function weatherClient(now, periods, date = '2026-11-27', { failAfter = Infinity } = {}) {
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
  const elements = Object.fromEntries(['status', 'days', 'issued', 'refresh'].map(name => [name, new Element()]));
  const panel = new Element();
  panel.dataset = { weatherCode: '48096' };
  panel.querySelector = selector => elements[selector.match(/data-weather-([a-z]+)/)[1]];
  let timestamp = Date.parse(now);
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [timestamp])); }
    static now() { return timestamp; }
  }
  const document = {
    hidden: false, querySelectorAll: () => [panel], addEventListener() {},
    createElement: tag => new Element(tag), createDocumentFragment: () => new Element('fragment')
  };
  let requests = 0, timerId = 0;
  const timers = new Map(), loadingStates = [];
  vm.runInNewContext(client, {
    document, window: {}, Date: Clock, Intl, URL, AbortController,
    setTimeout: (callback, delay) => { const id = ++timerId; timers.set(id, { callback, at: timestamp + delay }); return id; },
    clearTimeout: id => timers.delete(id),
    fetch: async url => {
      requests++;
      assert.equal(url, '/api/tiempo?code=48096');
      loadingStates.push(elements.status.textContent);
      if (requests > failAfter) return { ok: false };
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
  return {
    elements, loadingStates, get requests() { return requests; },
    periods() {
      const result = [];
      const visit = node => {
        if (node.className === 'local-weather-period') result.push(node.textContent);
        node.children.forEach(visit);
      };
      visit(elements.days);
      return result;
    },
    async advance(milliseconds) {
      timestamp += milliseconds;
      for (const [id, timer] of [...timers]) {
        if (timer.at > timestamp) continue;
        timers.delete(id); timer.callback();
      }
      await new Promise(resolve => setImmediate(resolve));
    }
  };
}

async function renderPeriods(now, periods, date = '2026-11-27') {
  const view = await weatherClient(now, periods, date);
  assert.equal(view.elements.days.hidden, false, view.elements.status.textContent);
  return view.periods();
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

test('the visible update is a single plain attribution and source date', async () => {
  const view = await weatherClient('2026-11-27T11:28:00Z', [
    { period: '06-12', rainProbability: 90, sky: 'Cubierto con lluvia' }
  ]);
  assert.equal(view.elements.issued.textContent, '© AEMET · 27/11/2026');
  assert.equal(view.elements.issued.hidden, false);
  assert.equal(view.elements.status.hidden, true);
  assert.equal(view.elements.refresh.hidden, true);
  assert.deepEqual(view.loadingStates, ['Cargando previsión…']);
});

test('expiry removes the old forecast and date even when the refresh fails', async () => {
  const view = await weatherClient('2026-11-27T11:28:00Z', [
    { period: '06-12', rainProbability: 90, sky: 'Cubierto con lluvia' }
  ], '2026-11-27', { failAfter: 1 });
  assert.equal(view.periods().length, 1);
  assert.equal(view.elements.issued.hidden, false);
  await view.advance(1200000);
  assert.equal(view.requests, 2);
  assert.equal(view.elements.days.children.length, 0);
  assert.equal(view.elements.days.hidden, true);
  assert.equal(view.elements.issued.hidden, true);
  assert.equal(view.elements.status.textContent, 'Previsión no disponible.');
  assert.equal(view.elements.status.hidden, false);
  assert.equal(view.elements.refresh.hidden, false);
  assert.equal(view.elements.refresh.disabled, false);
});
