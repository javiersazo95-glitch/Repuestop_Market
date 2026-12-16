import React, { useEffect, useState } from 'react';
import { FileCheck, Download, ExternalLink, Loader2 } from 'lucide-react';
import { ErrorVista, HojaVista, Vacio } from './vista';

/**
 * Visor de un documento PDF servido por un enlace privado de UN SOLO USO.
 *
 * Es el motor que estaba dentro de `SaleReceiptViewerModal` y que ahora usan tambien los
 * documentos tributarios de las recargas de Monedas. Lo unico que cambia entre un caso y otro
 * es de donde sale la URL, asi que eso entra por `loadUrl` y el resto es identico.
 *
 * Se descarga el PDF a un blob y desde ahi se previsualiza y se guarda, en vez de mandar al
 * navegador a la URL del backend, por tres razones concretas:
 *
 *  1. El enlace del backend dura 5 minutos y, en cuanto se abre por primera vez, un minuto
 *     mas. Con el blob un solo enlace sirve para ver Y para guardar sin depender de esa
 *     ventana, y sin pedirle el archivo al backend una vez por cada cosa que el usuario haga.
 *  2. `window.open` despues de un `await` queda fuera del gesto del usuario y los bloqueadores
 *     de popup lo matan sin aviso -- en Safari e iOS casi siempre. Abrir un modal no.
 *  3. El backend responde `Content-Disposition: inline` sin extension: el navegador guardaba un
 *     archivo sin `.pdf`. Aca el nombre lo pone el `download` del enlace.
 *
 * La previsualizacion va en un `<object>` y no en un `<iframe>` a proposito: cuando el
 * navegador no sabe dibujar un PDF embebido -- Safari de iOS y Chrome de Android -- el iframe
 * queda en blanco y el `<object>` pinta su contenido de respaldo, que son los mismos botones
 * de descargar y abrir en pestana nueva.
 */
export default function PrivateDocumentViewerModal({
  loadUrl,
  title = 'Documento',
  subtitle = '',
  fileName = 'documento.pdf',
  onClose,
}) {
  const [state, setState] = useState({ status: 'loading', url: null, error: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = null;

    setState({ status: 'loading', url: null, error: '' });

    (async () => {
      try {
        const { url } = (await loadUrl()) || {};
        if (!url) throw new Error('No se pudo obtener el documento.');
        const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
        if (!response.ok) throw new Error('El enlace del documento expiró. Vuelve a intentarlo.');

        // El tipo del blob se FIJA a PDF en vez de heredar el Content-Type de la
        // respuesta. `<object type="application/pdf">` ya acotaba la previsualizacion,
        // pero los botones de "Abrir en pestana" y "Descargar" usan el blob crudo: si el
        // origen devolviera text/html o image/svg+xml, window.open lo ejecutaria como
        // documento en el origen del blob, con acceso a la sesion guardada. Aca solo se
        // esperan PDF emitidos por el backend, asi que cualquier otra cosa es un error.
        const contentType = response.headers.get('content-type') || '';
        if (contentType && !/application\/(pdf|octet-stream)/i.test(contentType)) {
          throw new Error('El documento no tiene el formato esperado.');
        }
        const blob = new Blob([await response.arrayBuffer()], { type: 'application/pdf' });
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ status: 'ready', url: objectUrl, error: '' });
      } catch (error) {
        if (cancelled) return;
        setState({
          status: 'error',
          url: null,
          error: error?.message || 'No pudimos abrir el documento. Inténtalo de nuevo.',
        });
      }
    })();

    return () => {
      cancelled = true;
      // Sin esto el PDF queda retenido en memoria mientras viva la pestana.
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // `attempt` fuerza un token nuevo al reintentar: el anterior ya se gasto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadUrl, attempt]);

  return (
    <HojaVista
      ancha className="vp-documento" titulo={title} bajada={subtitle} icono={<span className="vp-documento-icono"><FileCheck size={22} aria-hidden="true" /></span>}
      onCerrar={() => onClose?.()}
      pie={state.status === 'ready' ? (
        <>
          {/* Va sobre el blob, asi que abrir la pestana es el gesto del usuario y no lo bloquea nadie; ademas no gasta un token nuevo. */}
          <button type="button" className="vp-boton is-suave" onClick={() => window.open(state.url, '_blank', 'noopener,noreferrer')}><ExternalLink size={18} aria-hidden="true" /> Abrir en otra pestaña</button>
          <a className="vp-boton" href={state.url} download={fileName}><Download size={18} aria-hidden="true" /> Descargar</a>
        </>
      ) : undefined}
    >
      {state.status === 'loading' && <p className="vp-documento-espera" role="status"><Loader2 size={22} className="spin-icon" aria-hidden="true" /> Abriendo el documento…</p>}
      {state.status === 'error' && <ErrorVista titulo="No pudimos abrir el documento" onReintentar={() => setAttempt((n) => n + 1)}>{state.error}</ErrorVista>}
      {state.status === 'ready' && (
        <object data={state.url} type="application/pdf" aria-label={title}>
          <Vacio icono={FileCheck} titulo="Tu documento está listo">Este navegador no lo muestra aquí. Descárgalo o ábrelo en otra pestaña con los botones de abajo.</Vacio>
        </object>
      )}
    </HojaVista>
  );
}
