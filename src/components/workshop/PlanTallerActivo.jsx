import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, CalendarClock, Check, ChevronLeft, ChevronRight, Clock, CreditCard, Loader2, ReceiptText, Search, Wallet } from 'lucide-react';
import { cambiarPlanTallerApi, cambiarTarjetaTallerApi, getDocumentoCobroTallerApi } from '../../services/workshopApi';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { seccionTallerPath } from '../../utils/estudioTaller';
import { diasHasta, fechaLarga, historialCobros, montoCLP, proximoCobroTaller } from '../../utils/activacionTienda';
import { sumarDias } from '../../utils/calendarioCuenta';
import { Aviso, Estado } from '../vista';
import { useCitasDelPlan } from './CitasDelPlan';
import CancelarPlan, { textoCancelado } from '../planes/CancelarPlan';
import { ultimoDia } from '../../utils/planGarage';
import { loQueIncluye } from '../../utils/planesPerfil';
import { PlanTallerCambio } from './PlanTallerOpciones';
import { usePlanesTaller } from './planesRegistro';
import PremiosTaller from './PremiosTaller';
import VisitasTaller from './VisitasTaller';

/** Cobros por página, igual que en «Mi plan» de las tiendas. */
const COBROS_POR_PAGINA = 4;
const dias = (n) => (n === 1 ? '1 día' : `${n} días`);

/** Una fila de «Tu taller hoy»: qué pasa y, si falta algo, el botón para resolverlo. */
function Fila({ listo, Icono, titulo, detalle, children }) {
  return (
    <li className={listo ? '' : 'is-falta'}>
      <i aria-hidden="true">{listo ? <Check size={20} strokeWidth={3} /> : <Icono size={20} />}</i>
      <div><strong>{titulo}</strong>{detalle && <small>{detalle}</small>}</div>
      {children}
    </li>
  );
}

/** Los pasos de los pagos, de hoy en adelante, con palabras simples. */
function Linea({ pasos }) {
  return (
    <ol className="vg-mp-linea">
      {pasos.filter(Boolean).map((p) => (
        <li key={p.cuando} aria-current={p.ahora ? 'step' : undefined}>
          <small>{p.cuando}</small>
          <b>{p.que}</b>
          {p.monto && <strong>{p.monto}</strong>}
          {p.detalle && <p>{p.detalle}</p>}
        </li>
      ))}
    </ol>
  );
}

/**
 * «Mi plan» del taller con el plan contratado, en el orden en que se lee: qué plan tiene y cómo está su taller, cuándo y
 * cuánto paga, qué incluye, quién lo mira y sus premios. Cancelar queda al final, sin destacar.
 */
export default function PlanTallerActivo({ datos, resultado, pedido, sinServicios, onOpenAds, onCambiado, onCancelar }) {
  const citas = useCitasDelPlan();
  const { permitido } = usePermisosCuenta();
  const { perfil } = usePlanesTaller();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [pagina, setPagina] = useState(0);

  const intentar = async (accion) => {
    setOcupado(true);
    setError('');
    try { await accion(); } catch (err) { setError(err?.message || 'No pudimos completar la operación. Intenta nuevamente.'); }
    setOcupado(false);
  };
  const cambiarTarjeta = () => intentar(async () => {
    const inicio = await cambiarTarjetaTallerApi();
    if (inicio.url) window.location.assign(inicio.url);
  });
  /** El enlace es de un solo uso, así que se pide al hacer clic. */
  const verDocumento = (cobroId) => intentar(async () => {
    const { url } = await getDocumentoCobroTallerApi(cobroId);
    window.open(url, '_blank', 'noopener');
  });

  const sus = datos.estadoSuscripcion;
  const impaga = sus === 'IMPAGA';
  const pausada = sus === 'PAUSADA';
  // Cancelado: lo sigue usando hasta ese día.
  const cancelado = datos.terminaEl ? ultimoDia(datos.terminaEl) : '';
  const enPrueba = sus === 'PRUEBA' && Boolean(datos.primerCobro);
  const planActual = (datos.planes || []).find((p) => p.codigo === datos.planCodigo);
  // Lo que se le cobra de verdad: puede venir de antes de que cambiara el precio de lista.
  const mensualidad = montoCLP(datos.plan.mensualidadMonto);
  // Lo más nuevo arriba: el último pago y lo pendiente se ven primero.
  const fecha = (c) => String(c.periodoDesde || c.pagadoAt || '');
  const historial = historialCobros([...(datos.cobros || [])].sort((x, y) => fecha(y).localeCompare(fecha(x))));
  const pagados = (datos.cobros || []).filter((c) => c.estado === 'PAGADO');
  // Medio y Avanzado no parten gratis: pagan la diferencia con el plan menor, o sea van con descuento.
  const pagadoEnPrueba = enPrueba ? pagados.reduce((suma, c) => suma + Number(c.monto || 0), 0) : 0;
  const quedan = diasHasta(datos.primerCobro);
  const proximo = enPrueba ? datos.primerCobro : proximoCobroTaller(datos);
  const ultimo = historial.find((c) => c.estado === 'Pagado');
  const porPagar = historial.filter((c) => c.estado === 'Sin pagar');
  const tarjeta = `${datos.tarjetaTipo === 'AmericanExpress' ? 'Amex' : datos.tarjetaTipo || 'Tarjeta'} •••• ${datos.tarjetaUltimos4 || ''}`.trim();
  const incluye = loQueIncluye(perfil, planActual?.codigo);
  const volverAActivar = () => intentar(async () => {
    await cambiarPlanTallerApi({ planCodigo: datos.planCodigo, cargoHoy: 0 });
    await onCambiado();
  });

  const frase = cancelado ? textoCancelado(cancelado) : impaga
    ? (datos.plazoHasta ? `Paga hasta el ${fechaLarga(datos.plazoHasta)} o cambia tu tarjeta para conservar tu plan. Si no, pasas al Gratis.`
      : 'Tu taller está en el Gratis. Paga tu mensualidad o cambia tu tarjeta para recuperar tu plan.')
    : pausada ? 'Tu cuenta está desactivada: no se cobra ni apareces en el buscador. Al reactivarla, el plan sigue solo.'
      : enPrueba ? (pagadoEnPrueba > 0
        ? `Este primer mes pagaste ${montoCLP(pagadoEnPrueba)}. Desde el ${fechaLarga(proximo)} pagas ${mensualidad} al mes.`
        : `Tu primer mes es gratis. El ${fechaLarga(proximo)} se cobran ${mensualidad} a tu tarjeta, y después lo mismo cada mes.`)
        : `Pagas ${mensualidad} al mes con tu tarjeta.${proximo ? ` Tu próximo cobro es el ${fechaLarga(proximo)}.` : ''}`;

  const pasos = impaga || pausada || cancelado ? [] : enPrueba ? [
    { cuando: 'Ahora', que: pagadoEnPrueba > 0 ? 'Primer mes con descuento' : 'Primer mes gratis', detalle: quedan > 0 ? `Te quedan ${dias(quedan)}.` : null, ahora: true },
    { cuando: fechaLarga(proximo), que: 'Primer cobro', monto: mensualidad, detalle: 'Automático a tu tarjeta.' },
    { cuando: 'Después', que: 'Cada mes', monto: mensualidad, detalle: 'Puedes cambiar de plan cuando quieras.' },
  ] : [
    ultimo && { cuando: 'Último pago', que: ultimo.fecha, monto: ultimo.monto, detalle: ultimo.concepto },
    proximo && { cuando: 'Próximo cobro', que: fechaLarga(proximo), monto: mensualidad, detalle: 'Automático a tu tarjeta.', ahora: true },
    { cuando: 'Después', que: 'Cada mes', monto: mensualidad, detalle: 'Puedes cambiar de plan cuando quieras.' },
  ];

  const paginas = Math.max(1, Math.ceil(historial.length / COBROS_POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas - 1);
  const visibles = historial.slice(paginaActual * COBROS_POR_PAGINA, (paginaActual + 1) * COBROS_POR_PAGINA);
  const visible = !pausada && !sinServicios;

  return (
    <>
      {impaga && datos.pagoPendienteUrl && (
        <section className="vp-caja vg-pagar" aria-label="Total pendiente">
          <p>
            Total pendiente
            <strong>{porPagar.length === 1 ? porPagar[0].monto : mensualidad}</strong>
            <small>Flow se abre en otra pestaña. Al volver, esta página se actualiza sola.</small>
          </p>
          <a className="vp-boton" href={datos.pagoPendienteUrl} target="_blank" rel="noopener noreferrer">Pagar ahora</a>
        </section>
      )}

      <section className="vp-caja vg-mp" aria-label="Tu plan">
        <div className="vg-mp-cabeza">
          <div>
            <p className="vg-mp-chapa">
              {resultado === 'activada' ? '¡Listo! Tu plan quedó activo' : 'Tu plan'}
              {impaga ? <Estado tono="rojo">Por pagar</Estado> : pausada ? <Estado>En pausa</Estado> : cancelado ? <Estado tono="ambar">Cancelado</Estado> : <Estado tono="verde" icono={Check}>Activo</Estado>}
            </p>
            <h3>{planActual ? `Plan ${planActual.nombre}` : 'Plan de tu taller'}</h3>
            <p className="vg-mp-precio"><strong>{mensualidad}</strong> al mes, IVA incluido</p>
          </div>
          <div className="vg-mp-acciones">
            {cancelado
              ? <button type="button" className="vp-boton" onClick={volverAActivar} disabled={ocupado}>{ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} Volver a activar</button>
              : <PlanTallerCambio datos={datos} pedido={pedido} onCambiado={onCambiado} />}
          </div>
        </div>
        <p className="vg-mp-frase" role="status">{frase}</p>

        {!pausada && (
          <>
            <h4 className="vg-mp-titulo">Tu taller hoy</h4>
            <ul className="vg-mp-estado">
              <Fila listo={visible} Icono={Search}
                titulo={visible ? 'Apareces en el buscador de talleres' : 'Todavía no apareces en el buscador'}
                detalle={sinServicios ? 'Falta que agregues al menos un servicio.' : 'Los compradores te encuentran por comuna y servicio.'}>
                {sinServicios && <Link className="vp-boton" to={seccionTallerPath('servicios', '&nuevo=1')}>Agregar servicios</Link>}
              </Fila>
              {citas.estado && permitido('citas.max_mes') && (
                <Fila listo={citas.estado === 'encendidas'} Icono={citas.estado === 'horario' ? Clock : CalendarClock}
                  titulo={citas.estado === 'encendidas' ? 'Recibes citas en línea' : citas.estado === 'horario' ? 'Falta tu horario para recibir citas' : 'Tus citas en línea están apagadas'}
                  detalle={citas.error || (citas.estado === 'encendidas' ? 'Tus clientes piden hora dentro de tu horario.' : citas.estado === 'horario' ? 'De ahí salen las horas que puede pedir un cliente.' : 'Van incluidas en tu plan: enciéndelas.')}>
                  {citas.estado === 'horario' && onOpenAds && <button type="button" className="vp-boton" onClick={onOpenAds}>Registrar horario</button>}
                  {citas.estado === 'apagadas' && (
                    <button type="button" className="vp-boton" onClick={citas.encender} disabled={citas.ocupado}>
                      {citas.ocupado ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <CalendarCheck size={17} aria-hidden="true" />} Encender citas
                    </button>
                  )}
                </Fila>
              )}
            </ul>
          </>
        )}
      </section>

      <section className="vp-caja vg-mp-pagos" aria-label="Tus pagos">
        <h3><Wallet size={20} aria-hidden="true" /> Tus pagos</h3>
        {pasos.length > 0 && <Linea pasos={pasos} />}
        <div className="vg-mp-tarjeta">
          <p><CreditCard size={20} aria-hidden="true" /> <span>Pagas con <b>{tarjeta}</b></span></p>
          {!pausada && (
            <button type="button" className="vp-boton is-suave" onClick={cambiarTarjeta} disabled={ocupado}>
              {ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} Cambiar tarjeta
            </button>
          )}
        </div>
        {error && <Aviso tono="rojo">{error}</Aviso>}
        {historial.length > 0 && (
          <div className="vg-mp-historial">
            <h4><ReceiptText size={18} aria-hidden="true" /> Lo que has pagado</h4>
            <ul className="vg-cobros">
              {visibles.map((c) => (
                <li key={c.clave}>
                  <div>
                    <strong>{c.concepto}</strong>
                    <small>{c.fecha}</small>
                    {c.documento && <small>{c.documento} <button type="button" className="vp-enlace" onClick={() => verDocumento(c.id)} disabled={ocupado} aria-label={`Ver ${c.documento}`}>Ver</button></small>}
                  </div>
                  <div>
                    <strong>{c.monto}</strong>
                    <Estado tono={{ Pagado: 'verde', 'Sin pagar': 'rojo', 'En proceso': 'ambar' }[c.estado]}>{c.estado}</Estado>
                  </div>
                </li>
              ))}
            </ul>
            {paginas > 1 && (
              <nav className="vg-paginas" aria-label="Páginas de cobros">
                <button type="button" className="vp-boton is-suave" aria-label="Cobros más nuevos" disabled={paginaActual === 0} onClick={() => setPagina(paginaActual - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
                <span>{paginaActual + 1} de {paginas}</span>
                <button type="button" className="vp-boton is-suave" aria-label="Cobros anteriores" disabled={paginaActual === paginas - 1} onClick={() => setPagina(paginaActual + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
              </nav>
            )}
          </div>
        )}
        {!cancelado && <div className="vg-mp-pie"><CancelarPlan perfil="talleres" impago={impaga} hasta={proximo ? sumarDias(proximo, -1) : ''} onCancelar={onCancelar} /></div>}
      </section>

      <div className="vg-dos is-iguales">
        {incluye.length > 0 && (
          <section className="vp-caja" aria-label="Lo que incluye tu plan">
            <h3><Check size={20} aria-hidden="true" /> Lo que incluye tu plan</h3>
            <ul className="vg-incluye is-gana">
              {incluye.map((texto) => <li key={texto}><Check size={17} aria-hidden="true" /> {texto}</li>)}
            </ul>
          </section>
        )}
        <VisitasTaller />
      </div>

      {!impaga && !pausada && <PremiosTaller />}
    </>
  );
}
