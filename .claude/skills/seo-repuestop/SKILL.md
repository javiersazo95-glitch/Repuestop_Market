---
name: seo-repuestop
description: Revisa y mejora cómo aparece repuestop.cl en Google (títulos, descripciones, sitemaps, robots, datos estructurados, enlaces, contenido, fotos y velocidad). Úsala cuando el usuario pida una revisión de SEO, pregunte por qué una página, un repuesto o una tienda no sale en Google, quiera abrir una página nueva al buscador, cambie textos públicos o rutas de este repositorio, o traiga un aviso o datos de Search Console.
---

# SEO de repuestop.cl

Antes de empezar lee `aprendizajes.md` (decisiones y correcciones) y la última entrada de `registro.md`
(para comparar). Al terminar, anota en ambos lo que corresponda.

Responde en español simple: el equipo no conoce los términos de SEO. Di qué pasa, qué se gana y qué cuesta.

## Dónde vive cada cosa

| Qué | Dónde |
|---|---|
| Título, descripción y canonical de las páginas fijas, y `/sitemap.xml` | `src/routes/seoPages.js` (lista) + plugin `paginasIndexables` de `vite.config.js` (escribe un HTML por ruta al compilar) |
| Portada: título, descripción, organización | `index.html`; el título debe ser igual a `BASE_TITLE` de `src/routes/site.js` |
| Páginas por categoría y por pieza (`/repuestos/categoria/...`): lista y textos | `src/data/catalogPages.js`; se ven con `CatalogPage.jsx` y `CatalogPageBlocks.jsx` |
| Fichas de repuesto y tienda: textos y datos para Google | `src/routes/pageSeoData.js` (`productSeo`, `productTitle`, `storeSeo`, `storeTitle`, `catalogPageSeo`) |
| Quién escribe eso en el HTML antes del JavaScript | `api/ficha.js` (función de Vercel) |
| Quién lo escribe al navegar dentro de la web | `src/routes/pageSeo.js` (`usePageSeo`) |
| «No guardar esta página» (noindex) | `useNoIndex` y `useNoIndexWhen` en `src/routes/useDocumentTitle.js` |
| Qué puede leer Google | `public/robots.txt`: todo cerrado salvo lo listado |
| Rutas, redirecciones y noindex del sitio de `dev` | `vercel.json` |
| `/sitemap-catalogo.xml` (fichas) | Otro repositorio, solo lectura: `C:/ProyectoRepuestop/repuestop`, `SeoController.java` y `SitemapCatalogoService.java`. Un cambio ahí se anota como pedido en `registro.md` |

Abrir una página fija nueva pide tres cambios juntos: `seoPages.js`, `vercel.json` y `robots.txt`. El build se
corta si falta el de `vercel.json`, pero **no avisa** si falta el de `robots.txt`.

Abrir una categoría o una pieza es más corto: se agrega a `catalogPages.js` y a su línea de `vercel.json`. Robots, sitemap
y enlaces salen solos. Mínimo: 10 repuestos publicados. La cantidad por categoría está en
`https://api.repuestop.cl/api/v1/inventario/productos/resumen-categorias`; por pieza hay que contar la lista pública.

## Pasos de una revisión

Solo lectura, sobre https://repuestop.cl, con pausas y una muestra de unas 10 fichas. Nunca un rastreo masivo.

1. **Técnica.** Estado de las páginas de `seoPages.js`, `robots.txt` y los dos sitemaps; redirección de `www` y
   de `http`; 404 en una ficha inventada (`/repuestos/99999999-x`); `x-robots-tag: noindex` en `dev-repuestop`.
2. **Lo que llega sin JavaScript** (`curl`): título, descripción, canonical, datos estructurados y si el cuerpo
   trae texto.
3. **Lo que se ve con JavaScript**, primero en celular, que es la versión que Google revisa: un solo H1, enlaces
   `<a href>` a fichas y tiendas, imágenes con texto alternativo.
4. **Contenido.** Cuántas fichas tienen foto propia y precio, títulos repetidos, y textos públicos contra la
   ficha de oferta (ver reglas).
5. **Datos para Google.** `Product` solo con foto propia y con precio u opiniones; tiendas como `AutoPartsStore`.
   Se valida pegando la dirección en la prueba de resultados enriquecidos de Google.
6. **Velocidad.** https://pagespeed.web.dev en portada, catálogo y una ficha, en celular. Su API sin clave suele
   responder 429. Anota las condiciones de la medición o no se podrá comparar.
7. **Comparar con `dev`** (`git diff origin/main origin/dev -- <archivos>`): puede estar corregido y sin publicar.
8. **Search Console.** Páginas indexadas, búsquedas, clics y posiciones salen solo de ahí. Pide los datos al
   usuario; si no están, di que no se sabe.

Ver una página como queda en el celular (PowerShell no; usar Git Bash):

```bash
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --user-data-dir="$TEMP/seo-perfil" --virtual-time-budget=12000 --window-size=500,2000 \
  --dump-dom https://repuestop.cl/repuestos > pagina.html
```

Con `--window-size=1280,2000` sale la de escritorio. Son componentes distintos: revisa las dos.

Entrega una lista corta por importancia: qué pasa, evidencia (página y dato), qué se gana, dónde se cambia y
esfuerzo. Separa lo comprobado de lo que solo sabe Search Console, y recomienda por cuál partir.

## Comprobar un cambio

1. `npm run lint` y `npm run build`.
2. Mira lo generado: `dist/<ruta>/index.html`, `dist/sitemap.xml` y `dist/app.html` (este va sin canonical).
3. `api/ficha.js` no corre con `npm run dev`: se prueba en el sitio de `dev` ya publicado, con `curl`.
4. Si tocaste `slugify` o `productPath` en `src/routes/paths.js`, el backend tiene una copia que debe quedar
   igual; si no, el sitemap y el canonical apuntan a direcciones distintas.
5. Después de publicar, repite en producción el paso de la revisión que falló y anota el resultado.

## Reglas

- Nada de push, merge, PR ni despliegue sin un sí explícito. `main` es producción.
- **Preguntar antes** de abrir a Google talleres, fallas, las combinaciones de filtros (`/repuestos?`,
  `/tiendas?`) o cualquier sección cerrada.
- `dev-repuestop.repuestop.cl` nunca se indexa.
- Un fallo pasajero del servidor no puede marcar noindex ni 404: solo cuando el servidor confirma que la ficha
  ya no existe.
- Textos públicos: revisarlos con `node scripts/oferta.mjs revisar "<texto>"` desde
  `C:/ProyectoRepuestop/Planificador_marketing` (solo lectura). No decir usados, gratis, compatibilidad exacta,
  superlativos, cantidades de tiendas o usuarios, plazos, app para iPhone, búsqueda por VIN, retención del pago
  ni competidores por nombre. El envío a otra comuna se paga aparte. Lo que `oferta_vigente.md` marca como «hoy
  no ofrecer» no se promociona aunque ya esté programado en `dev`.
- El revisor no detecta todo: un «OK» no reemplaza leer la ficha de oferta.
- No inventar volúmenes de búsqueda, posiciones ni opiniones. Sin dato, se dice.
- Presupuesto de anuncios: $0. Todo es orgánico.
- No leer `.env` ni claves. No tocar `C:/ProyectoRepuestop/market_para_vender`.
