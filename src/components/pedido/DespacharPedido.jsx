import React, { useState } from 'react';
import { FileUp, Loader2, X } from 'lucide-react';
import { empresasDeEnvio } from '../../data/carrierTracking';
import { validateUpload, FILE_LIMITS } from '../../utils/fileValidation';
import { Aviso, HojaVista, Palabra } from '../vista';

// `Pedido.valorEnvioInformado` es NUMERIC(12,2): con 9 dígitos ya es un flete imposible.
const MAX_DIGITOS_VALOR = 9;
// No se valida por empresa: los formatos cambian y «Delivery propio» no tiene ninguno. Este rango cubre las que ofrecemos.
const SEGUIMIENTO_MIN = 6;
const SEGUIMIENTO_MAX = 30;
const OTRA = '__OTRO__';
const COMPROBANTES = ['application/pdf', 'image/jpeg', 'image/png'];
// Respaldo si el mantenedor no trae la lista: dentro de la comuna lo lleva la tienda o una app; fuera, una empresa de transporte.
const DENTRO = ['Delivery Propio / Directo', 'Uber', 'Didi', 'PedidosYa'];
const FUERA = ['Starken', 'Chilexpress', 'Blue Express', 'Correos de Chile', 'Varmontt', 'Pullman Cargo', 'Transportes Chevalier', 'TVP Transporte', 'Fletes / Transporte de carga'];

/** La tienda registra el envío. Fuera de la comuna, el seguimiento y el comprobante son obligatorios (igual que en el backend). */
export default function DespacharPedido({ order, codigo, onDespachar, onCerrar }) {
  const local = order?.tipoEnvio === 'local_delivery';
  const empresas = empresasDeEnvio(local, local ? DENTRO : FUERA);
  // `order.courier` suele traer la forma de envío, que no es una empresa: solo se usa si está en la lista.
  const [elegida, setElegida] = useState(empresas.some(({ valor }) => valor === order?.courier) ? order.courier : '');
  const [otra, setOtra] = useState('');
  const [seguimiento, setSeguimiento] = useState(order?.trackingNumber || '');
  const [valor, setValor] = useState(order?.shippingFee || '');
  const [archivo, setArchivo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  const empresa = (elegida === OTRA ? otra : elegida).trim();
  const numero = seguimiento.trim();
  const numeroCorto = numero.length < SEGUIMIENTO_MIN;
  const falta = !empresa ? 'Elige quién lo lleva.'
    : local ? (numero && numeroCorto ? `El número debe tener al menos ${SEGUIMIENTO_MIN} caracteres.` : '')
      : numeroCorto ? `Escribe el número de seguimiento (al menos ${SEGUIMIENTO_MIN} caracteres).`
        : !archivo ? 'Adjunta el comprobante de envío.' : '';

  const elegirArchivo = (event) => {
    const nuevo = event.target.files?.[0];
    if (!nuevo) return;
    // Los mismos formatos que acepta el backend (`PedidoEnvioSupport.validarComprobanteEnvio`).
    const mal = !COMPROBANTES.includes(nuevo.type)
      ? 'El comprobante debe ser una foto JPG o PNG, o un PDF.'
      : validateUpload(nuevo, { maxBytes: FILE_LIMITS.DOCUMENT, label: 'El comprobante' });
    setArchivo(mal ? null : nuevo);
    setError(mal || '');
    if (mal) event.target.value = '';
  };

  const enviar = async (event) => {
    event.preventDefault();
    if (falta) { setError(falta); return; }
    setOcupado(true);
    setError('');
    try {
      await onDespachar({
        courier: empresa,
        trackingNumber: numero || undefined,
        // Dentro de la comuna el precio es la tarifa de la tienda, ya cobrada al pagar.
        valorEnvio: !local && valor ? Number(valor) : undefined,
        comprobante: archivo || undefined,
      });
      onCerrar();
    } catch (err) {
      setError(err?.message || 'No se pudo registrar el envío.');
      setOcupado(false);
    }
  };

  return (
    <HojaVista titulo="Registrar el envío" bajada={`Pedido ${codigo} · va a ${order.compradorComuna || 'Chile'}`} fijo={ocupado} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Volver</button>
        <button type="submit" form="vped-despacho" className="vp-boton" disabled={ocupado || Boolean(falta)}>{ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />}{ocupado ? 'Guardando…' : 'Listo, ya lo envié'}</button>
      </>}>
      <form id="vped-despacho" className="vped-formulario" onSubmit={enviar}>
        <label className="vp-campo">¿Quién lo lleva?
          <select value={elegida} onChange={(event) => setElegida(event.target.value)}>
            <option value="" disabled>Elige una empresa</option>
            {empresas.map(({ valor: clave, nombre }) => <option key={clave} value={clave}>{nombre}</option>)}
            <option value={OTRA}>Otra</option>
          </select>
        </label>
        {elegida === OTRA && <label className="vp-campo">Nombre de la empresa<input type="text" required maxLength={120} value={otra} onChange={(event) => setOtra(event.target.value)} /></label>}
        <div className="vp-campo">
          <span><Palabra id="seguimiento" />{local ? ' (opcional)' : ''}</span>
          <input type="text" aria-label="Número de seguimiento" maxLength={SEGUIMIENTO_MAX} placeholder={local ? 'Solo si el viaje tiene un código' : 'Ej: 990012345678'} value={seguimiento}
            onChange={(event) => setSeguimiento(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, SEGUIMIENTO_MAX))} />
          <small>Solo letras y números, entre {SEGUIMIENTO_MIN} y {SEGUIMIENTO_MAX}. El comprador lo usa para saber por dónde va.</small>
        </div>
        {local ? (
          <p>El envío ya lo pagó el comprador con la tarifa de tu tienda{Number(order?.costoEnvio) > 0 ? ` ($${Number(order.costoEnvio).toLocaleString('es-CL')})` : ''}.</p>
        ) : (
          <label className="vp-campo">¿Cuánto costó el envío? (opcional)
            <input type="text" inputMode="numeric" placeholder="Ej: 4500" value={valor} onChange={(event) => setValor(event.target.value.replace(/\D/g, '').slice(0, MAX_DIGITOS_VALOR))} />
          </label>
        )}
        <div className="vp-campo">Comprobante de envío, en foto o PDF{local ? ' (opcional)' : ''}
          <div className="vped-archivo">
            <label className="vp-boton is-suave"><FileUp size={18} aria-hidden="true" /><span>{archivo ? archivo.name : 'Elegir archivo'}</span><input type="file" accept={COMPROBANTES.join(',')} onChange={elegirArchivo} /></label>
            {archivo && <button type="button" className="vp-enlace" onClick={() => setArchivo(null)}><X size={16} aria-hidden="true" /> Quitar</button>}
          </div>
        </div>
        {error ? <Aviso tono="rojo">{error}</Aviso> : falta && <p className="vped-falta">Falta: {falta}</p>}
      </form>
    </HojaVista>
  );
}
