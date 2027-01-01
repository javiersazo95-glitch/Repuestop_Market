import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, CalendarClock, Check, ChevronLeft, ChevronRight, Clock, CreditCard, Loader2, ReceiptText, Search, Wallet } from 'lucide-react';
import { cambiarPlanTallerApi, cambiarTarjetaTallerApi, getDocumentoCobroTallerApi } from '../../services/workshopApi';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { seccionTallerPath } from '../../utils/estudioTaller';
import { diasHasta, historialCobros, montoCLP } from '../../utils/activacionTienda';
import { sumarDias } from '../../utils/calendarioCuenta';
import { Aviso, Estado } from '../vista';
import { useCitasDelPlan } from './CitasDelPlan';
import CancelarPlan, { textoCancelado } from '../planes/CancelarPlan';
import ResumenPlan from '../planes/ResumenPlan';
import { compararPlanesPath } from '../../routes/paths';
import { resumenTaller } from '../../utils/resumenPlan';
import { ultimoDia } from '../../utils/planGarage';
import { loQueIncluye } from '../../utils/planesPerfil';
import { PlanTallerCambio } from './PlanTallerOpciones';
import { usePlanesTaller } from './planesRegistro';
import PremiosTaller from './PremiosTaller';
import VisitasTaller from './VisitasTaller';

/** Cobros por página, igual que en «Mi plan» de las tiendas. */
const COBROS_POR_PAGINA = 4;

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

/**
 * «Mi plan» del taller con el plan contratado, en el orden en que se lee: el resumen con sus fechas y botones, cómo está su
 * taller, con qué tarjeta paga y lo que ha pagado, quién lo mira y sus premios.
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
  const planActual = (datos.planes || []).find((p) => p.codigo === datos.planCodigo);
  // Lo que se le cobra de verdad: puede venir de antes de que cambiara el precio de lista.
  const mensualidad = montoCLP(datos.plan.mensualidadMonto);
  // Lo más nuevo arriba: el último pago y lo pendiente se ven primero.
  const fecha = (c) => String(c.periodoDesde || c.pagadoAt || '');
  const historial = historialCobros([...(datos.cobros || [])].sort((x, y) => fecha(y).localeCompare(fecha(x))));
  // Cancelado, lo usa hasta el día antes de la mensualidad que ya no se cobra.
  // En pausa no hay próximo cobro: llega hasta el fin de lo último que pagó, si aún no pasa.
  const pagadoHasta = pausada ? (datos.cobros || []).filter((c) => c.estado === 'PAGADO' && c.periodoHasta).map((c) => c.periodoHasta).sort().at(-1) : '';
  const termina = sus === 'PRUEBA' ? datos.primerCobro : datos.proximoCobro;
  const usaHasta = termina ? sumarDias(termina, -1) : pagadoHasta && diasHasta(pagadoHasta) > 0 ? pagadoHasta : '';
  const porPagar = historial.filter((c) => c.estado === 'Sin pagar');
  const tarjeta = `${datos.tarjetaTipo === 'AmericanExpress' ? 'Amex' : datos.tarjetaTipo || 'Tarjeta'} •••• ${datos.tarjetaUltimos4 || ''}`.trim();
  const incluye = loQueIncluye(perfil, planActual?.codigo);
  const volverAActivar = () => intentar(async () => {
    await cambiarPlanTallerApi({ planCodigo: datos.planCodigo, cargoHoy: 0 });
    await onCambiado();
  });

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

      <ResumenPlan
        resumen={resumenTaller(datos)}
        sobre={resultado === 'activada' ? '¡Listo! Tu plan quedó activo' : null}
        aviso={cancelado ? textoCancelado(cancelado) : undefined}
        incluye={incluye}
        acciones={(
          <>
            {cancelado
              ? <button type="button" className="vp-boton" onClick={volverAActivar} disabled={ocupado}>{ocupado && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} Volver a activar</button>
              : <PlanTallerCambio datos={datos} pedido={pedido} onCambiado={onCambiado} />}
            <Link className="vp-boton is-suave" to={compararPlanesPath()}>Ver los demás planes</Link>
            {!cancelado && <CancelarPlan perfil="talleres" impago={impaga} hasta={usaHasta} onCancelar={onCancelar} />}
          </>
        )}
      />

      {!pausada && (
        <section className="vp-caja vg-mp" aria-label="Tu taller hoy">
          <h3>Tu taller hoy</h3>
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
        </section>
      )}

      <section className="vp-caja vg-mp-pagos" aria-label="Tus pagos">
        <h3><Wallet size={20} aria-hidden="true" /> Tus pagos</h3>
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
      </section>

      <VisitasTaller />

      {!impaga && !pausada && <PremiosTaller />}
    </>
  );
}
