# Desplazamientos desde Bilbao

Las fichas municipales utilizan `content/bilbao-routes.json`. Es un inventario
estático de trayectos por carretera para los **2.007 códigos INE** incluidos en
`content/municipal-geography.json`. No se consulta una API desde el navegador ni
durante un despliegue.

## Qué representa la cifra

- **Origen:** punto municipal de Bilbao del inventario IGN del proyecto,
  latitud `43.264219`, longitud `-2.923459`. Se presenta como «desde Bilbao»;
  no identifica un domicilio, una delegación ni la posición actual del técnico.
- **Destino:** punto de referencia de cada municipio en el mismo inventario.
  El barrio, núcleo o portal concreto puede modificar el recorrido final.
- **Distancia:** longitud por carretera del itinerario calculado por OSRM.
  No es una distancia en línea recta ni necesariamente el itinerario más corto.
- **Tiempo:** estimación de conducción del perfil de coche. No incluye tráfico
  en directo, espera hasta que esté disponible un técnico, aparcamiento ni acceso
  al inmueble. No es una promesa de llegada.
- **Presentación:** kilómetros enteros y tiempo redondeado al múltiplo de cinco
  minutos más próximo. Metros y segundos originales permanecen en el JSON.
- **Bilbao:** se conserva el trayecto de referencia de `0 km / 0 min` en los
  datos, pero la interfaz muestra «Desplazamiento urbano según barrio».

Texto breve recomendado junto a las cifras:

> Desde el centro de Bilbao al núcleo de referencia. Conducción orientativa sin
> tráfico; la hora de visita se confirma al contactar.

El enlace de cada ficha permite abrir Google Maps con el mismo origen y destino
de referencia para consultar el itinerario y ajustar la dirección.

## Fuente y comprobaciones

El refresco llama al servicio de matrices de
[OSRM servido por FOSSGIS](https://routing.openstreetmap.de/), con perfil `driving`,
un origen y lotes de 50 destinos. La documentación del servicio especifica que
las distancias se expresan en metros y los tiempos en segundos:
[OSRM, Table service](https://project-osrm.org/docs/v5.24.0/api/#table-service).
Las rutas se basan en datos de
[© colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright).
La atribución debe mantenerse accesible en la web.

El JSON conserva fecha y hora de consulta, URL de cada lote, SHA-256 de la
respuesta original, coordenadas solicitadas y punto ajustado a la red de
carreteras. Se rechazan resultados nulos, rutas faltantes, códigos duplicados,
coordenadas ajustadas a más de 1 km y cualquier `fallback_speed_cells`.
No se solicita `fallback_speed`: la falta de ruta detiene el refresco en lugar
de sustituirla por una distancia aérea.

El script escribe el archivo final solo cuando el inventario completo ha pasado
esas comprobaciones. Las respuestas temporales quedan en
`.cache/bilbao-routes/` para reanudar una recogida interrumpida.

## Actualización manual

```sh
python scripts/fetch-bilbao-routes.py
```

Para volver a consultar todos los lotes aunque estén en la caché temporal:

```sh
python scripts/fetch-bilbao-routes.py --refresh
```

No debe ejecutarse periódicamente desde el navegador ni en cada build. Las
consultas se realizan en serie, con una pausa superior a un segundo y reintentos
limitados. Si el servicio no responde, se conserva el inventario publicado.

## Contrato de los helpers

`scripts/bilbao-routes.mjs` exporta:

| Exportación | Resultado |
| --- | --- |
| `routeFor(code)` | Registro de ruta para el código INE, o `null`. |
| `formatJourney(route)` | Texto como `25 km · 30 min`, `120 km · 1 h 35 min` o el texto urbano para Bilbao. |
| `mapsRouteUrl(town)` | URL de Google Maps. Acepta `{code}` o `{lat, lon}`. |
| `validateBilbaoRoutes(towns)` | Comprueba cobertura y coordenadas del inventario completo; lanza error si hay discrepancias. |
| `bilbaoRoutes` | Documento de datos completo, con fuente y lotes de consulta. |
| `BILBAO_ORIGIN` | Identidad y coordenadas del origen. |
| `BILBAO_JOURNEY_NOTE` | Nota breve de alcance del cálculo. |

Cada registro de ruta incluye `name`, `lat`, `lon`, `distanceMeters`,
`durationSeconds`, `km`, `minutes`, `sameMunicipality`, `snappedLat`, `snappedLon`
y `snapMeters`. Los campos `km` y `minutes` están ya redondeados para la interfaz.
