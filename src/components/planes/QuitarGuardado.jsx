import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import ConfirmDialog from '../ConfirmDialog';
import '../../styles/candado-plan.css';

/** Lo que quedó guardado de una función que hoy no trae su plan: no se cambia, pero se puede quitar uno por uno. `guardados`: [{ id, nombre }]. */
export default function QuitarGuardado({ titulo, guardados, onQuitar }) {
  const [porQuitar, setPorQuitar] = useState(null);
  const [quitando, setQuitando] = useState(false);
  const [error, setError] = useState('');
  if (!guardados.length) return null;

  const quitar = async () => {
    setQuitando(true);
    setError('');
    try {
      await onQuitar(porQuitar);
    } catch (err) {
      setError(err?.message || 'No pudimos quitarlo. Inténtalo de nuevo.');
    }
    setPorQuitar(null);
    setQuitando(false);
  };

  return (
    <section className="vp-caja qg" aria-label={titulo}>
      <h3>{titulo}</h3>
      <p>Sigue guardado. Puedes quitar lo que ya no quieras.</p>
      <ul>
        {guardados.map((cual) => (
          <li key={cual.id}>
            <span>{cual.nombre}</span>
            <button type="button" onClick={() => setPorQuitar(cual)} aria-label={`Quitar ${cual.nombre}`}><Trash2 size={18} aria-hidden="true" /></button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="qg-error">{error}</p>}
      <ConfirmDialog isOpen={Boolean(porQuitar)} title={`Quitar ${porQuitar?.nombre}`} message="Para volver a ponerlo necesitas un plan que lo incluya."
        confirmLabel="Sí, quitar" cancelLabel="Cancelar" isBusy={quitando} onConfirm={quitar} onCancel={() => setPorQuitar(null)} />
    </section>
  );
}
