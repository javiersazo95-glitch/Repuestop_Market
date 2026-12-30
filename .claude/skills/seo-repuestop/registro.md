# Registro de revisiones y cambios

Una entrada por revisión o cambio, la más nueva arriba.

## 29-dic-2026 · Arreglos rápidos: velocidad, título en celular y textos (en `dev`, falta publicar en producción)

- Logos del encabezado, pie y ayuda en `.webp`: de 433 a unos 40 KB. Los `.png` quedan para los PDF. `cat_motor.jpg`: de 243 a 115 KB.
- Caché en `vercel.json`: `/assets/` un año, imágenes un día. Un archivo que falta en `/assets/` ahora responde 404.
- Ese 404 no se guarda (`api/archivo-inexistente.js`). Con la primera versión (`901653d`) quedaba guardado un año, y volver a un
  deploy anterior podía dejar a alguien sin el sitio.
- `/repuestos` en celular tiene H1: «Catálogo de repuestos».
- Textos elegidos por el usuario: «Encárgalo a las tiendas», «Despacho o retiro, según la tienda», «Sin crear cuenta», «Solo pagas el
  repuesto y su envío», «encárgalo a las tiendas», «te ayuda a buscarlo» y «Pagas seguro con Flow» (ficha y carrito).

Medido en local, portada, 390 px, 1,6 Mbps, 150 ms y procesador 4 veces más lento (no comparable con los 7,3 s de producción):

| | Antes | Después |
|---|---|---|
| Contenido principal, 1.ª visita | 6,1 a 7,5 s | 6,2 a 6,6 s |
| Contenido principal, 2.ª visita | 4,4 s | 2,3 s |
| Logo visible, 1.ª visita | 8,8 s | 6,0 s |
| Peso total sin límite de red | 2,0 MB | 1,5 MB |

La primera visita casi no cambia: el contenido principal es un texto que espera al código (unos 400 KB) y a los estilos (unos 200 KB).
Para bajarla hay que reducir eso o entregar texto en el HTML.

La caché real se comprueba en `dev-repuestop` con `curl -I`, después de cada cambio a `vercel.json`.

## 30-dic-2026 · Buscador: pieza y auto (en `dev`, falta publicar en producción)

Fallas anteriores, también en producción. «amortiguador yaris» y Enter pasa de 0 a 2 resultados; «kia» desde el catálogo, de 111
amortiguadores de cualquier marca a 2 de Kia Cerato.

- Con pieza y modelo se filtra solo por el modelo: la marca que adivina el servidor puede errar («206» → Kenbo 206).
- El auto escrito manda sobre el que la persona tenía elegido; si es el mismo, se conserva el elegido.
- Se espera la sugerencia hasta 3 s (antes 0,7 s: en conexión lenta daba 0). Vale para las dos cajas de búsqueda.
- Una búsqueda nueva ya no queda dentro de la categoría que dejó la anterior.

Comprobado en local con el catálogo de producción: 61 búsquedas en celular y computador, y 12 con red normal, lenta y muy lenta.

## 30-dic-2026 · Punto de partida en Search Console (solo lectura, antes de publicar)

Propiedad `https://repuestop.cl/`, con la cuenta de Google de RepuesTop. Últimos 3 meses (29-sep a 28-dic) salvo donde se indica.

| Dato | Valor |
|---|---|
| Clics / impresiones / posición media | 75 / 415 / 27,4 |
| Clics de la búsqueda «repuestop» | 69 de 75 (147 impresiones, posición 2,4) |
| Búsquedas distintas | 49; las de una pieza salen en posición 30 a 95, con 0 clics |
| Páginas indexadas / sin indexar (24-dic) | 62 / 598 |
| Motivo principal | 593 «Descubierta: actualmente sin indexar»: Google las conoce y no las ha visitado |
| Con `noindex` | 4 fichas, visitadas entre el 25 y el 27-nov |
| Sitemaps | 639 y 17 direcciones, ambos correctos |
| Visitas del robot | 1.890 solicitudes: 79 % JavaScript, 7 % páginas. 53 ms de respuesta, sin problemas |
| Productos con ficha enriquecida | 0 |
| Acciones manuales | Ninguna |
| Velocidad real (Core Web Vitals) | Sin datos suficientes |

Comparar con estos números cuatro semanas después de publicar.

## 30-dic-2026 · Recorrido de flujos antes de publicar

La versión anterior (`36e6bed`) y la de `dev` (`eea1b63`) se recorrieron con los mismos pasos en Chrome, sin enviar nada al servidor.

- Menú, buscador, filtros, orden, páginas, ficha y volver, carrito, tiendas, pie y auto elegido: funcionan en `dev`.
- 72 cargas de páginas públicas (36 en celular y 36 en computador) y 147 secciones de cuenta (comprador, tienda y taller, con sesión
  simulada): sin pantallas de error.
- No se probó: pagar, publicar ni guardar datos, ni una cuenta con datos reales.
- Con las cuentas de prueba de `dev` (comprador, tienda y taller): 49 de 49 secciones en cada una; catálogo dentro de la cuenta, carrito
  y paso de pago (sin pagar) funcionan.
- **Antes de publicar:** el servidor de producción responde 400 o 404 a rutas que la web de `dev` ya usa (`/tiendas/portada`,
  `/tiendas/{id}/sobre`, `/config/planes`, `/reels/...`). Va primero el servidor y después la web.

## 30-dic-2026 · Corrección: el catálogo de la cuenta y de las tiendas reescribía su dirección sin parar

Lo introdujo `e607c85` (solo en `dev`, nunca en producción). Al filtrar o pasar de página en `/perfil/repuestos` o en una tienda, la
dirección se escribía unas 200 veces hasta que el navegador la bloqueaba: se perdían la página elegida y el toque siguiente.
Ahora se escribe una vez por cambio. Comprobado en local con sesión simulada: cuenta, tienda y catálogo público.

## 29-dic-2026 · Páginas por categoría y por pieza (en `dev`, falta publicar en producción)

Hecho sobre `dev` en `36e6bed`. El usuario aprobó los 30 textos y la subida a `dev` el 29-dic. Sale con el resto de `dev`.

- 15 categorías y 15 piezas con dirección, título, descripción, H1 y texto propios. Reúnen 601 de los 634 repuestos.
- Sitemap: de 17 a 47 páginas. `robots.txt` abre `/repuestos/categoria/` y cierra cualquier dirección con parámetros.
- Páginas de resultados con dirección propia: `/repuestos/categoria/frenos/pagina/2`. Usan enlaces, no botones.
- `/repuestos` pasa de 0 a 30 enlaces a categorías y piezas; cada una enlaza a sus fichas. El pie ya no apunta a
  direcciones cerradas. El menú usa enlaces.
- `/repuestos?categoria=frenos` lleva sola a la página fija; con filtros o búsqueda sigue en `/repuestos?...`.
- Título de la ficha con la marca del auto: cambia en 233 de 634. La dirección y el H1 de la ficha no cambian.
- Una página que se queda sin repuestos pide no guardarse; un fallo del servidor no.
- Al entrar por una categoría ya no aparece por un instante «No encontramos piezas» mientras carga.

Comprobado con el sitio compilado en local y datos públicos de producción: las 30 páginas en 390 px; navegación, filtros,
orden, búsqueda y «atrás» en celular y escritorio; menú con las mismas medidas que `dev`; categoría vacía y servidor
caído simulados. Lint 0 errores y sin avisos nuevos; build y tipos bien.

Comprobado en `dev-repuestop` el 29-dic, tras subir `e607c85`: las 30 páginas responden 200 con título y canonical
propios sin JavaScript, el sitio de pruebas sigue con noindex y una ficha inexistente da 404. Con JavaScript, en celular,
funcionan la página 2 y los enlaces entre categorías y piezas.

Sin comprobar: el catálogo dentro de «Mi perfil» (pide sesión) y la prueba de resultados enriquecidos.

Medir después de publicar: páginas indexadas y búsquedas en Search Console, y `site:repuestop.cl/repuestos/categoria`.

Sigue pendiente de la revisión: el cuerpo vacío sin JavaScript y el peso del código en la primera visita.

## 29-dic-2026 · Primera revisión (solo lectura, sin cambios al sitio)

Producción: `main` en `2125945` (17-dic). `dev` en `36e6bed` (29-dic).
Muestra: 8 páginas fijas de 17, 7 fichas de repuesto y 3 de tienda. Los totales del catálogo salen de la lista
pública de productos (7 consultas).

### Bien

- Las 18 páginas de la muestra responden 200 con título, descripción y canonical propios sin JavaScript.
- Sitemaps: 17 páginas fijas; 634 repuestos y 5 tiendas en el del catálogo. La primera lectura de este tardó
  5 s; con caché, 0,3 s.
- `robots.txt` es el mismo en producción y en `dev`. `www`, `http` y el dominio de Vercel redirigen.
- Una ficha inexistente responde 404. Una dirección cualquiera inexistente responde 200, pero con noindex.
- El sitio de `dev` responde con `noindex, nofollow`.
- `Product` aparece solo donde hay foto propia y precio, como se decidió en noviembre.
- Ninguna imagen de la muestra carece del atributo de texto alternativo.

### Por mejorar

| # | Qué | Dato visto | Estado en `dev` |
|---|---|---|---|
| 1 | No hay páginas por categoría para Google | `/repuestos` tiene 0 enlaces a fichas; las categorías son `/repuestos?categoria=…`, cerradas en robots; la paginación son botones | Igual |
| 2 | Pocos caminos a las fichas | Portada: 4 fichas. Tienda San Agustín: 12 de 484, página 1 de 41. El resto depende del sitemap y de «relacionados» | Igual (paginación con botones) |
| 3 | El cuerpo llega vacío sin JavaScript | 18 de 18 páginas de la muestra | Igual |
| 4 | Fichas sin foto propia o sin precio | De 634: 229 con foto propia, 157 con precio, 102 con ambas | No es código: depende de las tiendas |
| 5 | Carga lenta en celular | Contenido principal en 7,3 s (portada y ficha) | Sin medir |
| 6 | Archivos sin caché duradera | `/assets/*` y los logos responden `max-age=0, must-revalidate` | Igual (`vercel.json` no cambia) |
| 7 | Logos pesados | `repuestop_icon.png` 276 KB y `repuestop_wordmark.png` 166 KB en cada página | Igual |
| 8 | Catálogo sin H1 | `/repuestos`, en escritorio y celular | Corregido solo en escritorio |
| 9 | Título de tienda sin comuna ni rubro | «REAL REPUESTOS \| RepuesTop» | Corregido, sin publicar (`storeTitle`) |
| 10 | Textos fuera de la ficha de oferta | Descripción de `/repuestos-por-patente`: «Gratis»; portada: «Nosotros lo conseguimos»; pie: «Entregas rápidas» | Igual |

Fotos y precio por tienda (total / con foto propia / con precio): San Agustín 484 / 130 / 39; Amortiguadores y Tren
Delantero 112 / 62 / 112; Saldías 24 / 24 / 0; Mave 8 / 8 / 0; Real Repuestos 6 / 5 / 6.

Velocidad: Chrome sin ventana, 390 px, red de 1,6 Mbps con 150 ms de espera y procesador 4 veces más lento, sin
caché. Dos pasadas en portada y ficha, una en catálogo. No es una nota de PageSpeed (su API respondió 429).

| Página | Primer contenido | Contenido principal | Saltos (CLS) | Peso |
|---|---|---|---|---|
| Portada | 5,4–5,5 s | 7,3 s | 0,01 | 1,8–2,1 MB |
| Ficha 1616 | 4,1–4,2 s | 7,3–7,4 s | 0,03 | 1,7–2,0 MB |
| Catálogo | 3,8 s | 3,8 s | 0,01 | 1,8 MB |

### Sin comprobar

- Páginas indexadas, búsquedas, clics y posiciones: requieren Search Console. El archivo de verificación está en
  `public/` y los commits de noviembre citan avisos de ahí; falta que el usuario confirme el acceso.
- Validación en la prueba de resultados enriquecidos de Google.

### Pendiente de decidir

- Qué mejora se hace primero.
- Al publicar `dev`, el pie enlazará a `/beneficios/tiendas` y `/beneficios/talleres`, que no están en
  `seoPages.js` ni en `robots.txt`: Google no podrá leerlas. Decidir si se abren.

### Pedidos a otros repositorios

- Ninguno por ahora.
