# Aprendizajes

Correcciones del usuario, decisiones tomadas y cosas medidas. Lo más nuevo arriba, con fecha y de dónde salió.
Si algo deja de ser cierto, se corrige aquí mismo.

## Decisiones (no reabrir sin preguntar)

- **29-dic-2026, el usuario.** Bajo «Envíos a todo Chile» eligió «Despacho o retiro, según la tienda», sabiendo que no aclara
  que el envío a otra comuna se paga aparte.
- **29-dic-2026, el usuario.** El catálogo en celular vuelve a tener título, aunque la app no lo lleve: Google revisa esa versión.
- **29-dic-2026, el usuario.** Objetivo: que al buscar «repuestop» se vea como Mercado Libre, con enlaces a secciones
  debajo del resultado. Google los elige solo; se ayuda con páginas claras y enlaces reales.
- **29-dic-2026, el usuario.** Páginas por categoría **y por pieza** en `/repuestos/categoria/...`, desde 10 repuestos
  publicados. Los filtros siguen cerrados. Los textos los aprueba el usuario antes de publicar.
- **29-dic-2026, el usuario.** El menú usa enlaces en vez de botones, sin cambiar cómo se ve. Fallas y talleres siguen
  cerrados a Google aunque el menú los enlace.
- **29-dic-2026, el usuario.** El título para Google agrega la marca del auto cuando falta; el nombre que puso la tienda
  no se toca.
- **29-dic-2026, el usuario.** Estos cambios salen junto con `dev`, no en una rama aparte desde `main`. La skill va incluida.
- **29-dic-2026, recomendado y aceptado.** Aún no se hacen páginas de «pieza + auto»: habría muy pocos repuestos en cada
  una. Esas búsquedas las cubre la ficha.
- **29-dic-2026, encargo de esta skill.** Talleres y fallas siguen cerrados a Google hasta que el equipo decida.
  La skill vive en este repositorio porque casi todo lo que Google lee se arma aquí.
- **29-nov-2026** (`86024dd`). Un corte de red o un error 5xx muestra «Reintentar» y no marca noindex.
- **26-nov-2026** (`e4b9943`). Una ficha sin foto propia no se declara `Product`: Google exige imagen junto al
  precio.
- **24-nov-2026** (`7c8869e`). Una ficha «a cotizar» sin opiniones no se declara `Product`: Search Console lo
  marcó como error crítico. La ficha se indexa igual.
- **16-nov-2026** (`2720e48`, `cfc7054`). «Patente» va en el título de la portada. Las tarjetas llevan enlaces
  reales `<a href>`, porque Google no sigue botones. Las fichas llegan con su título y datos desde el servidor.
- **10-nov-2026** (`e009fe0`). Se abre el catálogo. Las combinaciones de filtros quedan cerradas a propósito:
  son infinitas y repiten las mismas fichas.
- **20-oct-2026** (`7ec61bc`). Se quitó «garantía de compatibilidad exacta»: los Términos la niegan.

## Medido

- **30-dic-2026.** Al tocar `useCatalogUrlState.js`, probar también la cuenta y una tienda, y contar cuántas veces se escribe la
  dirección: mirar solo la pantalla no muestra una repetición sin fin.
- **29-dic-2026.** Alivianar imágenes no adelanta el contenido principal de la primera visita: lo frena el código. La caché sí baja
  a la mitad la segunda visita. Al medir en local, el servidor debe confirmar archivos con ETag o exagera la mejora.
- **29-dic-2026, cómo busca la gente** (Google Trends Chile, 12 meses, y sugerencias de Google). Buscan pieza + auto, no la
  categoría. Con «amortiguadores» = 100: parachoque 122, bujías 96, filtro de aceite 79, filtro de aire 76, pastillas de
  freno 69, kit de embrague 50, homocinética 45; «repuestos suspensión» y «repuestos por patente», casi 0. Es interés
  comparado, no cantidad de búsquedas. Dicen «foco delantero» más que «óptico» y «filtro de polen» más que «de cabina».
- **29-dic-2026.** Los autos más repetidos en las sugerencias son Sail, Accent, Yaris, L200, Tiggo 2 y Peugeot 206. Tenemos
  pocos repuestos de Sail (4) y Accent (6), y ninguno de Tiggo 2.
- **29-dic-2026.** Al buscar «repuestop», la web sale primera, sin enlaces debajo. El recuadro derecho es de otra tienda
  Repuestop, en Chajarí, Argentina. `site:repuestop.cl` muestra cerca de 87 resultados (aproximado).
- **29-dic-2026.** Una ficha de negocio de Google exige atender clientes en persona. Falta saber si la oficina lo hace.
- **29-dic-2026.** Escritorio y celular son componentes distintos: `dev` agrega el H1 del catálogo solo en
  escritorio, y Google revisa la versión de celular. Mirar siempre las dos.
- **29-dic-2026.** Que las tarjetas tengan enlaces no basta: `/repuestos` abre pidiendo elegir una categoría y no
  pinta ninguna tarjeta. Contar los enlaces en la página ya cargada, no en el código.
- **29-dic-2026.** La lámina genérica (`imagen-generica`) viene en `imageUrls` como si fuera una foto. Al contar
  fotos hay que descartarla.
- **29-dic-2026.** `api.repuestop.cl/robots.txt` responde 401. No es un bloqueo: según las reglas de Google, un
  4xx (salvo 429) equivale a no tener robots. Un 5xx sí frenaría la lectura de las fichas.
- **16-nov-2026, Search Console** (del mensaje de `2720e48`). 14 páginas «Descubierta: actualmente sin indexar»
  y el sitio solo aparecía al buscar la marca. No hay un dato posterior.
