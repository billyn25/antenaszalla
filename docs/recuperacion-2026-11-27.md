# Recuperación completa de municipios — 27 de noviembre de 2026

## Estado de esta versión

La recuperación se implementa sobre `rapid-base-zalla`, la rama de producción de Antenas Zalla. Sustituye la agrupación de municipios por una ficha propia para cada localidad del inventario histórico. Las URLs canónicas se conservan y las variantes históricas de nombres y extensiones siguen resolviendo a su municipio correspondiente.

| Elemento | Resultado del paquete construido |
| --- | ---: |
| Municipios del inventario | 2.007 |
| Fichas municipales propias | 2.007 |
| Municipios redirigidos a otra localidad | 0 |
| Provincias con directorio | 11 |
| Páginas generales y guías indexables | 14 |
| URLs indexables totales | 2.032 |
| Sitemaps | 12 |
| Recorridos desde Bilbao | 2.007 |
| Enlaces contextuales entre localidades | 10.042 |
| Fichas con referencias postales documentadas | 261 |

Los recuentos proceden de `dist/coverage-manifest.json`, `dist/public-seo-manifest.json`, `dist/local-area-manifest.json` y de la auditoría del resultado final. El archivo `dist/recovery-manifest.json` identifica la revisión de la interfaz y de los recorridos.

## Cobertura y enlaces

La política de `scripts/municipal-coverage.mjs` pasa a `all-municipalities`. Todas las localidades reciben su propia página con independencia de la población y de la distancia a una ciudad próxima. Las prioridades anteriores permanecen como referencias editoriales y ya no determinan qué municipio puede tener ficha.

Cada índice provincial enlaza con todos sus municipios y muestra su trayecto desde Bilbao. El buscador de portada utiliza el mismo inventario completo. Las fichas incluyen entre cinco y seis localidades cercanas, ordenadas por proximidad entre coordenadas, y un enlace al directorio provincial. Se comprueba que cada ficha recibe al menos un enlace desde otra localidad.

Las cifras junto a los pueblos cercanos corresponden al recorrido **desde Bilbao**. El texto que acompaña a los enlaces identifica este origen para que no se interpreten como distancias desde la localidad abierta.

Se mantiene la resolución de Getaria en `/antenas-guipuzcoa/getaria`, incluidos los alias de Guetaria y Gipuzkoa, y la de Lekeitio en `/antenas-bizkaia/lekeitio`. La auditoría revisa la normalización de la barra final de Netlify para evitar bucles. Los 301 de variantes históricas siguen existiendo; el recuento de cero se refiere a municipios enviados a otro municipio.

El [documento de consolidación del 13 de noviembre](consolidacion-municipal.md) se conserva como registro histórico. Su política de selección por población y agrupación en otra localidad queda sustituida por esta recuperación.

## Distancias y tiempo de conducción

`content/bilbao-routes.json` contiene los 2.007 recorridos completos, obtenidos el 27 de noviembre de 2026. El origen es el punto municipal de Bilbao del inventario del proyecto: latitud `43.264219`, longitud `-2.923459`. El destino utiliza el punto de referencia del municipio correspondiente.

La distancia procede de un itinerario por carretera calculado con el perfil de coche de OSRM. Los kilómetros se redondean a enteros y el tiempo al múltiplo de cinco minutos más próximo; metros y segundos originales se conservan en los datos. No se utiliza una conversión desde distancia aérea. El inventario no contiene rutas pendientes ni resultados de sustitución mediante `fallback_speed`.

Cada ficha muestra la cifra dentro del HTML inicial, una explicación breve sobre el tiempo de conducción y un enlace a Google Maps con las mismas coordenadas. La estimación no incorpora tráfico en directo ni espera de disponibilidad; la dirección final y la hora de visita se concretan al contactar. En Bilbao se muestra «Desplazamiento urbano según barrio», en lugar de presentar la referencia matemática de cero minutos como una llegada inmediata.

El origen del cálculo no modifica la dirección del negocio en Zalla. El navegador y el despliegue leen los datos guardados y no consultan OSRM. La metodología, las comprobaciones y la actualización manual están en [Desplazamientos desde Bilbao](bilbao-routes.md).

### Fuentes de los datos

- [IGN, datos geográficos del Atlas Nacional de España](https://www.ign.es/web/ign/portal/ane-datos-geograficos): población y coordenadas del catálogo ya documentado en `content/municipal-geography.json`, edición **2025-10-20**. La población se conserva como dato de aquella edición.
- [Servicio de rutas de OpenStreetMap servido por FOSSGIS](https://routing.openstreetmap.de/): proveedor utilizado para las consultas de carretera.
- [OSRM, Table service](https://project-osrm.org/docs/v5.24.0/api/#table-service): interfaz del servicio de matrices de distancia y duración.
- [Atribución de OpenStreetMap](https://www.openstreetmap.org/copyright): la atribución permanece accesible junto a los recorridos de las fichas.

El JSON de rutas guarda las URLs de consulta, fechas, huellas SHA-256 y coordenadas ajustadas a la red viaria. `validateBilbaoRoutes()` comprueba que todos los códigos y coordenadas coincidan con el inventario municipal.

## Calidad del contenido y contacto

Las diez guías conservan la información específica de instalación y reparación. Se han afinado los síntomas de TDT, audio, llamada, imagen y apertura; los datos que debe reunir una comunidad; y los equipos, trabajos y comprobaciones que conviene identificar en un presupuesto.

Las prioridades de servicios proceden de perfiles locales revisados. Cuando no existe ese perfil, se desarrollan primero TDT, porteros y videoporteros y se conserva el acceso al catálogo completo. Se elimina la elección anterior basada en el hash del nombre del pueblo.

Las referencias de calles, núcleos y códigos postales se mantienen donde están documentadas. Para los demás municipios se solicita la dirección precisa. Las fotografías y trabajos existentes mantienen su contexto; esta recuperación no atribuye una instalación nueva a cada municipio.

El contacto conserva `670 042 626` y destaca la preferencia por dejar un mensaje en WhatsApp. Las guías preparan un borrador editable con campos adecuados al servicio; el visitante completa y envía su consulta.

## Carga de página

El mapa de cobertura se guarda en `assets/cobertura-provincias.svg` y se reutiliza mediante una imagen con dimensiones explícitas y carga diferida. Los enlaces provinciales permanecen junto al mapa. El directorio municipal se comparte en `assets/municipios-consulta.json`; el formulario de portada y el buscador lo cargan cuando corresponde.

En el paquete comprobado, el HTML de portada pasa de **340.536 a 108.561 bytes** después de la externalización y del resto de ajustes finales. Son tamaños del HTML sin comprimir; no constituyen una medición de Core Web Vitals. Se retiran las estrellas decorativas para evitar que se interpreten como valoraciones de clientes.

## Inventario CSV

[cobertura-municipal.csv](cobertura-municipal.csv) se regenera desde las asignaciones del manifiesto final y los datos de rutas. Mantiene las ocho columnas anteriores y añade tres campos para el trayecto desde Bilbao.

| Campo | Interpretación vigente |
| --- | --- |
| `codigo_ine` | Código municipal conservado, incluidos sus ceros iniciales. |
| `municipio`, `provincia` | Identidad del inventario histórico. |
| `poblacion_catalogo` | Población de la edición geográfica documentada. |
| `url_anterior`, `pagina_de_cobertura`, `destino_buscador` | Coinciden en la URL propia de cada municipio. |
| `distancia_aproximada_km` | Distancia de la antigua asignación entre municipio y ficha de cobertura. Ahora es cero en todas las filas porque cada municipio tiene su propia ficha; no representa el recorrido desde Bilbao. |
| `km_carretera_desde_bilbao` | Kilómetros redondeados del recorrido de carretera. |
| `minutos_conduccion_desde_bilbao` | Minutos redondeados de conducción sin tráfico en directo. |
| `alcance_trayecto` | Referencia municipal o desplazamiento urbano según barrio para Bilbao. |

La fila de Bilbao conserva los ceros de su referencia de origen en los campos numéricos y explica su alcance urbano. La interfaz utiliza la etiqueta descrita anteriormente.

## Validación y publicación

`npm run build:production` genera el paquete completo y ejecuta los controles de estructura, SEO, contenido, cobertura y recuperación. La auditoría final ha comprobado las 2.007 fichas y sus canonicals, la ausencia de redirecciones entre municipios, las 2.032 URLs de los sitemaps, los recorridos visibles, los directorios y los enlaces contextuales.

La revisión pública se ejecuta después del despliegue con `npm run audit:live`. Contrasta los assets, los manifiestos y los sitemaps con el paquete construido y prueba localidades recuperadas en todas las provincias, prioridades y alias. La opción `--all-towns` permite solicitar expresamente el recorrido HTTP de las 2.007 fichas.

El sitemap principal permanece en [https://antenaszalla.com/sitemap.xml](https://antenaszalla.com/sitemap.xml). Su envío a Search Console y el seguimiento de indexación se realizan por separado. Estas comprobaciones acreditan la recuperación técnica y de navegación; el posicionamiento se evalúa después del rastreo de Google. No se incorporan exportaciones ni datos privados de Search Console a esta documentación.

`content/recovery-release.json` registra la revisión editorial del 27 de noviembre. Los `lastmod` de las páginas afectadas reflejan esa revisión; una reconstrucción o una actualización de titulares sindicados no adelanta por sí sola esa fecha.
