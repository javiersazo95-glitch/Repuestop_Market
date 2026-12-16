import React, { useState } from 'react';
import { Loader2, Zap } from 'lucide-react';
import { NO_RETURN_CLAIM_MESSAGE } from '../../utils/noReturnProducts';
import { Aviso, HojaVista } from '../vista';

/** El comprador cuenta qué salió mal. Abre el chat del caso con la tienda; el mediador se pide después, desde ese chat. */
export default function ReclamarCompra({ codigo, tienda, variasTiendas, sinDevolucion, motivos, onEnviar, onCerrar }) {
  const [motivo, setMotivo] = useState('');
  const [otro, setOtro] = useState('');
  const [detalle, setDetalle] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const motivoFinal = motivo === 'other' ? otro.trim() : motivo;
  const completo = Boolean(motivoFinal) && detalle.trim().length > 0 && detalle.trim().length <= 500;
  const conQuien = tienda || 'la tienda';

  const enviar = async (event) => {
    event.preventDefault();
    if (ocupado || !completo) return;
    setOcupado(true);
    setError('');
    try {
      await onEnviar({ motivo: motivoFinal, descripcion: detalle.trim() });
    } catch (err) {
      setError(err?.message || 'No se pudo iniciar el reclamo.');
      setOcupado(false);
    }
  };

  return (
    <HojaVista titulo="¿Qué pasó con tu compra?" bajada={`Pedido ${codigo}${tienda ? ` · ${tienda}` : ''}`} fijo={ocupado} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Volver</button>
        <button type="submit" form="vped-reclamo" className="vp-boton" disabled={ocupado || !completo}>{ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />}{ocupado ? 'Enviando…' : 'Enviar reclamo'}</button>
      </>}>
      <form id="vped-reclamo" className="vped-formulario" onSubmit={enviar}>
        <p>Se abrirá un chat con {conQuien} para resolverlo. Si no llegan a acuerdo, puedes pedir un mediador de RepuesTop hasta 10 días después de recibir el producto.{variasTiendas ? ' Lo que compraste a las otras tiendas sigue igual.' : ''}</p>
        {sinDevolucion && <Aviso tono="ambar" icono={Zap}>{NO_RETURN_CLAIM_MESSAGE}</Aviso>}
        <label className="vp-campo">¿Cuál es el problema?
          <select value={motivo} onChange={(event) => setMotivo(event.target.value)}>
            <option value="" disabled>Elige uno</option>
            {motivos.map(([texto, codigoMotivo]) => <option key={codigoMotivo} value={codigoMotivo}>{texto}</option>)}
          </select>
        </label>
        {motivo === 'other' && <label className="vp-campo">Dinos cuál<input type="text" maxLength={100} value={otro} onChange={(event) => setOtro(event.target.value)} /></label>}
        <label className="vp-campo">Cuéntalo con tus palabras
          <textarea rows={4} maxLength={500} value={detalle} onChange={(event) => setDetalle(event.target.value)} />
          <small>{detalle.length} de 500 letras</small>
        </label>
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </form>
    </HojaVista>
  );
}
