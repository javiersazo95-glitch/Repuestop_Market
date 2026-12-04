import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, MessageCircle, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useQueryClient } from '@tanstack/react-query';
import { marcarTiendaCompartidaApi } from '../services/api';
import { storePath, tallerPath } from '../routes/paths';
import '../styles/tienda-compartir.css';

/**
 * «Comparte tu tienda»: el enlace de su pagina para copiar o enviar por WhatsApp y un cartel con
 * codigo QR para imprimir y pegar en el local. Con `taller` comparte el perfil del taller.
 */
export default function MiTiendaCompartir({ sellerId, storeName, taller }) {
  const que = taller ? 'tu taller' : 'tu tienda';
  const nombre = taller ? taller.name : storeName;
  const enlace = `${window.location.origin}${taller
    ? tallerPath({ id: taller.id, name: taller.name })
    : storePath({ id: sellerId, nombre: storeName })}`;
  const [copiado, setCopiado] = useState('');
  const [imprimiendo, setImprimiendo] = useState(false);
  const mensaje = taller
    ? `Mira los servicios de ${nombre} en RepuesTop: ${enlace}`
    : `Mira los repuestos de ${nombre || 'nuestra tienda'} en RepuesTop: ${enlace}`;
  const queryClient = useQueryClient();
  const yaMarcada = useRef(false);

  // Guia de inicio (I10): al copiar, mandar por WhatsApp o imprimir se marca «Compartir tu tienda».
  // Un fallo aqui no debe molestar a quien esta compartiendo.
  const marcarCompartida = () => {
    if (yaMarcada.current || !sellerId) return;
    yaMarcada.current = true;
    marcarTiendaCompartidaApi(sellerId)
      .then(() => queryClient.invalidateQueries({ queryKey: ['guia-inicio', sellerId] }))
      .catch(() => { yaMarcada.current = false; });
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado('Enlace copiado.');
      marcarCompartida();
    } catch {
      setCopiado('No se pudo copiar. Selecciona el enlace y cópialo.');
    }
  };

  // El cartel se monta solo para imprimir: la hoja de estilos oculta todo lo demas.
  useEffect(() => {
    if (!imprimiendo) return undefined;
    const terminar = () => setImprimiendo(false);
    document.body.classList.add('imprimiendo-cartel');
    window.addEventListener('afterprint', terminar);
    const espera = setTimeout(() => window.print(), 100);
    return () => {
      clearTimeout(espera);
      window.removeEventListener('afterprint', terminar);
      document.body.classList.remove('imprimiendo-cartel');
    };
  }, [imprimiendo]);

  return (
    <section className="pt-bloque">
      <h3>Comparte {que}</h3>
      <p>{taller ? 'Esta es la página de tu taller.' : 'Esta es la página de tu tienda. El enlace funciona cuando tu tienda está publicada.'}</p>
      <div className="ct-fila">
        <div className="ct-acciones">
          <input type="text" readOnly value={enlace} aria-label={`Enlace de ${que}`} onFocus={(e) => e.target.select()} />
          <div className="pt-acciones">
            <button type="button" className="pt-boton principal" onClick={copiar}><Copy size={17} /> Copiar enlace</button>
            <a className="pt-boton" href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer" onClick={marcarCompartida}>
              <MessageCircle size={17} /> WhatsApp
            </a>
            <button type="button" className="pt-boton" onClick={() => { marcarCompartida(); setImprimiendo(true); }}><Printer size={17} /> Imprimir cartel</button>
          </div>
          {copiado && <span className="pt-dato" role="status">{copiado}</span>}
        </div>
        <figure className="ct-qr">
          <QRCodeSVG value={enlace} size={104} marginSize={1} title={`Código QR de ${que}`} />
          <figcaption>Escanea para {taller ? 'abrirlo' : 'abrirla'}</figcaption>
        </figure>
      </div>
      {imprimiendo && createPortal(
        <div className="ct-cartel">
          <p className="ct-cartel-marca">Estamos en RepuesTop</p>
          <h1>{nombre}</h1>
          <QRCodeSVG value={enlace} size={360} marginSize={2} />
          <p className="ct-cartel-llamada">Escanea y revisa nuestros {taller ? 'servicios' : 'repuestos'}</p>
          <p className="ct-cartel-enlace">{enlace.replace(/^https?:\/\//, '')}</p>
        </div>,
        document.body,
      )}
    </section>
  );
}
