import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileDown } from 'lucide-react';
import { useInformeLegal } from '../../hooks/useInformeLegal';
import { resolveMediaUrl } from '../../services/api';
import { construirInformeHtml } from '../../utils/garage/informe';
import { HojaVista } from '../vista';

/** El informe en papel: solo existe mientras se imprime (o se guarda en PDF). Igual que en el celular. */
export function Impreso({ html, patente, onListo }) {
  const fin = useRef(onListo);
  fin.current = onListo;
  useEffect(() => {
    const titulo = document.title;
    document.title = `Informe-${patente}`;
    document.body.classList.add('ga-imprimiendo');
    const listo = () => fin.current();
    window.addEventListener('afterprint', listo, { once: true });
    const espera = setTimeout(() => window.print(), 300);
    return () => { clearTimeout(espera); window.removeEventListener('afterprint', listo); document.body.classList.remove('ga-imprimiendo'); document.title = titulo; };
  }, [patente]);
  // El informe se arma con todo su texto escapado (`construirInformeHtml`).
  const contenido = `${html.match(/<style>[\s\S]*?<\/style>/)[0]}${html.match(/<body>([\s\S]*)<\/body>/)[1]}`;
  return createPortal(<div className="ga-impreso ai-impreso" dangerouslySetInnerHTML={{ __html: contenido }} />, document.body);
}

const HOJA = 794;

/**
 * El informe general del auto (el mismo PDF que arma la app): se mira antes y se guarda en PDF.
 * `pedido`: lo que piden por el auto, si se anotó en «¿Lo compro?».
 */
export default function InformePdf({ ficha, pedido, sinLegal, onCerrar }) {
  const [imprimir, setImprimir] = useState(false);
  const [alto, setAlto] = useState(1123);
  const legal = useInformeLegal({ patente: ficha.patente, ventaId: ficha.ventaId });
  const html = construirInformeHtml(ficha, { legal, imagen: resolveMediaUrl(ficha.imagenUrl) || null, pedido, sinLegal });
  return (
    <>
      <HojaVista titulo="Informe del auto" bajada={`Estado del auto ${ficha.patente}, con puntaje`} icono={FileDown} ancha onCerrar={onCerrar}
        pie={<button type="button" className="vp-boton" disabled={imprimir} onClick={() => setImprimir(true)}><FileDown size={18} aria-hidden="true" /> {imprimir ? 'Preparando…' : 'Descargar PDF'}</button>}>
        <p className="ga-apoyo">Decisión de compra con el precio frente al mercado, vida útil de las piezas, documentos, historial y, al final, una colilla con qué revisar en la visita. Al descargar, elige «Guardar como PDF».</p>
        <div className="ga-informe-hoja">
          <iframe title={`Informe del auto ${ficha.patente}`} sandbox="allow-same-origin" srcDoc={html.replace('<body>', '<body style="margin:0;padding:34px 30px;overflow:hidden">')} style={{ width: HOJA, height: alto }}
            onLoad={(e) => setAlto(Math.ceil(e.target.contentDocument?.body.scrollHeight || 1123))} />
        </div>
      </HojaVista>
      {imprimir && <Impreso html={html} patente={ficha.patente} onListo={() => setImprimir(false)} />}
    </>
  );
}
