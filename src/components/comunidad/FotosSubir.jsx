import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, X } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { subirFotoComunidad } from '../../services/comunidadApi';
import '../../styles/fotos-subir.css';

/** Elegir, ordenar y quitar fotos. Cada una se sube al elegirla; `fotos` son las direcciones ya subidas. La primera es la portada. */
export default function FotosSubir({ fotos, onCambio, maximo = 6, ayuda, onSubiendo }) {
  const campo = useRef(null);
  const [subiendo, setSubiendo] = useState(0);
  const [error, setError] = useState('');

  const elegir = async (event) => {
    const archivos = [...event.target.files].filter((f) => f.type.startsWith('image/')).slice(0, maximo - fotos.length);
    event.target.value = '';
    if (!archivos.length) return;
    setError('');
    setSubiendo(archivos.length);
    onSubiendo?.(true);
    let actuales = fotos;
    for (const archivo of archivos) {
      try {
        actuales = [...actuales, await subirFotoComunidad(archivo)];
        onCambio(actuales);
      } catch (e) {
        setError(e.message);
      }
      setSubiendo((n) => n - 1);
    }
    onSubiendo?.(false);
  };
  const mover = (i, paso) => {
    const lista = [...fotos];
    [lista[i], lista[i + paso]] = [lista[i + paso], lista[i]];
    onCambio(lista);
  };

  return (
    <div className="fs">
      <div className="fs-grilla">
        {fotos.map((foto, i) => (
          <figure key={foto} className="fs-foto">
            <img src={resolveMediaUrl(foto)} alt={`Foto ${i + 1}`} referrerPolicy="no-referrer" />
            {i === 0 && fotos.length > 1 && <figcaption>Portada</figcaption>}
            <button type="button" className="fs-quitar" onClick={() => onCambio(fotos.filter((f) => f !== foto))} aria-label={`Quitar la foto ${i + 1}`}><X size={15} /></button>
            {fotos.length > 1 && (
              <span className="fs-mover">
                <button type="button" disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`Mover la foto ${i + 1} antes`}><ChevronLeft size={16} /></button>
                <button type="button" disabled={i === fotos.length - 1} onClick={() => mover(i, 1)} aria-label={`Mover la foto ${i + 1} después`}><ChevronRight size={16} /></button>
              </span>
            )}
          </figure>
        ))}
        {Array.from({ length: subiendo }, (_, i) => <span key={i} className="fs-foto fs-espera"><Loader2 className="spin" size={22} aria-hidden="true" /></span>)}
        {fotos.length + subiendo < maximo && (
          <button type="button" className="fs-agregar" onClick={() => campo.current.click()} disabled={subiendo > 0}>
            <ImagePlus size={24} aria-hidden="true" /><b>Agregar fotos</b><small>{fotos.length} de {maximo}</small>
          </button>
        )}
      </div>
      <input ref={campo} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={elegir} />
      {ayuda && <small className="fs-ayuda">{ayuda}</small>}
      {error && <p className="fs-error" role="alert">{error}</p>}
    </div>
  );
}
