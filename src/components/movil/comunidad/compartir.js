/** Comparte con el menú del teléfono; si el navegador no lo tiene, copia el enlace y lo dice. */
export async function compartir({ titulo, texto, url }, decir) {
  try {
    if (navigator.share) await navigator.share({ title: titulo, text: texto, url });
    else { await navigator.clipboard.writeText([texto, url].filter(Boolean).join(' ')); decir('Enlace copiado'); }
  } catch (e) { if (e.name !== 'AbortError') decir('No pudimos copiar el enlace'); }
}
