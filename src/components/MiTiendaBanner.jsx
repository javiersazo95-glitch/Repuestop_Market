import React, { useRef, useState } from 'react';
import { quitarBannerTiendaApi, resolveMediaUrl, subirBannerTiendaApi } from '../services/api';
import { fechaLarga } from '../utils/activacionTienda';

/** Banner de ofertas (plan Avanzado): se publica al subirlo y dura 30 días. */
export default function MiTiendaBanner({ sellerId, url, hasta, onCambio, titulo = 'Banner de ofertas',
  subirApi = (archivo) => subirBannerTiendaApi(sellerId, archivo), quitarApi = () => quitarBannerTiendaApi(sellerId) }) {
  const archivoRef = useRef(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  const ejecutar = async (accion, mensaje) => {
    setOcupado(true);
    setError('');
    try {
      onCambio(await accion());
    } catch (err) {
      setError(err?.message || mensaje);
    }
    setOcupado(false);
  };

  const subir = (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (archivo) ejecutar(() => subirApi(archivo), 'No pudimos subir el banner.');
  };

  return (
    <div className="pt-campo">
      {titulo}
      <input ref={archivoRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={subir} data-campo="banner" />
      {url && <img className="pt-banner" src={resolveMediaUrl(url)} alt={`Tu ${titulo.toLowerCase()}`} />}
      <small>{url && hasta ? `Se muestra hasta el ${fechaLarga(hasta)}.` : 'Imagen horizontal, sin teléfonos ni enlaces. Dura 30 días.'}</small>
      <div className="pt-banner-acciones">
        <button type="button" className="pt-boton" disabled={ocupado} onClick={() => archivoRef.current?.click()}>
          {ocupado ? 'Un momento…' : url ? 'Cambiar' : 'Subir banner'}
        </button>
        {url && (
          <button type="button" className="pt-boton" disabled={ocupado}
            onClick={() => ejecutar(quitarApi, 'No pudimos quitar el banner.')}>
            Quitar
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
