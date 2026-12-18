import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BadgePercent, CalendarClock, Check, ChevronLeft, ChevronRight, CreditCard, Gift, Loader2, Lock, ReceiptText, Wallet } from 'lucide-react';
import {
  cambiarTarjetaTallerApi, activarPlanTallerApi, elegirPlanTallerApi, getDiagnosticStatus, getDocumentoCobroTallerApi, getPlanTallerApi,
  getReferralsSummary, getWorkshopServices, prizeProgress, referralsInCycle, referralsProgress,
} from '../../services/workshopApi';
import { profilePath, ROUTES } from '../../routes/paths';
import { seccionTallerPath } from '../../utils/estudioTaller';
import { diasHasta, fechaLarga, historialCobros, montoCLP } from '../../utils/activacionTienda';
import { useAlVolver } from '../../hooks/useAlVolver';
import { consejoPlanTaller } from '../../utils/consejosPerfil';
import { Aviso, Cargando, Contadores, ErrorVista, Estado, VistaPerfil } from '../vista';
import Avance from './Avance';
import PlanTallerBaja from './PlanTallerBaja';
import { PlanTallerCabecera, PlanTallerCambio, PlanTallerElegir } from './PlanTallerOpciones';
import VisitasTaller from './VisitasTaller';
import '../../styles/vista-agenda.css';

/** Lo que Flow o el backend informan al volver (`?resultado=`). */
const AVISOS = {
  tarjeta_actualizada: 'Guardamos tu tarjeta nueva. Si tenías un cobro pendiente, lo intentaremos en ella.',
  tarjeta_no_inscrita: 'La tarjeta no quedó inscrita y no se hizo ningún cobro. Puedes intentarlo nuevamente.',
  baja: 'Tu baja quedó registrada: no habrá más cobros y tu taller dejó de aparecer en el buscador.',
  pago_rechazado: 'Tu banco rechazó el pago y no se hizo ningún cobro. Intenta con la misma tarjeta o con otra.',
  pendiente: 'Todavía estamos confirmando tu plan. No vuelvas a pagar: revisa esta página en unos minutos.',
  error: 'No pudimos terminar la activación. Pulsa el botón para continuar; si ya habías pagado, no se cobrará de nuevo.',
};

/** Cobros por pagina, igual que en «Mi plan» de las tiendas. */
const COBROS_POR_PAGINA = 4;

/**
 * Las dos misiones del taller. Con el plan, cada premio es un descuento en el próximo cobro, también si ya paga
 * (❌5, 18-dic): 1 al mes y 3 en 12 meses. El monto sale del backend (`premioMonto`).
 */
function Premios({ referidos, servicio }) {
  const porGratis = Number(servicio?.necesidadesPorGratis || 0);
  const hechas = porGratis - Number(servicio?.necesidadesParaProximoGratis || 0);
  const monto = Number(servicio?.premioMonto ?? referidos?.premioMonto ?? 0);
  if (!porGratis && !referidos) return null;
  return (
    <section className="vp-caja">
      <h3><Gift size={20} aria-hidden="true" /> Tus premios</h3>
      <p>{monto > 0
        ? `Cada premio te da ${montoCLP(monto)} de descuento en tu próximo cobro. Hasta 1 al mes y 3 al año.`
        : `Cada premio te da ${Number(servicio?.vigenciaDias || 30)} días de agendamiento gratis.`}</p>
      <div className="vg-premios">
        {porGratis > 0 && <Avance valor={hechas} meta={porGratis} parte={prizeProgress(servicio)} que="encargos de repuestos pagados" />}
        {referidos && (
          <Avance valor={referralsInCycle(referidos)} meta={referidos.porPremio} parte={referralsProgress(referidos)} que="compradores invitados">
            <Link className="vp-enlace" to={profilePath('invitar_compradores')}>Ver mi código QR</Link>
          </Avance>
        )}
      </div>
    </section>
  );
}

/**
 * Plan del taller (I16): activarlo con la tarjeta, ver cómo va, cambiar la tarjeta, pagar una mensualidad impaga y
 * darse de baja. Reemplaza al pago del Diagnóstico con Monedas cuando el plan está encendido (`taller.plan.activo`).
 * Los montos y la fecha del primer cobro salen del backend: aquí no hay cifras fijas.
 */
export default function ProfilePlanTallerPanel({ datos: inicial, onOpenAds }) {
  const [params, setParams] = useSearchParams();
  const resultado = params.get('resultado');
  const [datos, setDatos] = useState(inicial || null);
  const [servicio, setServicio] = useState(null);
  const [referidos, setReferidos] = useState(null);
  const [sinServicios, setSinServicios] = useState(false);
  const [error, setError] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [elegido, setElegido] = useState(null);

  const cargar = useCallback(async () => {
    try { setDatos(await getPlanTallerApi()); } catch (err) { setError(err?.message || 'No pudimos cargar tu plan.'); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);
  useAlVolver(Boolean(datos?.pagoPendienteUrl), cargar);
  useEffect(() => {
    let activo = true;
    getDiagnosticStatus().then((d) => { if (activo) setServicio(d); }).catch(() => {});
    getReferralsSummary().then((d) => { if (activo) setReferidos(d); }).catch(() => {});
    getWorkshopServices().then((d) => { if (activo) setSinServicios(Array.isArray(d) && d.length === 0); }).catch(() => {});
    return () => { activo = false; };
  }, []);

  const intentar = async (accion) => {
    setOcupado(true);
    setError('');
    try { await accion(); } catch (err) { setError(err?.message || 'No pudimos completar la operación. Intenta nuevamente.'); }
    setOcupado(false);
  };

  const planes = datos?.planes || [];
  const opcion = planes.find((p) => p.codigo === (elegido || datos?.planCodigo)) || planes[0] || null;

  const activar = () => intentar(async () => {
    const inicio = await activarPlanTallerApi({
      aceptaCondiciones: acepta,
      inscripcionMonto: datos.plan.inscripcionMonto,
      mensualidadMonto: opcion ? opcion.mensualidad : datos.plan.mensualidadMonto,
      aceptaCobroHoy: (opcion ? opcion.cobroHoy > 0 : Boolean(datos.cobraHoy)) && acepta,
      planCodigo: opcion?.codigo,
    });
    if (inicio.url) { window.location.assign(inicio.url); return; }
    setParams({ resultado: String(inicio.resultado).toLowerCase() }, { replace: true });
    await cargar();
  });

  const cambiarTarjeta = () => intentar(async () => {
    const inicio = await cambiarTarjetaTallerApi();
    if (inicio.url) window.location.assign(inicio.url);
  });

  /** El enlace es de un solo uso, así que se pide al hacer clic. */
  const verDocumento = (cobroId) => intentar(async () => {
    const { url } = await getDocumentoCobroTallerApi(cobroId);
    window.open(url, '_blank', 'noopener');
  });

  const trasLaBaja = async () => {
    // El aviso confirma la baja: la pantalla pasa de inmediato a la de activación.
    setParams({ resultado: 'baja' }, { replace: true });
    await cargar();
  };

  if (!datos) {
    return (
      <VistaPerfil vista="diagnostico" icono={CreditCard}>
        {error ? <ErrorVista titulo="No pudimos cargar tu plan" onReintentar={() => { setError(''); cargar(); }}>{error}</ErrorVista> : <Cargando filas={2} />}
      </VistaPerfil>
    );
  }

  const sus = datos.estadoSuscripcion;
  const activo = ['PRUEBA', 'ACTIVA', 'IMPAGA', 'PAUSADA'].includes(sus);
  const aviso = resultado ? AVISOS[resultado] : '';
  const marco = (contenido) => (
    <VistaPerfil vista="diagnostico" className="vg" icono={CreditCard} consejo={consejoPlanTaller(datos, sinServicios)}>
      {aviso && <div role="status"><Aviso tono={['pago_rechazado', 'error', 'tarjeta_no_inscrita'].includes(resultado) ? 'ambar' : 'azul'}>{aviso}</Aviso></div>}
      {contenido}
    </VistaPerfil>
  );
  const { plan } = datos;
  const actualDelPlan = planes.find((p) => p.codigo === (datos.planPendiente || datos.planCodigo));
  const montoMensual = !activo && opcion ? opcion.mensualidad : actualDelPlan ? actualDelPlan.mensualidad : plan.mensualidadMonto;
  const mensualidad = montoCLP(montoMensual);

  if (!activo) {
    // Quien ya tuvo el plan paga la mensualidad al activar: no vuelve a tener periodo gratis.
    // Con planes, `descuento` es el primer mes rebajado: hoy se paga menos que la mensualidad.
    const cargo = Number(opcion?.cobroHoy || 0);
    const descuento = cargo > 0 && cargo < Number(montoMensual);
    const vuelve = opcion ? cargo >= Number(montoMensual) : Boolean(datos.cobraHoy);
    const hoy = Number(plan.inscripcionMonto) + (opcion ? cargo : vuelve ? Number(plan.mensualidadMonto) : 0);
    // Sin inscripcion que sumar, hoy y los meses siguientes paga lo mismo: un solo paso.
    const unPaso = vuelve && Number(plan.inscripcionMonto) === 0;
    return marco(
      <>
        <PlanTallerCabecera titulo={opcion ? `Plan ${opcion.nombre}` : 'Activa el plan de tu taller'} plan={opcion} precio={mensualidad}
          estado="Actívalo para aparecer en el buscador, mostrar tu dirección y mapa, y recibir citas en línea."
          insignia={<Estado tono="ambar">Sin activar</Estado>}>
          <PlanTallerElegir planes={planes} elegido={opcion?.codigo} deshabilitado={ocupado}
            onElegir={(codigo) => {
              setElegido(codigo);
              setAcepta(false);
              // Queda guardado para la proxima visita; al activar se envia igual.
              elegirPlanTallerApi(codigo).catch(() => {});
            }} />
        </PlanTallerCabecera>

        <div className="vg-dos">
          <section className="vp-caja" aria-label="Cuánto pagas">
            <h3><Wallet size={20} aria-hidden="true" /> Cuánto pagas</h3>
            <ol className="vg-pagos">
              <li aria-current="step">
                <div><h4>{unPaso ? 'Hoy y cada mes' : 'Hoy'}</h4> <strong>{montoCLP(hoy)}</strong></div>
                <p>{descuento ? 'Primer mes con el descuento de lanzamiento.' : !vuelve ? 'Inscripción, pago único.'
                  : !unPaso ? 'Inscripción y primera mensualidad.' : 'Este plan se paga desde hoy.'}</p>
              </li>
              {!vuelve && !descuento && (
                <li>
                  <div><h4>{datos.dentroCupo ? `${plan.mesesGratis === 1 ? '1 mes' : `${plan.mesesGratis} meses`} sin mensualidad` : '30 días sin mensualidad'}</h4></div>
                  <p>Hasta el {fechaLarga(datos.primerCobro)}.</p>
                </li>
              )}
              {!unPaso && (
                <li>
                  <div><h4>{vuelve || descuento ? 'Desde el próximo mes' : `Desde el ${fechaLarga(datos.primerCobro)}`}</h4> <strong>{mensualidad}</strong></div>
                  <p>Cada mes. Puedes dar de baja tu plan en «Mi plan».</p>
                </li>
              )}
            </ol>
            <p className="vg-nota-pie">Montos con IVA incluido.</p>
          </section>

          <section className="vp-caja" aria-label="Activar">
            <h3><CreditCard size={20} aria-hidden="true" /> Activar mi plan</h3>
            {!datos.aprobado ? (
              <>
                <p>Tu taller debe estar acreditado para activar el plan.</p>
                {onOpenAds && <button type="button" className="vp-boton is-suave" onClick={onOpenAds}>Ir a Mi taller</button>}
              </>
            ) : (
              <>
                <label className="vg-acepto">
                  <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} disabled={ocupado} />
                  <span>Acepto las condiciones del plan y el cobro automático de estos montos en mi tarjeta.</span>
                </label>
                <Link className="vp-enlace" to={ROUTES.terms} target="_blank" rel="noopener">Leer las condiciones del plan</Link>
                {error && <Aviso tono="rojo">{error}</Aviso>}
                <button type="button" className="vp-boton" onClick={activar} disabled={!acepta || ocupado}>
                  {ocupado ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}
                  {vuelve || descuento ? 'Inscribir tarjeta y pagar' : 'Inscribir tarjeta y activar'}
                </button>
                <p className="vg-linea vg-nota-pie"><Lock size={16} aria-hidden="true" /> Inscribes tu tarjeta en la página segura de Flow. RepuesTop no ve ni guarda sus datos.</p>
              </>
            )}
          </section>
        </div>
      </>,
    );
  }

  const planActual = planes.find((p) => p.codigo === datos.planCodigo);
  const impaga = sus === 'IMPAGA';
  const pausada = sus === 'PAUSADA';
  const enPrueba = sus === 'PRUEBA' && Boolean(datos.primerCobro);
  const recien = resultado === 'activada';
  const dias = diasHasta(datos.primerCobro);
  // Medio y Avanzado no parten gratis: pagan la diferencia con el plan menor, o sea van con descuento.
  const pagadoEnPrueba = enPrueba
    ? (datos.cobros || []).filter((c) => c.estado === 'PAGADO').reduce((suma, c) => suma + Number(c.monto || 0), 0)
    : 0;
  const quedan = dias === 1 ? '1 día' : dias > 0 ? `${dias} días` : 'En curso';
  const historial = historialCobros(datos.cobros || []);
  const paginas = Math.max(1, Math.ceil(historial.length / COBROS_POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas - 1);
  const visibles = historial.slice(paginaActual * COBROS_POR_PAGINA, (paginaActual + 1) * COBROS_POR_PAGINA);
  const porPagar = historial.filter((c) => c.estado === 'Sin pagar');
  const titulo = impaga ? 'Tienes una mensualidad pendiente'
    : pausada ? 'Tu plan está en pausa'
      : recien ? '¡Tu plan está activo!' : 'Plan de tu taller';
  const estado = impaga
    ? (datos.plazoHasta
      ? `Tienes hasta el ${fechaLarga(datos.plazoHasta)} para pagar. Mientras tanto tu taller sigue visible.`
      : 'Tu taller dejó de aparecer en el buscador. Vuelve apenas se pague.')
    : pausada ? 'Tu cuenta está desactivada, así que no se cobra ni apareces en el buscador. Al reactivarla, el plan sigue solo.'
      : sinServicios ? 'Agrega al menos un servicio para aparecer en el buscador.'
        : 'Tu taller aparece en el buscador y recibe citas.';
  const tarjeta = datos.tarjetaTipo === 'AmericanExpress' ? 'Amex' : datos.tarjetaTipo || 'Tarjeta';

  return marco(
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

      <PlanTallerCabecera
        titulo={titulo === 'Plan de tu taller' && planActual ? `Plan ${planActual.nombre}` : titulo}
        nombre={titulo !== 'Plan de tu taller' ? planActual?.nombre : undefined}
        plan={planActual}
        precio={montoCLP(planActual ? planActual.mensualidad : plan.mensualidadMonto)}
        estado={estado}
        insignia={impaga ? <Estado tono="rojo">Por pagar</Estado> : pausada ? <Estado>En pausa</Estado> : <Estado tono="verde" icono={Check}>Activo</Estado>}
      >
        <div className="vp-ficha-acciones">
          {sinServicios && !impaga && !pausada && (
            <Link className="vp-boton" to={seccionTallerPath('servicios', '&nuevo=1')}>Agregar servicios</Link>
          )}
          <PlanTallerCambio datos={datos} onCambiado={cargar} />
        </div>
      </PlanTallerCabecera>

      {enPrueba && (
        <Contadores etiqueta="Tu próximo cobro" items={[
          pagadoEnPrueba > 0 && planActual
            ? { id: 'gratis', valor: quedan, texto: 'Primer mes con descuento', icono: BadgePercent, tono: 'verde', detalle: `Pagaste ${montoCLP(pagadoEnPrueba)} en vez de ${montoCLP(planActual.mensualidad)}.` }
            : { id: 'gratis', valor: quedan, texto: 'Sin mensualidad', icono: BadgePercent, tono: 'verde' },
          { id: 'cobro', valor: mensualidad, texto: 'Primera mensualidad', icono: CalendarClock, tono: 'azul', detalle: `El ${fechaLarga(datos.primerCobro)}, con cobro automático a tu tarjeta.` },
        ]} />
      )}

      <div className="vg-dos">
        <section className="vp-caja" aria-label="Tus cobros">
          <h3><ReceiptText size={20} aria-hidden="true" /> Tus cobros</h3>
          {historial.length === 0 ? <p>Todavía no tienes cobros.</p> : (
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
          )}
          {paginas > 1 && (
            <nav className="vg-paginas" aria-label="Páginas de cobros">
              <button type="button" className="vp-boton is-suave" aria-label="Cobros más nuevos" disabled={paginaActual === 0} onClick={() => setPagina(paginaActual - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
              <span>{paginaActual + 1} de {paginas}</span>
              <button type="button" className="vp-boton is-suave" aria-label="Cobros anteriores" disabled={paginaActual === paginas - 1} onClick={() => setPagina(paginaActual + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
            </nav>
          )}
        </section>

        <section className="vp-caja" aria-label="Cómo pagas">
          <h3><CreditCard size={20} aria-hidden="true" /> Cómo pagas</h3>
          <dl className="vp-cuentas">
            {!enPrueba && !pausada && <div><dt>Mensualidad</dt><dd>{mensualidad}</dd></div>}
            {datos.tarjetaUltimos4 && <div><dt>Tarjeta</dt><dd>{tarjeta} •••• {datos.tarjetaUltimos4}</dd></div>}
          </dl>
          {!pausada && (
            <button type="button" className="vp-boton is-suave" onClick={cambiarTarjeta} disabled={ocupado}>
              {ocupado ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <CreditCard size={17} aria-hidden="true" />} Cambiar tarjeta
            </button>
          )}
          {error && <Aviso tono="rojo">{error}</Aviso>}
          <PlanTallerBaja onBaja={trasLaBaja} />
        </section>
      </div>

      <VisitasTaller />

      {!impaga && !pausada && <Premios referidos={referidos} servicio={servicio} />}
    </>,
  );
}
