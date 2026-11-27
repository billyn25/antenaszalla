# Antenas Zalla

## Cobertura vigente — recuperación del 27 de noviembre de 2026

La rama de producción es `rapid-base-zalla`; `main` conserva un prototipo anterior. Esta versión genera **2.007 fichas municipales propias en 11 provincias**, **0 redirecciones de un municipio a otro** y **2.032 URLs indexables**, repartidas en **12 sitemaps**: uno general y once provinciales.

Cada municipio conserva su URL canónica, enlaza con su provincia y con las localidades próximas, y muestra el recorrido por carretera desde Bilbao. Los directorios provinciales y el buscador de portada permiten acceder a todas las fichas. Se mantienen los alias históricos de nombres, mayúsculas y extensiones; estos alias conducen a la ficha del mismo municipio.

La revisión editorial `20261127-limpieza` simplifica los textos visibles, retira listas externas de fuentes y conserva los datos, servicios y atribuciones breves. Los enlaces del bloque final de portada abren la cabecera de la ficha municipal, sin el fragmento `#comprobaciones-tdt-locales`.

| Provincia | Fichas municipales |
| --- | ---: |
| Álava | 51 |
| Bizkaia | 113 |
| Burgos | 371 |
| Cantabria | 102 |
| Gipuzkoa | 88 |
| La Rioja | 174 |
| León | 211 |
| Navarra | 272 |
| Palencia | 191 |
| Segovia | 209 |
| Valladolid | 225 |
| **Total** | **2.007** |

Consulta el [alcance y la validación de la recuperación](docs/recuperacion-2026-11-27.md), el [inventario completo por municipio](docs/cobertura-municipal.csv) y el [registro histórico de la política de agrupación, sustituida el 27 de noviembre](docs/consolidacion-municipal.md).

## Recorridos desde Bilbao

Las **2.007 rutas** se calculan por carretera con OSRM sobre datos de OpenStreetMap y se conservan en `content/bilbao-routes.json`. El origen es el punto municipal de referencia de Bilbao, con coordenadas del inventario IGN; el destino es el punto de referencia del municipio. El cálculo no identifica una oficina ni la ubicación del técnico.

Se muestran kilómetros enteros y minutos de conducción redondeados a cinco minutos. Son estimaciones sin tráfico en directo; la hora de visita y el desplazamiento a la dirección concreta se acuerdan al contactar. En Bilbao se muestra «Desplazamiento urbano según barrio». Cada ficha enlaza con Google Maps para consultar el trayecto con el mismo origen y ajustar la dirección. El negocio y su dirección de Zalla se mantienen separados del origen de estos cálculos.

Los datos son estáticos: ni las visitas ni los despliegues consultan el motor de rutas. Véase [fuente, límites y actualización manual](docs/bilbao-routes.md).

## Contenido y navegación

- Diagnóstico por síntomas para antenas TDT, porteros, videoporteros y comunidades.
- Diez guías de servicios, con preparación del aviso y del presupuesto. Las prioridades locales proceden de perfiles revisados; el resto destaca TDT, porteros y videoporteros.
- Tarjetas municipales resumidas con enlaces a las guías; se retiran las variaciones artificiales de síntomas y marcas basadas en el nombre del pueblo.
- Canales nacionales y autonómicos contrastados por provincia, incluidos La Séptima en MPE5 y los canales UHD de RGE2. Las frecuencias físicas y la recepción se consultan por dirección, sin atribuir una frecuencia única a toda la provincia.
- Noticias fechadas y previsión de AEMET en cada ficha, con accesos directos junto al trayecto desde Bilbao.
- Entre cinco y seis localidades cercanas por ficha, ordenadas por proximidad geográfica. Las cifras que acompañan a esos enlaces son recorridos desde Bilbao, no distancias desde el pueblo consultado.
- Referencias de calles, núcleos y códigos postales donde están documentadas. Las demás fichas piden la dirección exacta, sin crear referencias locales ficticias.
- Preferencia por dejar mensaje en WhatsApp, con el teléfono vigente `670 042 626`.
- Buscador municipal y mapa de cobertura compartidos como archivos, para evitar repetir sus datos completos en cada HTML.

Getaria conserva `/antenas-guipuzcoa/getaria`, incluidas las redirecciones directas desde Guetaria y otras variantes históricas. Lekeitio conserva `/antenas-bizkaia/lekeitio`. La política `all-municipalities` de `scripts/municipal-coverage.mjs` mantiene todas las localidades con independencia de su población o de la distancia a otro municipio.

## Canales por provincia y previsión municipal

`content/tdt-regional.json` conserva la revisión, las fuentes y las notas de alcance de la tabla nacional de múltiples y de la oferta regional. Las 2.007 fichas y los once directorios provinciales muestran el bloque `#canales-tdt-provincia`. La interfaz mantiene la tabla, los canales regionales y el enlace a la guía interna de TDT y UHD; las listas externas de fuentes y los enlaces de consulta oficial permanecen en los datos y en la documentación técnica, fuera del bloque visible.

El bloque `#tiempo` consulta la predicción municipal de AEMET mediante `/api/tiempo?code=…`, con el código INE del inventario. Muestra hasta tres días, sus intervalos y una atribución breve en texto: `© AEMET · fecha de elaboración`, sin enlaces externos. Se carga al aproximarse a la pantalla; la función valida los datos y los guarda un máximo de veinte minutos. Los valores caducados se retiran. Si falla la consulta, aparece «Previsión no disponible.» y el botón «Reintentar». Los recursos meteorológicos usan la versión `20261127-2`. Véase [la documentación meteorológica](docs/local-weather.md).

## Construcción y comprobación

```sh
npm run build:production
```

El comando genera las páginas, los aliases, el directorio, las rutas visibles y los sitemaps, y ejecuta las auditorías finales. El resultado se publica desde `dist`, según `netlify.toml`. Los manifiestos de cobertura, SEO y recuperación permiten comprobar el inventario final.

Después del despliegue:

```sh
npm run audit:live
```

La auditoría pública compara assets, manifiestos y sitemaps con la versión construida y comprueba por HTTP una muestra de localidades recuperadas, prioridades y aliases. Para una revisión completa deliberada de las fichas puede ejecutarse `node scripts/audit-live-seo.mjs --all-towns`.

El sitemap principal es [https://antenaszalla.com/sitemap.xml](https://antenaszalla.com/sitemap.xml). Su publicación no equivale a enviarlo a Search Console ni a confirmar indexación o recuperación de posiciones. El campo `lastmod` procede de la revisión editorial declarada en `content/recovery-release.json`; no avanza solo porque se reconstruya la web o cambien los titulares sindicados.

## Actualización automática del blog y de las fichas municipales

`/blog/` entrega los titulares, fechas, fuentes y enlaces dentro del HTML inicial. La selección reúne noticias de TDT, UHD, recepción por satélite y cambios de canales; utiliza Mundoplus, SatCesc, UHD Spain, SES, los portales oficiales de Televisión Digital y los avisos de KingOfSat. Cada noticia conserva la fecha declarada por su fuente.

Cuando no se puede consultar una fuente directa, el recopilador puede utilizar titulares sindicados publicados en el RSS público de Google Noticias. Se valida el medio, la fecha, el enlace y el tema. Esos avisos muestran «vía Google Noticias» y mantienen su enlace de Google; no se intenta resolver el destino ni recuperar el cuerpo de artículos bloqueados. Los avisos directos tienen preferencia si aparece la misma noticia por ambas vías.

La función programada `refresh-blog` intenta renovar la colección cada cuatro horas, en el minuto 17, sin depender de las visitas. Las visitas al blog también renuevan la colección cuando vence la caché de cinco minutos: la función responde con la última selección disponible y continúa la recogida mediante `context.waitUntil()`. Netlify Blobs conserva la colección válida entre instancias y despliegues. Los plazos de consulta permiten responder a fuentes que tardan más de los antiguos 3–6 segundos; el lector recibe la selección guardada mientras se completa la renovación.

Si falla alguna fuente, se conservan las entradas válidas disponibles; las cabeceras HTTP identifican cuándo se utiliza una reserva. Un intento fallido no cambia la fecha de las noticias ni convierte en reciente la colección anterior. Las respuestas pendientes de actualización usan una caché más breve para que una recogida completada pueda verse pronto.

Hay 15 noticias por página y un máximo de 45. Las continuaciones usan `/blog/pagina/2/` y `/blog/pagina/3/` cuando hay suficientes entradas. El contenido nuevo depende de lo que publiquen las fuentes; no se genera una URL de artículo propio por cada titular. La guía editorial de La Séptima y TDT UHD se revisa y publica aparte.

Las **2.007 fichas municipales** incluyen hasta tres titulares en `#actualidad-television-local`, con fecha y enlace a su fuente. Cada ficha lleva una reserva dentro del HTML estático. La función `town-news` la renueva antes de entregar el HTML, con la misma respuesta para visitantes y buscadores. La elección es estable para un pueblo y una colección determinada, combina recepción/TDT, canales y satélite, y puede cambiar cuando llegan noticias nuevas. Los titulares regionales reconocidos se limitan a los territorios correspondientes. Las tarjetas muestran el titular enlazado, la fecha y el medio, sin el prefijo «Fuente:» ni una introducción explicativa. Se mantiene «vía Google Noticias» cuando corresponde. La versión municipal es `20261127-limpieza`.

El endpoint compacto `/api/noticias-television` solo lee la colección ya guardada del blog; no vuelve a consultar los medios por cada pueblo. Comparte hasta 45 titulares con sus fuentes y fechas, y utiliza una caché de cinco minutos, o de treinta segundos cuando recurre a la reserva. La declaración edge usa una expresión regular de las once provincias y comprueba después el código INE y la ruta exacta en `content/town-news-localities.json`. Las páginas ajenas a ese inventario no se transforman.

El blog conserva un único enlace por titular y omite la sección de cambios por satélite cuando no hay avisos. Si la colección está vacía, muestra «No hay noticias disponibles por el momento.». El bloque práctico enlaza a la guía interna de TDT y UHD.

Si no hay datos utilizables o falla la consulta, permanece la ficha estática completa. El reemplazo solo modifica la sección de noticias; conserva los trabajos, fotografías, datos de contacto, canonical y resto del contenido. La rotación de titulares no cambia el `lastmod` de los sitemaps. El proceso de construcción comprueba las 2.007 reservas y publica `town-news-manifest.json` y la hoja compartida `assets/town-news.css`.
