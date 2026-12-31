import React, { useRef, useState } from 'react';
import { ImageUp, Loader2, Trash2 } from 'lucide-react';
import ConfirmDialog from './ConfirmDialog';
import FueraDelPlan from './planes/FueraDelPlan';
import { yaSeAvisoDelPlan } from '../utils/limitePlan';
import { quitarFotoTiendaApi, resolveMediaUrl, subirFotoTiendaApi } from '../services/api';

/** Fotos del local o equipo: cada una se publica al subirla (y RepuesTop la puede retirar). */
export default function MiTiendaFotos({ sellerId, fotos, maximo, onFotos }) {
  const archivoRef = useRef(null);
  const [ocupado, setOcupado] = useState(false);
  const [porQuitar, setPorQuitar] = useState(null);
  const [error, setError] = useState('');

  const ejecutar = async (accion, mensaje) => {
    setOcupado(true);
    setError('');
    try {
      onFotos(await accion());
    } catch (err) {
      if (!yaSeAvisoDelPlan(err)) setError(err?.message || mensaje);
    }
    setOcupado(false);
  };

  const subir = (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (archivo) ejecutar(() => subirFotoTiendaApi(sellerId, archivo), 'No pudimos subir la foto.');
  };

  const quitar = async () => {
    const url = porQuitar;
    await ejecutar(() => quitarFotoTiendaApi(sellerId, url), 'No pudimos quitar la foto.');
    setPorQuitar(null);
  };

  if (maximo === 0) {
    return <div className="pt-campo">Fotos de tu local o equipo<FueraDelPlan /></div>;
  }

  return (
    <div className="pt-campo">
      Fotos de tu local o equipo ({fotos.length} de {maximo})
      <input ref={archivoRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={subir} data-campo="foto" />
      <ul className="pt-fotos">
        {fotos.map((url, posicion) => (
          <li key={url}>
            <img src={resolveMediaUrl(url)} alt={`Foto ${posicion + 1} de tu tienda`} loading="lazy" />
            <button type="button" onClick={() => setPorQuitar(url)} disabled={ocupado} aria-label={`Quitar foto ${posicion + 1}`}>
              <Trash2 size={16} />
            </button>
          </li>
        ))}
        {fotos.length < maximo && (
          <li>
            <button type="button" className="pt-foto-libre" onClick={() => archivoRef.current?.click()} disabled={ocupado}>
              {ocupado ? <Loader2 size={20} className="spin" /> : <ImageUp size={20} />} Agregar foto
            </button>
          </li>
        )}
      </ul>
      {error && <p className="pt-mensaje error" role="alert">{error}</p>}

      <ConfirmDialog
        isOpen={porQuitar !== null}
        title="¿Quitar esta foto?"
        message="Deja de verse en tu tienda. Si la quieres de vuelta tendrás que subirla otra vez."
        confirmLabel="Quitar foto"
        cancelLabel="Conservar"
        isBusy={ocupado}
        onConfirm={quitar}
        onCancel={() => setPorQuitar(null)}
      />
    </div>
  );
}
