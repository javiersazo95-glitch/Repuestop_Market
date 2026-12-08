import React, { useEffect, useState } from 'react';
import { fetchApi } from '../../services/api';

/** Recordatorio de la próxima mantención: el cliente lo autoriza y el taller elige en cuánto tiempo. */
export default function RecordatorioCita({ citaId }) {
  const [estado, setEstado] = useState(null);
  const [error, setError] = useState('');
  const ruta = `/citas/${encodeURIComponent(citaId)}/recordatorio`;

  useEffect(() => {
    let vivo = true;
    if (citaId) fetchApi(ruta)?.then((r) => { if (vivo) setEstado(r); }).catch(() => {});
    return () => { vivo = false; };
  }, [citaId, ruta]);

  const guardar = async (parte, body) => {
    setError('');
    try {
      setEstado(await fetchApi(`${ruta}/${parte}`, { method: 'PUT', body: JSON.stringify(body) }));
    } catch (err) {
      setError(err?.message || 'No pudimos guardar.');
    }
  };

  if (!estado || (!estado.ofrecido && !estado.permiso) || estado.enviado) return null;
  if (estado.soyTaller && !estado.permiso) return null;
  return (
    <div className="recordatorio-cita">
      {estado.soyCliente ? (
        <label>
          <input type="checkbox" checked={estado.permiso} onChange={(e) => guardar('permiso', { permiso: e.target.checked })} />
          {' '}Recordarme la próxima mantención
        </label>
      ) : (
        <label>
          Recordarle la mantención en{' '}
          <select value={estado.meses} onChange={(e) => guardar('plazo', { meses: Number(e.target.value) })}>
            {[3, 6, 12].map((m) => <option key={m} value={m}>{m} meses</option>)}
          </select>
        </label>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
