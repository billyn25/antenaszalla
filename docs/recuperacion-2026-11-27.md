# Recuperación completa de municipios — 27 de noviembre de 2026

## Estado de esta versión

Revisión editorial vigente: **`20261127-limpieza`**. Conserva la recuperación
municipal y simplifica la presentación de noticias, canales, previsión y datos
locales. Las fuentes y la metodología se mantienen en los datos y en esta
documentación técnica.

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
| Fichas con noticias fechadas en el HTML inicial | 2.007 |
| Fichas con previsión municipal de AEMET | 2.007 |
| Páginas municipales y provinciales con canales contrastados | 2.018 |
| Enlaces contextuales entre localidades | 10.042 |
| Fichas con referencias postales documentadas | 261 |

Los recuentos proceden de `dist/coverage-manifest.json`, `dist/public-seo-manifest.json`, `dist/local-area-manifest.json` y de la auditoría del resultado final. El archivo `dist/recovery-manifest.json` identifica la revisión de la interfaz y de los recorridos.

## Cobertura y enlaces

La política de `scripts/municipal-coverage.mjs` pasa a `all-municipalities`. Todas las localidades reciben su propia página con independencia de la población y de la distancia a una ciudad próxima. Las prioridades anteriores permanecen como referencias editoriales y ya no determinan qué municipio puede tener ficha.

Cada índice provincial enlaza con todos sus municipios y muestra su trayecto desde Bilbao. El buscador de portada utiliza el mismo inventario completo. Las fichas incluyen entre cinco y seis localidades cercanas, ordenadas por proximidad entre coordenadas, y un enlace al directorio provincial. Se comprueba que cada ficha recibe al menos un enlace desde otra localidad. Los enlaces del bloque final de portada utilizan la URL municipal sin `#comprobaciones-tdt-locales`, por lo que abren la cabecera de cada ficha.

Las cifras junto a los pueblos cercanos corresponden al recorrido **desde Bilbao**. El texto que acompaña a los enlaces identifica este origen para que no se interpreten como distancias desde la localidad abierta.

Se mantiene la resolución de Getaria en `/antenas-guipuzcoa/getaria`, incluidos los alias de Guetaria y Gipuzkoa, y la de Lekeitio en `/antenas-bizkaia/lekeitio`. La auditoría revisa la normalización de la barra final de Netlify para evitar bucles. Los 301 de variantes históricas siguen existiendo; el recuento de cero se refiere a municipios enviados a otro municipio.

El [documento de consolidación del 13 de noviembre](consolidacion-municipal.md) se conserva como registro histórico. Su política de selección por población y agrupación en otra localidad queda sustituida por esta recuperación.

## Distancias y tiempo de conducción

`content/bilbao-routes.json` contiene los 2.007 recorridos completos, obtenidos el 27 de noviembre de 2026. El origen es el punto municipal de Bilbao del inventario del proyecto: latitud `43.264219`, longitud `-2.923459`. El destino utiliza el punto de referencia del municipio correspondiente.

La distancia procede de un itinerario por carretera calculado con el perfil de coche de OSRM. Los kilómetros se redondean a enteros y el tiempo al múltiplo de cinco minutos más próximo; metros y segundos originales se conservan en los datos. No se utiliza una conversión desde distancia aérea. El inventario no contiene rutas pendientes ni resultados de sustitución mediante `fallback_speed`.

Cada ficha muestra la cifra dentro del HTML inicial, la nota breve «Trayecto aproximado en coche.» y un enlace a Google Maps con las mismas coordenadas. La estimación no incorpora tráfico en directo ni espera de disponibilidad; la dirección final y la hora de visita se concretan al contactar. En Bilbao se muestra «Desplazamiento urbano según barrio», en lugar de presentar la referencia matemática de cero minutos como una llegada inmediata.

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

Las referencias de calles, núcleos y códigos postales se mantienen donde están documentadas. Para los demás municipios se solicita la dirección precisa. La limpieza retira los desplegables y pies visibles de fuentes geográficas; sus referencias permanecen en los JSON del proyecto. Las fotografías y trabajos existentes mantienen su contexto; esta recuperación no atribuye una instalación nueva a cada municipio.

Las fichas municipales conservan las diez tarjetas de servicio, con un resumen breve y su enlace a la guía completa. Se retiran las rotaciones de síntomas, marcas y explicaciones que solo dependían del nombre del municipio. Los apartados de recepción describen qué comprobar y qué información enviar, sin presentar como incidencia local algo que no se ha documentado. Los textos de SAT-TDT y Starlink distinguen televisión e internet y conservan sus condiciones de acceso e instalación.

El contacto conserva `670 042 626` y destaca la preferencia por dejar un mensaje en WhatsApp. Las guías preparan un borrador editable con campos adecuados al servicio; el visitante completa y envía su consulta.

## Canales reales por provincia, La Séptima y UHD

`content/tdt-regional.json` recoge la oferta nacional y regional contrastada el 27 de noviembre de 2026, con fuentes oficiales y notas de alcance. La sección `#canales-tdt-provincia` aparece en las 2.007 fichas y en los once directorios provinciales. Un acceso directo junto al recorrido desde Bilbao permite llegar a ella.

La tabla nacional distingue los siete múltiples: RGE1, RGE2 y MPE1 a MPE5. La Séptima figura en MPE5 en HD; RGE2 reúne La 1 UHD, La 2 UHD, Antena 3 UHD y Telecinco UHD con transmisión DVB-T2. La tabla se apoya en la [información de cobertura del Ministerio](https://television.digital.gob.es/television-digital/tdt/consulta-la-cobertura-tdt-de-tu-localidad), su [guía de resintonización](https://television.digital.gob.es/atencion-a-la-ciudadania/notas-prensa/tdt/guia-facil-para-la-resintonizacion-de-la-tdt--todos-los-cambios-) y la [resolución de reorganización publicada en el BOE](https://www.boe.es/buscar/doc.php?id=BOE-A-2026-16750).

La referencia regional diferencia Euskadi, Navarra, Castilla y León, Cantabria y La Rioja. En Euskadi se identifican ETB1, ETB2, ETB1 ON y ETB2 ON según la reorganización de EITB de marzo de 2026. Para Navarra se explica el alcance de ETB1 ON en las demarcaciones documentadas. Las ediciones provinciales de La 8 y el caso León/Bierzo se distinguen de La 7 de Castilla y León; La 7 Rioja no se confunde con La Séptima nacional.

La recepción exacta depende del centro emisor, la demarcación y la dirección. Por ello no se asigna una frecuencia UHF única a toda una provincia ni se promete recibir todos los canales en cada domicilio. La interfaz conserva la tabla y el enlace a la guía interna de La Séptima/UHD, sin listas externas de fuentes ni enlaces de consulta oficial. Las URLs de consulta y las notas de alcance se mantienen en `content/tdt-regional.json` y en la documentación técnica.

## Previsión municipal de AEMET

La sección `#tiempo` utiliza el código INE de cada municipio. La ficha estática muestra el título municipal y el estado «Cargando previsión…», sin enlaces externos. Cuando el bloque se aproxima a la pantalla, el cliente solicita `/api/tiempo?code=…` y muestra hasta tres días con temperatura, cielo, lluvia y viento, siempre que AEMET proporcione esos valores. La atribución es un texto breve: `© AEMET · fecha de elaboración`. Los recursos usan la versión `20261127-2`.

La función de Netlify consulta el XML público municipal de AEMET y solo admite los 2.007 códigos del inventario. Verifica identidad, fechas, tamaño y estructura. La caché dura como máximo veinte minutos y se rechazan previsiones de más de treinta y seis horas. La interfaz retira los datos al caducar. Ante una indisponibilidad muestra «Previsión no disponible.» y «Reintentar». No genera valores de sustitución.

Los intervalos de predicción se muestran en horario peninsular y se conserva la fecha de elaboración de la fuente. La previsión corresponde a la capital del municipio; este alcance queda documentado en la ficha técnica, sin repetirlo como nota en la interfaz. Los porcentajes de intervalos parciales no se presentan como probabilidad de todo el día. El bloque no necesita geolocalización del visitante, cookies ni un iframe externo.

La implementación, fuentes y comprobaciones están descritas en [Previsión municipal de AEMET](local-weather.md). Las consultas reales previas al despliegue comprobaron Zalla, León y Vitoria-Gasteiz, incluido el cero inicial de su código `01059`.

## Noticias automáticas en los 2.007 municipios

La cobertura de noticias pasa de quince localidades prioritarias al inventario completo. Cada ficha recibe una sección `#actualidad-television-local` con hasta tres titulares de televisión, cada uno enlazado a su publicación. Las tarjetas conservan fecha, medio y la indicación «vía Google Noticias» cuando corresponde. La revisión `20261127-limpieza` elimina el prefijo «Fuente:», la introducción explicativa y los enlaces duplicados a la misma noticia. No se atribuyen los cambios nacionales de televisión a sucesos ocurridos en el municipio.

El blog mantiene su colección máxima de 45 noticias y su paginación de 15. Si no hay noticias disponibles, presenta un estado breve; la sección de cambios por satélite se omite cuando no contiene avisos. El bloque práctico conserva sus instrucciones y enlaza a la guía interna de TDT y UHD. `refresh-blog` intenta actualizar la colección compartida cada cuatro horas; la renovación al visitar el blog también se mantiene. Las noticias nuevas dependen de las publicaciones disponibles en las fuentes. `town-news-feed` ofrece una versión JSON compacta de esa misma colección de Netlify Blobs, con caché de cinco minutos, sin abrir otra recogida de noticias. Cada transformación municipal necesita una sola consulta a ese endpoint, en lugar de descargar las páginas del blog.

La selección combina el municipio, la URL de cada noticia, la fecha relativa de publicación y la diversidad de temas y medios. Se mantiene estable con la misma colección y puede renovarse cuando entran titulares nuevos. Los ámbitos regionales reconocidos filtran noticias que no corresponden al territorio; las referencias de ETB/EITB admiten también Navarra, sin afirmar que exista cobertura en cada dirección.

`content/town-news-localities.json` identifica las 2.007 rutas canónicas y sus códigos INE. Una expresión regular declara las once provincias en la función edge; la búsqueda exacta posterior impide aplicar la transformación a nombres inventados, otros tipos de página o una combinación incorrecta de provincia y municipio. Esta declaración utiliza las opciones documentadas de Netlify para [expresiones regulares y métodos](https://docs.netlify.com/build/edge-functions/declarations/) y [continuación de la respuesta ante un error](https://docs.netlify.com/build/edge-functions/optional-configuration/).

La construcción incorpora una reserva fechada en las 2.007 fichas, la hoja `assets/town-news.css` y `town-news-manifest.json`. Los marcadores quedan dentro de la sección para mantener la compatibilidad con el ordenamiento editorial. El edge sustituye exclusivamente ese bloque; un error conserva el cuerpo original completo. No se cambia la fecha editorial de los sitemaps por renovar los titulares.

Las pruebas de `town-news`, `town-news-feed` y `town-news-build` verifican el inventario completo, los límites y la variedad de selección, las fuentes y fechas admitidas, la preservación de trabajos y metadatos, los errores de consulta y el paso por la organización editorial existente. Las pruebas del blog, la caché, la función programada y la sindicación siguen comprobando el comportamiento compartido.

## Carga de página

El mapa de cobertura se guarda en `assets/cobertura-provincias.svg` y se reutiliza mediante una imagen con dimensiones explícitas y carga diferida. Los enlaces provinciales permanecen junto al mapa. El directorio municipal se comparte en `assets/municipios-consulta.json`; el formulario de portada y el buscador lo cargan cuando corresponde.

En la ampliación anterior a la limpieza visual, el HTML de portada pasó de **340.536 a 108.570 bytes** después de la externalización y del resto de ajustes finales. Esta medición histórica no representa el tamaño del paquete de limpieza, que se comprueba en su manifiesto de construcción. Son tamaños del HTML sin comprimir; no constituyen una medición de Core Web Vitals. Se retiran las estrellas decorativas para evitar que se interpreten como valoraciones de clientes.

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

`content/recovery-release.json` registra la revisión editorial `20261127-limpieza`, del 27 de noviembre. Los `lastmod` de las páginas afectadas reflejan esa revisión; una reconstrucción o una actualización de titulares sindicados no adelanta por sí sola esa fecha.
