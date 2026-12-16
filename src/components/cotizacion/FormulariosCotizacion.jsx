import React from 'react';
import { AlertTriangle, CheckCircle2, Flag, Loader2, PauseCircle, Send } from 'lucide-react';
import { Aviso, HojaVista, Palabra } from '../vista';
import { QUOTE_CHASSIS_MISSING_MESSAGE } from '../../hooks/useQuoteVehicleCheck';

// Motivos frecuentes para mantener el precio ante un cambio pedido.
const MOTIVOS_MANTENER = ['No tengo más unidades disponibles', 'No realizo ese tipo de envío', 'El precio no cambia con ese ajuste'];

// Los valores viajan al backend tal cual.
const MOTIVOS_REPORTE = [
  'Quiere pagar o vender fuera de RepuesTop',
  'Compartió contacto externo o link externo',
  'Sospecha de fraude o estafa',
  'Suplantación o datos falsos',
  'Insultos, amenazas o acoso',
  'Producto falso, robado o sin procedencia',
  'Información engañosa del producto',
  'Manipulación de evidencia o documentos',
  'Uso indebido del chat',
  'Otro motivo',
];

function Botones({ form, onVolver, enviando, deshabilitado, icono: Icono, texto, haciendo, tono = '' }) {
  return (
    <>
      <button type="button" className="vp-boton is-suave" onClick={onVolver} disabled={enviando}>Volver</button>
      <button type="submit" form={form} className={`vp-boton ${tono}`} disabled={enviando || deshabilitado}>{enviando ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Icono size={18} aria-hidden="true" />} {enviando ? haciendo : texto}</button>
    </>
  );
}

/** El comprador ajusta lo que pidió y la tienda le manda un precio nuevo. */
export function PedirCambio({ cambio, conPrecio }) {
  const { datos, poner, revision, cerrar } = cambio;
  return (
    <HojaVista
      titulo="Pedir un cambio" bajada="Corrige lo que pediste y la tienda te manda un precio nuevo." onCerrar={cerrar} fijo={cambio.enviando}
      pie={<Botones form="vc-cambio" onVolver={cerrar} enviando={cambio.enviando} icono={Send} texto="Pedir el cambio" haciendo="Enviando…" />}
    >
      <form id="vc-cambio" className="vc-formulario" onSubmit={cambio.enviar}>
        {conPrecio && <Aviso tono="ambar" icono={PauseCircle} titulo="El precio que tienes queda en pausa">No podrás pagarlo hasta que la tienda responda. Si cambias de idea, cancela el cambio y lo recuperas mientras siga vigente.</Aviso>}
        <div className="vp-campos">
          <label className="vp-campo">¿Cuántos necesitas?<input type="number" inputMode="numeric" min="1" max="999" value={datos.quantity} onChange={(event) => poner('quantity', event.target.value)} required /></label>
          <label className="vp-campo">¿Cómo lo quieres recibir?
            <select value={datos.shippingMethod} onChange={(event) => poner('shippingMethod', event.target.value)} required>
              <option value="">Elige una opción</option>
              {cambio.envios.map((opcion) => <option key={opcion}>{opcion}</option>)}
            </select>
          </label>
        </div>
        <label className="vp-campo"><span>Patente o número de chasis de tu auto</span>
          <input value={datos.chassis} onChange={(event) => poner('chassis', event.target.value.toUpperCase())} onBlur={(event) => { revision.check(event.target.value); }} maxLength="30" placeholder="Ej. BBCL12" required />
          {revision.status === 'loading' && <small role="status">Buscando el chasis de esa patente…</small>}
          {revision.status === 'error' && revision.error && <small className="is-mal">{revision.error}</small>}
        </label>
        {revision.needsVin && (
          <label className="vp-campo"><span><Palabra id="chasis">Número de chasis (VIN)</Palabra></span>
            <input value={datos.vin || ''} onChange={(event) => poner('vin', event.target.value.replace(/\s+/g, '').toUpperCase())} maxLength="30" placeholder="Ej. 9BWZZZ377VT004251" required />
            <small>{QUOTE_CHASSIS_MISSING_MESSAGE}</small>
          </label>
        )}
        <label className="vp-campo">Nota para la tienda (opcional)<textarea rows="3" value={datos.notes} onChange={(event) => poner('notes', event.target.value)} maxLength="500" placeholder="Marca que prefieres, si es urgente u otro dato útil" /></label>
        {cambio.error && <Aviso tono="rojo" icono={AlertTriangle}>{cambio.error}</Aviso>}
      </form>
    </HojaVista>
  );
}

/** La tienda no hará el cambio: mantiene su precio y cuenta por qué. */
export function MantenerPrecio({ mantener }) {
  const volver = () => mantener.abrir(false);
  return (
    <HojaVista
      titulo="Mantener mi precio" bajada="El cliente vuelve a poder pagarlo, tal como lo enviaste." onCerrar={volver} fijo={mantener.enviando}
      pie={<Botones form="vc-mantener" onVolver={volver} enviando={mantener.enviando} icono={CheckCircle2} texto="Mantener mi precio" haciendo="Guardando…" />}
    >
      <form id="vc-mantener" className="vc-formulario" onSubmit={mantener.enviar}>
        <fieldset className="vp-filtro"><legend>¿Por qué?</legend>
          {MOTIVOS_MANTENER.map((motivo) => <button key={motivo} type="button" className="vp-chip" aria-pressed={mantener.motivo === motivo} onClick={() => mantener.setMotivo(mantener.motivo === motivo ? '' : motivo)}>{motivo}</button>)}
        </fieldset>
        <label className="vp-campo">O escríbelo tú
          <textarea rows="3" maxLength="300" value={mantener.motivo} onChange={(event) => mantener.setMotivo(event.target.value)} placeholder="Ej. Solo me quedan 2 unidades de este repuesto." />
          <small>El cliente lo va a leer. {mantener.motivo.length}/300</small>
        </label>
        {mantener.error && <Aviso tono="rojo" icono={AlertTriangle}>{mantener.error}</Aviso>}
      </form>
    </HojaVista>
  );
}

export function ReportarConversacion({ reporte, error }) {
  const volver = () => reporte.abrir(false);
  return (
    <HojaVista
      titulo="Reportar esta conversación" bajada="Tu reporte es confidencial." onCerrar={volver} fijo={reporte.enviando}
      pie={<Botones form="vc-reporte" onVolver={volver} enviando={reporte.enviando} deshabilitado={!reporte.motivo} icono={Flag} texto="Enviar reporte" haciendo="Enviando…" />}
    >
      <form id="vc-reporte" className="vc-formulario" onSubmit={reporte.enviar}>
        <fieldset className="vc-motivos"><legend>¿Qué pasó?</legend>
          {MOTIVOS_REPORTE.map((motivo) => <label key={motivo}><input type="radio" name="reportReason" value={motivo} checked={reporte.motivo === motivo} onChange={(event) => reporte.setMotivo(event.target.value)} /><span>{motivo}</span></label>)}
        </fieldset>
        <label className="vp-campo">Cuéntanos más (opcional)<textarea rows="3" maxLength="500" value={reporte.detalle} onChange={(event) => reporte.setDetalle(event.target.value)} /><small>{reporte.detalle.length}/500</small></label>
        {error && <Aviso tono="rojo" icono={AlertTriangle}>{error}</Aviso>}
      </form>
    </HojaVista>
  );
}
