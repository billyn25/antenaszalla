(() => {
  'use strict';
  const panels = [...document.querySelectorAll('[data-local-weather]')];
  if (!panels.length) return;
  const dayFormat = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', weekday: 'long', day: 'numeric', month: 'short' });
  const timeFormat = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const plainDate = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
  const node = (tag, className, text) => { const element = document.createElement(tag); if (className) element.className = className; if (text !== undefined) element.textContent = text; return element; };
  const finite = value => typeof value === 'number' && Number.isFinite(value);

  function selectedPeriods(day) {
    const rows = Array.isArray(day.periods) ? day.periods : [];
    const daily = rows.find(row => row.period === '00-24' && (row.sky || finite(row.rainProbability)));
    if (daily) return [daily];
    const base = Date.parse(`${day.date}T00:00:00Z`), now = Date.now();
    const startsAt = row => base + Number(row.period.slice(0, 2)) * 3600000;
    const endsAt = row => base + Number(row.period.slice(3)) * 3600000;
    const future = rows.filter(row => /^\d{2}-\d{2}$/.test(row.period) && endsAt(row) > now);
    const halves = future.filter(row => ['00-12', '12-24'].includes(row.period) && (row.sky || finite(row.rainProbability)));
    const short = future.filter(row => ['00-06', '06-12', '12-18', '18-24'].includes(row.period) && (row.sky || finite(row.rainProbability)));
    const current = short.find(row => startsAt(row) <= now);
    if (current) {
      // Keep the active six-hour conditions before a later half-day. Each
      // probability stays with its source interval; overlapping rows are omitted.
      const laterHalves = halves.filter(row => startsAt(row) >= endsAt(current));
      const later = laterHalves.length ? laterHalves : short.filter(row => startsAt(row) >= endsAt(current));
      return [current, ...later].slice(0, 2);
    }
    return (halves.length ? halves : future.filter(row => !['00-24', '00-12', '12-24'].includes(row.period))).slice(0, 2);
  }

  function periodLabel(date, period) {
    if (period === '00-24') return 'Previsión del día';
    const base = Date.parse(`${date}T00:00:00Z`);
    const [from, to] = period.split('-').map(Number);
    const start = new Date(base + from * 3600000), end = new Date(base + to * 3600000);
    return `${timeFormat.format(start)}–${timeFormat.format(end)}${to === 24 ? ' del día siguiente' : ''}`;
  }

  function renderDay(day) {
    const card = node('article', 'local-weather-day');
    card.append(node('h3', '', dayFormat.format(new Date(`${day.date}T12:00:00Z`))));
    const temperatures = node('dl', 'local-weather-temps');
    for (const [label, value] of [['Mín.', day.minC], ['Máx.', day.maxC]]) {
      if (!finite(value)) continue;
      const item = node('div'); item.append(node('dt', '', label), node('dd', '', `${value}°C`)); temperatures.append(item);
    }
    if (temperatures.children.length) card.append(temperatures);
    for (const period of selectedPeriods(day)) {
      const part = node('div', 'local-weather-period');
      part.append(node('p', 'local-weather-period-title', periodLabel(day.date, period.period)));
      if (typeof period.sky === 'string' && period.sky) part.append(node('p', 'local-weather-sky', period.sky));
      const measures = node('ul', 'local-weather-measures');
      if (finite(period.rainProbability)) measures.append(node('li', '', `Probabilidad de precipitación: ${period.rainProbability}%`));
      if (finite(period.windKmh)) measures.append(node('li', '', `Viento: ${period.windKmh} km/h${period.windDirection && period.windDirection !== 'C' ? ` · ${period.windDirection}` : ''}`));
      if (measures.children.length) part.append(measures);
      card.append(part);
    }
    return card;
  }

  function setup(panel) {
    if (panel.dataset.weatherReady) return;
    panel.dataset.weatherReady = 'true';
    const code = panel.dataset.weatherCode;
    const status = panel.querySelector('[data-weather-status]');
    const days = panel.querySelector('[data-weather-days]');
    const issued = panel.querySelector('[data-weather-issued]');
    const source = panel.querySelector('[data-weather-source]');
    const refresh = panel.querySelector('[data-weather-refresh]');
    let busy = false, expiryTimer, expiresAt = 0;
    function unavailable() {
      days.replaceChildren(); days.hidden = true; issued.hidden = true;
      status.hidden = false; status.textContent = 'No hemos podido obtener una previsión actualizada. Puedes consultarla directamente en AEMET.';
      refresh.hidden = false;
    }
    async function load() {
      if (busy || !/^\d{5}$/.test(code)) return;
      busy = true; refresh.disabled = true; clearTimeout(expiryTimer);
      status.hidden = false; status.textContent = 'Consultando la previsión de AEMET…';
      const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(`/api/tiempo?code=${code}`, { signal: controller.signal, credentials: 'omit', headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error('Previsión no disponible');
        const data = await response.json();
        expiresAt = Date.parse(data.validUntil);
        if (!data.available || data.code !== code || !Number.isFinite(expiresAt) || expiresAt <= Date.now() || !Array.isArray(data.forecast) || !data.forecast.length) throw new Error('Previsión no vigente');
        const fragment = document.createDocumentFragment();
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now());
        for (const day of data.forecast.slice(0, 3)) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(day.date) && day.date >= today) fragment.append(renderDay(day));
        }
        if (!fragment.childNodes.length) throw new Error('No hay días vigentes');
        days.replaceChildren(fragment); days.hidden = false;
        const issueDate = String(data.issuedAt || '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate)) throw new Error('Fecha no disponible');
        issued.textContent = `Previsión elaborada por AEMET el ${plainDate.format(new Date(`${issueDate}T12:00:00Z`))}. Horas de los tramos en horario peninsular.`;
        issued.hidden = false; status.hidden = true; refresh.hidden = true;
        try {
          const url = new URL(data.source.url);
          if (url.protocol === 'https:' && url.hostname === 'www.aemet.es' && !url.username && !url.password && !url.port && url.pathname.endsWith(`-id${code}`)) source.href = url.href;
        } catch { /* The initial official link remains available. */ }
        expiryTimer = setTimeout(() => {
          // An open tab never leaves an old forecast looking current.
          unavailable();
          if (!document.hidden) load();
        }, Math.max(1000, expiresAt - Date.now()));
      } catch { unavailable(); }
      finally { clearTimeout(timeout); busy = false; refresh.disabled = false; }
    }
    refresh.addEventListener('click', load);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && expiresAt && expiresAt <= Date.now()) load();
    });
    load();
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) { observer.unobserve(entry.target); setup(entry.target); }
    }, { rootMargin: '250px' });
    panels.forEach(panel => observer.observe(panel));
  } else panels.forEach(setup);
})();
