# Previsión meteorológica municipal

El bloque muestra previsión de AEMET para la capital del municipio durante el día
de la consulta y los dos siguientes, cuando la fuente facilita datos vigentes.
No muestra observaciones de temperatura actual ni utiliza valores de reserva.
La interfaz simplificada corresponde a la revisión editorial `20261127-limpieza`
y a los recursos meteorológicos `20261127-2`.

## Fuente oficial y reutilización

Consulta realizada el 27 de noviembre de 2026:

- [Catálogo oficial de AEMET](https://www.aemet.es/es/datos_abiertos/catalogo):
  incluye las predicciones municipales de siete días en XML, con actualización
  al menos diaria.
- [Nota legal de AEMET](https://www.aemet.es/es/nota_legal): autoriza la
  reutilización comercial y no comercial, exige conservar el sentido de los
  datos, citar la fuente y mencionar la fecha de actualización presente en el
  documento. Al mostrar una previsión válida, el bloque presenta
  `© AEMET · fecha de elaboración` como texto, sin enlaces. Las condiciones y las
  URLs de consulta se conservan en esta documentación técnica. No implica
  patrocinio o colaboración.
- [Predicción municipal y explicación de los horarios](https://www.aemet.es/es/eltiempo/prediccion/municipios/):
  los intervalos de seis horas o más utilizan UTC. La interfaz convierte los
  límites de los tramos parciales a `Europe/Madrid`, con sus cambios de hora.
  El JSON conserva los tramos UTC originales. Una probabilidad de lluvia parcial
  permanece asociada a su tramo; no se presenta como probabilidad del día entero.
- Ejemplo de fuente:
  `https://www.aemet.es/xml/municipios/localidad_48096.xml`.
  La propia página de AEMET enlaza públicamente estos XML. No requieren API key.

El XML oficial usa `ISO-8859-15`. Se decodifica según la declaración para
conservar acentos y el símbolo de copyright. Se conserva también el campo
original `elaborado`. Como puede omitir el huso horario, la interfaz muestra su
fecha sin atribuir una zona horaria a la hora de publicación.

## Integración en el build

```js
import {
  renderLocalWeather,
  copyLocalWeatherAssets,
  localWeatherAssetTags
} from './local-weather.mjs';

copyLocalWeatherAssets(root); // una vez por build

// Cada ficha tiene un código INE de cinco dígitos y un nombre.
html = html.replace('</head>', localWeatherAssetTags() + '</head>');
html = html.replace(/(<aside\b[^>]*data-bilbao-route[^>]*>[\s\S]*?<\/aside>)/,
  block => block + renderLocalWeather(town));
```

`renderLocalWeather(town)` acepta `{code, name}`. La integración final lo sitúa
después del resumen de desplazamiento y de la navegación contextual. Produce una
sección `#tiempo` con el título municipal y el estado «Cargando previsión…». Al
recibir datos vigentes se muestran las tarjetas y la atribución con fecha en
texto. El bloque no contiene enlaces externos.

`copyLocalWeatherAssets(root)` copia `src/local-weather.js` y
`src/local-weather.css` a `assets/`. `localWeatherAssetTags()` produce las etiquetas
CSS y JavaScript diferido con versión `20261127-2`.

`netlify/functions/local-weather.mjs` declara su propia ruta
`/api/tiempo?code=48096`, por lo que no necesita añadir redirecciones ni modificar
`netlify.toml`. El inventario de municipios se importa como JSON estático y queda
incluido por el empaquetador de funciones. El servidor de preview estático no
ejecuta funciones Netlify: si no se sirve también el endpoint, la consulta
mostrará «Previsión no disponible.» y el botón «Reintentar». Las pruebas de
navegador utilizan respuestas controladas que no se escriben en producción.

## Funcionamiento y límites

- El navegador solo consulta el municipio de la ficha, cuando el bloque entra en
  las proximidades de la pantalla. No descarga las 2.007 previsiones.
- No se carga un iframe, una biblioteca externa, cookies de terceros ni un
  servicio de geolocalización del visitante.
- El endpoint solo permite los 2.007 códigos INE del inventario y el parámetro
  `code`. No admite URLs de consulta arbitrarias.
- La consulta a AEMET tiene un máximo de 7,5 segundos y una respuesta de 200 KB.
  Los errores, bloqueos, redirecciones o límites de la fuente no se eluden.
- El XML se analiza con `saxes`; se rechazan documentos con DTD, entidades,
  municipio incorrecto, fechas inválidas o contenido excesivo.
- Caché de hasta 20 minutos, por municipio, tanto en memoria como en la caché
  duradera del CDN de Netlify. `Netlify-Vary: query=code` mantiene separados los
  municipios. Hay un máximo de 256 entradas y ocho consultas simultáneas por
  instancia; las consultas coincidentes comparten la misma petición.
- Un fallo se conserva durante 60 segundos para evitar reintentos continuos.
  La interfaz muestra «Previsión no disponible.» y el botón «Reintentar», sin
  valores antiguos ni enlaces de sustitución.
- Una previsión con más de 36 horas desde la elaboración se descarta, al igual
  que una fecha futura incompatible. No se rellenan días o cifras ausentes.
  Los días pasados se excluyen según la fecha de `Europe/Madrid`.
- Una pestaña abierta retira los valores al vencer su periodo de caché y vuelve
  a consultarlos si sigue visible. La fecha de recogida no sustituye a la fecha
  de elaboración de AEMET.

Para el cómputo conservador de vigencia, un `elaborado` sin offset se evalúa como
UTC; la fecha/hora original queda intacta. No se presenta esa interpretación
como la hora oficial de publicación. El límite de antigüedad tiene margen sobre
la actualización diaria anunciada por AEMET.

Documentación del CDN:
[Netlify, caching overview](https://docs.netlify.com/build/caching/caching-overview/).

## Comprobaciones

```sh
node --test tests/local-weather.test.mjs tests/local-weather-client.test.mjs
node --check src/local-weather.js
```

Las pruebas verifican la separación por municipio, coalescencia y vencimiento de
caché, valores cero frente a campos ausentes, límites de tiempo/tamaño, rechazo
de datos antiguos o futuros, XML incorrecto/DTD y codificación. Los controles del
cliente comprueban los estados breves, el reintento, la fecha de atribución y la
ausencia de enlaces externos en el bloque.
Las cifras de prueba son fixtures y no se publican como previsión.
