import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Aviso, HojaVista } from '../vista';

const MOTIVOS = [
  ['SIN_STOCK', 'Ya no me queda'],
  ['ERROR_PRECIO', 'El precio publicado estaba mal'],
  ['PRODUCTO_NO_DISPONIBLE', 'El repuesto está dañado o no disponible'],
  ['IMPOSIBILIDAD_DESPACHO', 'No puedo despachar a esa dirección'],
  ['INCOMPATIBLE_VEHICULO', 'No le sirve al auto del comprador'],
  ['OTRO', 'Otro motivo'],
];

/** La tienda cancela su venta, con el motivo que verá el comprador. */
export default function CancelarVenta({ codigo, onCancelar, onCerrar }) {
  const [motivo, setMotivo] = useState('SIN_STOCK');
  const [detalle, setDetalle] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const otro = motivo === 'OTRO';

  const enviar = async (event) => {
    event.preventDefault();
    if (otro && !detalle.trim()) { setError('Cuéntale al comprador por qué cancelas.'); return; }
    setOcupado(true);
    setError('');
    try {
      await onCancelar({ reasonCode: motivo, reasonDetail: detalle.trim() || undefined });
    } catch (err) {
      setError(err?.message || 'No se pudo cancelar el pedido.');
      setOcupado(false);
    }
  };

  return (
    <HojaVista titulo={`Cancelar la venta ${codigo}`} bajada="Al comprador se le devuelve lo que pagó. No se puede deshacer." fijo={ocupado} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>No, mantenerla</button>
        <button type="submit" form="vped-cancelar" className="vp-boton is-peligro" disabled={ocupado}>{ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />}{ocupado ? 'Cancelando…' : 'Sí, cancelar la venta'}</button>
      </>}>
      <form id="vped-cancelar" className="vped-formulario" onSubmit={enviar}>
        <label className="vp-campo">¿Por qué la cancelas?
          <select value={motivo} onChange={(event) => setMotivo(event.target.value)}>{MOTIVOS.map(([codigoMotivo, texto]) => <option key={codigoMotivo} value={codigoMotivo}>{texto}</option>)}</select>
        </label>
        <label className="vp-campo">{otro ? 'Explícalo' : 'Algo más que quieras decirle (opcional)'}
          <textarea required={otro} rows={3} maxLength={300} value={detalle} onChange={(event) => setDetalle(event.target.value)} />
          <small>El comprador lo va a leer.</small>
        </label>
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </form>
    </HojaVista>
  );
}
