import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, MessageCircle, Printer } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { marcarTiendaCompartidaApi } from '../services/api';
import { storePath, tallerPath } from '../routes/paths';
import CartelQr from './CartelQr';
import '../styles/tienda-compartir.css';

/**
 * «Comparte tu tienda»: el enlace de su pagina para copiar o enviar por WhatsApp y un cartel con
 * codigo QR, a la vista, para imprimir (o guardar en PDF) y pegar en el local. Con `taller` comparte el perfil del taller.
 */
export default function MiTiendaCompartir({ sellerId, storeName, logo, portada, taller }) {
  const que = taller ? 'tu taller' : 'tu tienda';
  const nombre = (taller ? taller.name : storeName) || 'Nuestra tienda';
  const enlace = `${window.location.origin}${taller
    ? tallerPath({ id: taller.id, name: taller.name })
    : storePath({ id: sellerId, nombre: storeName })}`;
  const [copiado, setCopiado] = useState('');
  const [imprimiendo, setImprimiendo] = useState(false);
  const cartelRef = useRef(null);
  const cartel = <CartelQr nombre={nombre} logo={taller ? taller.logo : logo} foto={taller ? taller.photos?.[0] : portada} enlace={enlace} taller={taller} />;
  const mensaje = taller
    ? `Mira los servicios de ${nombre} en RepuesTop: ${enlace}`
    : `Mira los repuestos de ${nombre} en RepuesTop: ${enlace}`;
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
    let vigente = true;
    // Con las imágenes a medio cargar saldría incompleto.
    Promise.all([...cartelRef.current.querySelectorAll('img')].map((img) => img.decode().catch(() => undefined)))
      .then(() => { if (vigente) setTimeout(() => vigente && window.print(), 100); });
    return () => {
      vigente = false;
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
          <p className="pt-dato">El cartel sale en una hoja carta o A4. Para guardarlo, elige «Guardar como PDF» en la ventana de impresión.</p>
          {copiado && <span className="pt-dato" role="status">{copiado}</span>}
        </div>
        <figure className="ct-muestra">
          {cartel}
          <figcaption>Tu cartel, listo para pegar en {taller ? 'el taller' : 'el local'}</figcaption>
        </figure>
      </div>
      {imprimiendo && createPortal(
        <div className="ct-cartel" ref={cartelRef}>
          <style>{'@page { size: portrait; margin: 0; }'}</style>
          {cartel}
        </div>,
        document.body,
      )}
    </section>
  );
}
