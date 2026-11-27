import fs from 'node:fs';
import path from 'node:path';

export const LOCAL_WEATHER_RELEASE = '20261127-2';
const esc = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

export function renderLocalWeather(town) {
  if (!/^\d{5}$/.test(town.code) || !town.name) throw new Error('Municipio no válido para la previsión');
  return `<section class="section local-weather" id="tiempo" data-local-weather data-weather-code="${town.code}" aria-labelledby="local-weather-title"><div class="wrap"><h2 id="local-weather-title">El tiempo en ${esc(town.name)}</h2><p class="local-weather-status" data-weather-status role="status" aria-live="polite">Cargando previsión…</p><div class="local-weather-days" data-weather-days hidden></div><div class="local-weather-footer"><p class="local-weather-issued" data-weather-issued hidden>© AEMET</p><button class="local-weather-refresh" type="button" data-weather-refresh hidden>Reintentar</button></div></div></section>`;
}

export function copyLocalWeatherAssets(root) {
  fs.mkdirSync(path.join(root, 'assets'), { recursive: true });
  for (const name of ['local-weather.js', 'local-weather.css']) {
    fs.copyFileSync(new URL(`../src/${name}`, import.meta.url), path.join(root, 'assets', name));
  }
}

export function localWeatherAssetTags() {
  return `<link rel="stylesheet" href="/assets/local-weather.css?v=${LOCAL_WEATHER_RELEASE}"><script src="/assets/local-weather.js?v=${LOCAL_WEATHER_RELEASE}" defer></script>`;
}
