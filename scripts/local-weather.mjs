import fs from 'node:fs';
import path from 'node:path';

export const LOCAL_WEATHER_RELEASE = '20261127';
const esc = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const slug = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function renderLocalWeather(town) {
  if (!/^\d{5}$/.test(town.code) || !town.name) throw new Error('Municipio no válido para la previsión');
  const source = `https://www.aemet.es/es/eltiempo/prediccion/municipios/${slug(town.name)}-id${town.code}`;
  return `<section class="section local-weather" id="tiempo" data-local-weather data-weather-code="${town.code}" aria-labelledby="local-weather-title"><div class="wrap"><div class="local-weather-heading"><div><span class="eyebrow">Para preparar la visita</span><h2 id="local-weather-title">El tiempo en ${esc(town.name)}</h2><p>Previsión de temperatura, precipitaciones y viento para los próximos días.</p></div><a class="local-weather-source" data-weather-source href="${esc(source)}" target="_blank" rel="noopener noreferrer">Ver previsión en AEMET</a></div><p class="local-weather-status" data-weather-status role="status" aria-live="polite">Consulta la previsión y los avisos oficiales antes del desplazamiento.</p><div class="local-weather-days" data-weather-days hidden></div><p class="local-weather-issued" data-weather-issued hidden></p><div class="local-weather-footer"><p>Predicción para la capital del municipio. Puede variar entre barrios y zonas altas. La visita se confirma al contactar.</p><button class="local-weather-refresh" type="button" data-weather-refresh hidden>Volver a consultar</button></div><p class="local-weather-credit">Información elaborada por <a href="https://www.aemet.es/es/nota_legal" target="_blank" rel="noopener noreferrer">© AEMET</a>. <a href="https://www.aemet.es/es/eltiempo/prediccion/avisos" target="_blank" rel="noopener noreferrer">Consultar avisos meteorológicos</a></p></div></section>`;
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
