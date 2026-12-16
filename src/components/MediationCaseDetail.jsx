import React from 'react';
import { Car, CheckCircle2, ChevronRight, FileText, Flag, Gavel, Headphones, Image as ImageIcon, Lightbulb, MessageCircle, Package, ShieldCheck, Wallet } from 'lucide-react';
import { claimReasonLabel, sinCodigos } from '../data/claimReason';
import { buildMediationTimeline, refundStatusLabel, resolutionFavorLabel } from '../utils/mediationTimeline';
import { Aviso, Estado, FotoVista, Palabra } from './vista';
import { fechaCorta, fechaHora, pesos } from './conversacion/Conversacion';

/**
 * El detalle del caso: en el computador va al costado de los mensajes y en el celular en su propia ventana. Reúne en un
 * solo lugar cómo va el caso, la compra, el vehículo con la boleta, el reembolso y las fotos de cada parte.
 */

const ESTADO_PEDIDO = {
  PENDIENTE: 'Pendiente de pago', PAGADO: 'Por confirmar', EN_PREPARACION: 'En preparación', ENVIADO: 'Enviado',
  ENTREGADO: 'Entregado', FINALIZADO: 'Terminado', EN_MEDIACION: 'En mediación', CANCELADO: 'Cancelado',
};

const Dato = ({ nombre, children }) => (children ? <div><dt>{nombre}</dt><dd>{children}</dd></div> : null);

/** Los pasos del caso, con su fecha, y lo que viene. */
function Pasos({ pasos }) {
  return (
    <ol className="vc-linea">
      {pasos.map((paso) => (
        <li key={paso.key} className={`is-${paso.status}`}>
          <i aria-hidden="true" />
          <div>
            <strong>{paso.title}</strong>
            {paso.status === 'current' && <Estado tono="morado">Ahora</Estado>}
            {paso.status === 'pending' && <Estado>Lo que viene</Estado>}
            {paso.date && <time dateTime={paso.date}>{fechaHora(paso.date)}</time>}
            {paso.detail && <p>{sinCodigos(paso.detail)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function FotosDe({ titulo, fotos, vacio, onFoto }) {
  return (
    <div className="vc-fotos-de">
      <strong>{titulo}</strong>
      {fotos.length === 0 ? <p>{vacio}</p> : (
        <div className="vc-fotos">
          {fotos.map((foto, i) => <button type="button" key={foto.url || i} onClick={() => onFoto(foto.url)} aria-label={`Ver foto ${i + 1} de ${fotos.length}`}><FotoVista src={foto.url} icono={ImageIcon} /></button>)}
        </div>
      )}
    </div>
  );
}

/** Pasos del reembolso, contados a quien compró. */
function pasosReembolso(chat) {
  const pct = Number(chat?.porcentajeReembolso) || 100;
  return [
    `Pedimos a Flow, la empresa que procesa los pagos, que te devuelva el ${pct}% de tu compra en la tienda.`,
    // Flow devuelve a la tarjeta el monto total; una devolución parcial puede hacerla por transferencia.
    pct < 100
      ? 'Te llegará un correo de Flow (info@flow.cl) para aceptarlo. Como es una devolución parcial, puede pedirte tu cuenta bancaria para transferirte; si no, vuelve al mismo medio de pago. Demora entre 5 y 10 días hábiles.'
      : 'Te llegará un correo de Flow (info@flow.cl) para aceptarlo. El dinero vuelve al mismo medio con que pagaste, entre 5 y 10 días hábiles.',
    'Cuando esté listo, te mandamos el comprobante por correo. También puedes verlo en «Mis compras».',
  ];
}

export default function DetalleCaso({ chat, isBuyer, codigo, productPhoto, vehicles, resolved, isEscalated, otherPartyName, mias, suyas, sueltas, onPedido, onBoleta, onFoto, onAyuda }) {
  if (!chat) return null;
  const estado = resolved ? ['verde', CheckCircle2, chat.estadoMediacion ? 'Mediación resuelta' : 'Reclamo resuelto']
    : chat.estadoMediacion === 'CERRADA' ? ['gris', CheckCircle2, 'Caso cerrado']
      : isEscalated ? ['morado', Gavel, 'En mediación']
        : chat.motivo || chat.descripcion ? ['ambar', Flag, 'Reclamo abierto'] : ['azul', MessageCircle, 'Sin reclamo'];
  const pasos = buildMediationTimeline(chat, isBuyer, claimReasonLabel);
  const monto = isBuyer ? chat.pedidoTotal : (chat.montoTienda ?? chat.pedidoTotal);
  const extra = Math.max(0, Number(chat.pedidoItemsCount || 0) - 1);
  const reembolso = Number(chat.montoReembolso || 0);
  const favor = resolutionFavorLabel(chat.resolucionFavor, isBuyer);
  const conFotos = isEscalated || Boolean(chat.estadoMediacion) || mias.length > 0 || suyas.length > 0;
  const consejos = resolved
    ? ['El historial de esta conversación se conserva.', isBuyer ? 'Si la pieza vuelve a fallar, tienes garantía legal: pide ayuda a soporte.' : 'Si el cliente pide ayuda por garantía, soporte podría contactarte.']
    : isBuyer
      ? ['Cuenta el problema con detalle y manda fotos de la pieza y del empaque.', 'Conversa siempre por aquí: queda como respaldo.', 'Si no llegan a acuerdo, puedes pedir un mediador sin costo.']
      : ['Responde pronto: tu cliente ve tus mensajes al instante.', 'Pide fotos o datos del vehículo si necesitas confirmar que el repuesto le sirve.', 'Ofrece una solución concreta: cambiar la pieza, devolverla o reembolsar una parte.'];

  return (
    <>
      <section className="vc-caja">
        <h4>Cómo va el caso</h4>
        <div><Estado tono={estado[0]} icono={estado[1]}>{estado[2]}</Estado></div>
        {(favor || chat.resolucionOpcionLabel || chat.garantiaHasta || (!isEscalated && !chat.estadoMediacion && !resolved) || chat.codigoMediacion) && (
          <dl className="vp-datos">
            <Dato nombre="Resultado">{favor}</Dato>
            <Dato nombre="Decisión">{chat.resolucionOpcionLabel}</Dato>
            <Dato nombre="Número de caso">{chat.codigoMediacion}</Dato>
            {!isEscalated && !chat.estadoMediacion && !resolved && (
              <Dato nombre="Pedir un mediador">{chat.mediadorDisponible ? (chat.fechaLimiteMediador ? `Hasta el ${fechaCorta(chat.fechaLimiteMediador)}` : 'Disponible') : chat.recibidoAt ? 'El plazo venció' : 'Al recibir el producto'}</Dato>
            )}
            <Dato nombre="Garantía legal">{chat.garantiaHasta && `Hasta el ${fechaCorta(chat.garantiaHasta)}`}</Dato>
          </dl>
        )}
        {chat.motivoResolucion && <div className="vc-nota"><strong>Lo que dijo el mediador</strong><br />{sinCodigos(chat.motivoResolucion)}</div>}
        {chat.descripcionEscalacion && !resolved && <div className="vc-nota"><strong>Lo que se pidió al mediador</strong><br />{sinCodigos(chat.descripcionEscalacion)}</div>}
        {pasos.length > 0 && <Pasos pasos={pasos} />}
      </section>

      {reembolso > 0 && (
        <section className="vc-caja">
          <h4><Wallet size={18} aria-hidden="true" /> Reembolso</h4>
          <dl className="vp-datos"><Dato nombre="Monto">{pesos(Math.round(reembolso))}</Dato><Dato nombre="Estado">{refundStatusLabel(chat.estadoReembolso)}</Dato></dl>
          {isBuyer && <ol className="vc-numeros">{pasosReembolso(chat).map((paso) => <li key={paso}>{paso}</li>)}</ol>}
        </section>
      )}

      <section className="vc-caja">
        <h4>{isBuyer ? 'Tu compra' : 'La venta'}</h4>
        <button type="button" className="vc-producto" onClick={onPedido}>
          <span className="vp-ficha-foto"><FotoVista src={productPhoto} icono={Package} /></span>
          <span><strong>{chat.productoNombre || 'Repuesto'}</strong>{extra > 0 && <small>y {extra} {extra === 1 ? 'producto más' : 'productos más'}</small>}<b>Ver {isBuyer ? 'la compra' : 'la venta'} <ChevronRight size={16} aria-hidden="true" /></b></span>
        </button>
        <dl className="vp-datos">
          <Dato nombre="Pedido">{codigo}</Dato>
          <Dato nombre="Estado">{ESTADO_PEDIDO[String(chat.estadoPedido || '').toUpperCase()]}</Dato>
          <Dato nombre={isBuyer ? 'Pagaste' : 'Monto de tu venta'}>{monto != null && pesos(Math.round(Number(monto) || 0))}</Dato>
        </dl>
      </section>

      <section className="vc-caja">
        <h4>{vehicles.length > 1 ? `Vehículos (${vehicles.length})` : 'Vehículo'} y boleta</h4>
        {vehicles.length === 0 && <p>{isBuyer ? 'No indicaste un vehículo en esta compra.' : 'El cliente no indicó su vehículo en esta compra.'}</p>}
        {vehicles.map((vehiculo, i) => (
          <div key={`${vehiculo.patente || vehiculo.chasis || ''}-${i}`} className="vc-vehiculo">
            <strong><Car size={18} aria-hidden="true" /> {[vehiculo.marca, vehiculo.modelo, vehiculo.version, vehiculo.anio].filter(Boolean).join(' ') || 'Marca y modelo sin identificar'}</strong>
            <dl className="vp-datos">
              <Dato nombre={<Palabra id="patente">Patente</Palabra>}>{vehiculo.patente || 'No informada'}</Dato>
              <Dato nombre={<Palabra id="chasis">Chasis</Palabra>}><span className="vc-copiable">{vehiculo.chasis || 'No identificado'}</span></Dato>
              <Dato nombre="Repuestos para este vehículo">{vehiculo.repuestos?.length > 0 && vehiculo.repuestos.join(' · ')}</Dato>
            </dl>
          </div>
        ))}
        {!isBuyer && vehicles.some((vehiculo) => vehiculo.patente) && <p>La patente se ve a medias para cuidar los datos del cliente. Con el chasis basta para revisar el repuesto.</p>}
        {chat.boletaVentaDisponible
          ? <button type="button" className="vp-boton is-suave" onClick={onBoleta}><FileText size={18} aria-hidden="true" /> Ver la boleta</button>
          : <Aviso tono="gris" icono={FileText}>{isBuyer ? 'La tienda todavía no sube la boleta de esta compra.' : 'Todavía no subes la boleta de esta venta.'}</Aviso>}
      </section>

      {conFotos && (
        <section className="vc-caja">
          <h4>Fotos del caso</h4>
          <FotosDe titulo="Las tuyas" fotos={mias} vacio="Aún no mandas fotos." onFoto={onFoto} />
          <FotosDe titulo={`De ${otherPartyName}`} fotos={suyas} vacio="Aún no manda fotos." onFoto={onFoto} />
          {sueltas.length > 0 && <FotosDe titulo="Otras del caso" fotos={sueltas} onFoto={onFoto} />}
        </section>
      )}

      <section className="vc-caja">
        <h4>{resolved ? <ShieldCheck size={18} aria-hidden="true" /> : <Lightbulb size={18} aria-hidden="true" />} {resolved ? 'Para tener en cuenta' : 'Para resolverlo rápido'}</h4>
        <ul className="vc-consejos">{consejos.map((consejo) => <li key={consejo}>{consejo}</li>)}</ul>
        <button type="button" className="vp-enlace" onClick={onAyuda}><Headphones size={18} aria-hidden="true" /> Centro de ayuda</button>
      </section>
    </>
  );
}
