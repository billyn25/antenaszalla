import fs from 'node:fs';

// Static at build time: visitors and production builds never call the router.
export const bilbaoRoutes = JSON.parse(fs.readFileSync(new URL('../content/bilbao-routes.json', import.meta.url), 'utf8'));
export const BILBAO_ORIGIN = Object.freeze({...bilbaoRoutes.origin});
export const BILBAO_JOURNEY_NOTE = 'Trayecto aproximado en coche.';

/** Return a verified road journey for a five-digit INE code, or null. */
export function routeFor(code) {
  return bilbaoRoutes.routes[String(code).padStart(5, '0')] || null;
}

/** Display static estimates; the local origin never becomes a zero-minute ETA. */
export function formatJourney(route) {
  if (!route) return 'Consultar desplazamiento';
  if (route.sameMunicipality) return 'Desplazamiento urbano según barrio';
  if (![route.km, route.minutes].every(value => Number.isFinite(value) && value > 0)) {
    throw new Error('Distancia o tiempo de carretera no válidos');
  }
  const minutes = route.minutes;
  const duration = minutes >= 60
    ? `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
    : `${minutes} min`;
  return `${route.km.toLocaleString('es-ES')} km · ${duration}`;
}

/** Google Maps directions, using the same geographic reference as our data. */
export function mapsRouteUrl(town) {
  const route = town?.code ? routeFor(town.code) : town;
  const lat = route?.lat ?? town?.lat;
  const lon = route?.lon ?? town?.lon;
  if (![lat, lon].every(Number.isFinite)) throw new Error('Destino sin coordenadas para consultar la ruta');
  const query = new URLSearchParams({
    api: '1',
    origin: `${BILBAO_ORIGIN.lat},${BILBAO_ORIGIN.lon}`,
    destination: `${lat},${lon}`,
    travelmode: 'driving',
  });
  return `https://www.google.com/maps/dir/?${query}`;
}

/** Full coverage and geodata integrity gate, usable in the production build. */
export function validateBilbaoRoutes(towns) {
  if (bilbaoRoutes.source.crowFlightFallback !== false || bilbaoRoutes.source.liveTraffic !== false) {
    throw new Error('La fuente de rutas debe ser por carretera y sin tráfico en directo');
  }
  const codes = new Set();
  for (const town of towns) {
    const code = String(town.code).padStart(5, '0');
    if (codes.has(code)) throw new Error(`Municipio duplicado: ${code}`);
    codes.add(code);
    const route = routeFor(code);
    if (!route || ![route.distanceMeters, route.durationSeconds, route.lat, route.lon, route.km, route.minutes, route.snapMeters]
      .every(Number.isFinite)) throw new Error(`Falta una ruta por carretera: ${town.name || code}`);
    if (route.distanceMeters < 0 || route.durationSeconds < 0 || route.snapMeters > 1000) {
      throw new Error(`Revisar la ruta por carretera: ${town.name || code}`);
    }
    if (route.sameMunicipality !== (code === BILBAO_ORIGIN.code)) throw new Error(`Origen de ruta incorrecto: ${code}`);
    if (Number.isFinite(town.lat) && (town.lat !== route.lat || town.lon !== route.lon)) {
      throw new Error(`Las coordenadas de ruta han cambiado: ${town.name || code}`);
    }
    formatJourney(route);
  }
  if (bilbaoRoutes.missingRoutes.length || bilbaoRoutes.total !== codes.size || Object.keys(bilbaoRoutes.routes).length !== codes.size) {
    throw new Error('El inventario de rutas no coincide con la cobertura municipal');
  }
  return {total: codes.size, origin: BILBAO_ORIGIN.name, generatedAt: bilbaoRoutes.generatedAt};
}
