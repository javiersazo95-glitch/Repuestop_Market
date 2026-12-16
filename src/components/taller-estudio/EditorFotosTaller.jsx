import React, { useRef, useState } from 'react';
import { ImageUp, Loader2, Trash2 } from 'lucide-react';
import { updateMiTallerPerfil, uploadTallerPhotos } from '../../services/talleresStorage';
import ConfirmDialog from '../ConfirmDialog';

/** Fotos del taller y de sus trabajos: cada una se publica al subirla. */
export default function EditorFotosTaller({ fotos, maximo, onTaller }) {
  const archivoRef = useRef(null);
  const [ocupado, setOcupado] = useState(false);
  const [porQuitar, setPorQuitar] = useState(null);
  const [error, setError] = useState('');

  const ejecutar = async (accion, mensaje) => {
    setOcupado(true);
    setError('');
    try {
      onTaller(await accion());
    } catch (err) {
      setError(err?.message || mensaje);
    }
    setOcupado(false);
  };

  const subir = (evento) => {
    const archivos = Array.from(evento.target.files || []).slice(0, Math.max(0, maximo - fotos.length));
    evento.target.value = '';
    if (!archivos.length) return;
    ejecutar(async () => updateMiTallerPerfil({ photos: [...fotos, ...await uploadTallerPhotos(archivos)] }), 'No pudimos subir la foto.');
  };

  const quitar = async () => {
    const posicion = porQuitar;
    await ejecutar(() => updateMiTallerPerfil({ photos: fotos.filter((_, i) => i !== posicion) }), 'No pudimos quitar la foto.');
    setPorQuitar(null);
  };

  return (
    <div className="pt-campo">
      {fotos.length > maximo ? `${fotos.length} fotos guardadas: tu plan muestra ${maximo}` : `Fotos de tu taller y trabajos terminados (${fotos.length} de ${maximo})`}
      <input ref={archivoRef} type="file" accept="image/*" multiple hidden onChange={subir} />
      <ul className="pt-fotos">
        {fotos.map((url, posicion) => (
          <li key={`${url}-${posicion}`}>
            <img src={url} alt={`Foto ${posicion + 1} de tu taller`} loading="lazy" />
            <button type="button" onClick={() => setPorQuitar(posicion)} disabled={ocupado} aria-label={`Quitar foto ${posicion + 1}`}><Trash2 size={16} /></button>
          </li>
        ))}
        {fotos.length < maximo && (
          <li>
            <button type="button" className="pt-foto-libre" onClick={() => archivoRef.current?.click()} disabled={ocupado}>
              {ocupado ? <Loader2 size={20} className="spin" /> : <ImageUp size={20} />} Agregar fotos
            </button>
          </li>
        )}
      </ul>
      {error && <p className="pt-mensaje error" role="alert">{error}</p>}
      <ConfirmDialog isOpen={porQuitar !== null} title="¿Quitar esta foto?" message="Deja de verse en tu taller. Si la quieres de vuelta tendrás que subirla otra vez."
        confirmLabel="Quitar foto" cancelLabel="Conservar" isBusy={ocupado} onConfirm={quitar} onCancel={() => setPorQuitar(null)} />
    </div>
  );
}
