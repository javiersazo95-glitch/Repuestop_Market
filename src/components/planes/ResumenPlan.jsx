import React from 'react';
import { CalendarClock, CalendarDays, Check, Crown, Info, ReceiptText } from 'lucide-react';
import { Aviso, Estado } from '../vista';
import '../../styles/resumen-plan.css';

/**
 * Lo primero de «Mi plan» en los cuatro perfiles: qué plan es, cuánto vale, hasta cuándo, cuántos días quedan, el último pago, qué
 * incluye y qué se puede hacer con él. `resumen`: de `utils/resumenPlan`. `aviso`: reemplaza al del resumen. `sinComision`: hasta
 * cuándo no paga comisión por ser Fundadora. `children`: lo propio del perfil, sobre la lista de lo que incluye.
 */
export default function ResumenPlan({ resumen, sobre, aviso = resumen.aviso, incluye = [], sinComision, acciones, children }) {
  const { titulo, marca, precio, fecha, dias, textoDias, ultimo, nota } = resumen;
  return (
    <section className="vp-caja rp" aria-label="Tu plan">
      <header>
        <div>
          {sobre && <small>{sobre}</small>}
          <h3>{titulo} {marca && <Estado tono={marca.tono} icono={marca.tono === 'verde' ? Check : undefined}>{marca.texto}</Estado>}</h3>
        </div>
        {precio !== undefined && <p className="rp-precio">{precio ? <><strong>{precio.monto}</strong> {precio.cada}</> : <strong>Sin mensualidad</strong>}</p>}
      </header>
      {aviso && <p className="rp-aviso" role="status">{aviso}</p>}
      <dl className="rp-datos">
        <div>
          <dt><CalendarDays size={18} aria-hidden="true" /> {fecha.etiqueta}</dt>
          <dd>{fecha.valor}</dd>
          {fecha.detalle && <dd className="es-detalle">{fecha.detalle}</dd>}
        </div>
        {dias != null && <div><dt><CalendarClock size={18} aria-hidden="true" /> {dias > 1 ? 'Te quedan' : dias ? 'Te queda' : 'Tiempo'}</dt><dd>{textoDias}</dd></div>}
        {(ultimo || precio !== null) && (
          <div>
            <dt><ReceiptText size={18} aria-hidden="true" /> Último pago</dt>
            <dd className={ultimo ? undefined : 'es-frase'}>{ultimo ? ultimo.monto : 'Aún no has pagado'}</dd>
            {ultimo && <dd className="es-detalle">{ultimo.fecha}</dd>}
          </div>
        )}
      </dl>
      {nota && <Aviso icono={Info}>{nota}</Aviso>}
      {children}
      {incluye.length > 0 && (
        <div className="rp-incluye">
          <h4>Lo que incluye tu plan</h4>
          <ul>{incluye.map((texto) => <li key={texto}><Check size={17} aria-hidden="true" /><span>{texto}</span></li>)}</ul>
        </div>
      )}
      {sinComision && <p className="rp-fundadora"><Crown size={18} aria-hidden="true" /> Por ser Fundadora, no pagas comisión hasta el {sinComision}.</p>}
      {acciones && <div className="rp-acciones">{acciones}</div>}
    </section>
  );
}
