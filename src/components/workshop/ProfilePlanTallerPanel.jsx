import VisitasTaller from './VisitasTaller';
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CreditCard, Loader2 } from 'lucide-react';
import {
  cambiarTarjetaTallerApi, activarPlanTallerApi, getDiagnosticStatus, getDocumentoCobroTallerApi, getPlanTallerApi,
  getReferralsSummary, prizeProgress, referralsInCycle, referralsProgress,
} from '../../services/workshopApi';
import { ROUTES } from '../../routes/paths';
import { diasHasta, fechaLarga, historialCobros, montoCLP } from '../../utils/activacionTienda';
import { useAlVolver } from '../../hooks/useAlVolver';
import PlanTallerBaja from './PlanTallerBaja';
import { PlanTallerCambio, PlanTallerElegir } from './PlanTallerOpciones';
import '../../styles/activar-tienda.css';
import PlanFranja, { PlanEstado } from '../PlanFranja';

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

/** Los dos caminos para sumar días sin mensualidad: se ven aquí porque corren la fecha del primer cobro. */
function Premios({ referidos, servicio, enCobro }) {
  const porGratis = Number(servicio?.necesidadesPorGratis || 0);
  const hechas = porGratis - Number(servicio?.necesidadesParaProximoGratis || 0);
  const dias = Number(servicio?.vigenciaDias || 30);
  if (!porGratis && !referidos) return null;
  return (
    <section className="at-plan-caja at-premios">
      <div>
        <h2>{enCobro ? 'Tus premios' : 'Suma días sin mensualidad'}</h2>
        <p>{enCobro
          ? 'Con tu plan ya en cobro, un premio no cambia tus pagos: solo corre el primer cobro de quien está en el período sin mensualidad.'
          : `Cada premio corre tu primer cobro ${dias} días.`}</p>
      </div>
      {porGratis > 0 && (
        <div>
          <div className="at-barra" role="progressbar" aria-label="Encargos de repuestos" aria-valuemin={0} aria-valuemax={porGratis} aria-valuenow={hechas}>
            <div style={{ width: `${Math.round(prizeProgress(servicio) * 100)}%` }} />
          </div>
          <p>Encargos de repuestos pagados: {hechas}/{porGratis}.</p>
        </div>
      )}
      {referidos && (
        <div>
          <div className="at-barra" role="progressbar" aria-label="Compradores invitados" aria-valuemin={0} aria-valuemax={referidos.porPremio} aria-valuenow={referralsInCycle(referidos)}>
            <div style={{ width: `${Math.round(referralsProgress(referidos) * 100)}%` }} />
          </div>
          <p>Compradores invitados: {referralsInCycle(referidos)}/{referidos.porPremio}. <Link to={ROUTES.profile + '/invitar_compradores'}>Ver mi código QR</Link></p>
        </div>
      )}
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
      <section className="at-plan">
        {error
          ? <p className="at-aviso at-aviso-error" role="alert">No pudimos cargar tu plan. {error}</p>
          : <p className="at-plan-vacio"><Loader2 size={18} className="spin" /> Cargando…</p>}
      </section>
    );
  }

  const sus = datos.estadoSuscripcion;
  const activo = ['PRUEBA', 'ACTIVA', 'IMPAGA', 'PAUSADA'].includes(sus);
  const aviso = resultado ? AVISOS[resultado] : '';
  const { plan } = datos;
  const actualDelPlan = planes.find((p) => p.codigo === (datos.planPendiente || datos.planCodigo));
  const montoMensual = !activo && opcion ? opcion.mensualidad : actualDelPlan ? actualDelPlan.mensualidad : plan.mensualidadMonto;
  const mensualidad = montoCLP(montoMensual);
  const alerta = error && <p className="at-aviso at-aviso-error at-plan-aviso" role="alert">{error}</p>;

  if (!activo) {
    // Quien ya tuvo el plan paga la mensualidad al activar: no vuelve a tener periodo gratis.
    // Con planes, `descuento` es el primer mes rebajado: hoy se paga menos que la mensualidad.
    const cargo = Number(opcion?.cobroHoy || 0);
    const descuento = cargo > 0 && cargo < Number(montoMensual);
    const vuelve = opcion ? cargo >= Number(montoMensual) : Boolean(datos.cobraHoy);
    const hoy = Number(plan.inscripcionMonto) + (opcion ? cargo : vuelve ? Number(plan.mensualidadMonto) : 0);
    const sinPago = hoy === 0;
    // Sin inscripcion que sumar, hoy y los meses siguientes paga lo mismo: un solo paso.
    const unPaso = vuelve && Number(plan.inscripcionMonto) === 0;
    return (
      <section className="at-plan">
        <header className="at-rev-cabecera at-plan-cabecera">
          <h1>Activa el plan de tu taller</h1>
          <p>Con el plan tu taller aparece en el buscador, muestra su dirección y mapa, y recibe citas en línea.</p>
        </header>

        {aviso && <p className="at-aviso at-plan-aviso" role="status">{aviso}</p>}

        {planes.length > 1 && (
          <PlanTallerElegir planes={planes} elegido={opcion?.codigo} deshabilitado={ocupado}
            onElegir={(codigo) => { setElegido(codigo); setAcepta(false); }} />
        )}

        <ol className="at-rev-pasos at-act-pasos at-plan-caja at-plan-pasos" style={vuelve || descuento ? { '--pasos': 2 } : undefined}>
          <li className="actual" aria-current="step">
            <span className="at-rev-marca" />
            <h2 className="at-act-fila">{unPaso ? 'Hoy y cada mes' : 'Hoy'} <strong>{montoCLP(hoy)}</strong></h2>
            <p>{descuento ? 'Primer mes con el descuento de lanzamiento.' : !vuelve ? 'Inscripción, pago único.'
              : !unPaso ? 'Inscripción y primera mensualidad.' : 'Este plan se paga desde hoy.'}</p>
          </li>
          {!vuelve && !descuento && (
            <li>
              <span className="at-rev-marca" />
              <h2>{datos.dentroCupo ? `${plan.mesesGratis === 1 ? '1 mes' : `${plan.mesesGratis} meses`} sin mensualidad` : '30 días sin mensualidad'}</h2>
              <p>Hasta el {fechaLarga(datos.primerCobro)}.</p>
            </li>
          )}
          {!unPaso && (
            <li>
              <span className="at-rev-marca" />
              <h2 className="at-act-fila">{vuelve || descuento ? 'Desde el próximo mes' : 'Desde entonces'} <strong>{mensualidad}</strong></h2>
              <p>Cada mes, con cobro automático.</p>
            </li>
          )}
        </ol>

        <div className="at-plan-columnas">
          <section className="at-plan-caja at-plan-cobros">
            <h2>Tu tarjeta</h2>
            {!datos.aprobado ? (
              <div className="at-plan-contrato">
                <p>Tu taller debe estar acreditado para activar el plan.</p>
                {onOpenAds && <button type="button" className="at-boton at-boton-secundario" onClick={onOpenAds}>Ir a Mi taller</button>}
              </div>
            ) : (
              <div className="at-plan-contrato">
                <Link className="at-enlace" to={ROUTES.terms} target="_blank" rel="noopener">Leer las condiciones del plan</Link>
                <p>
                  {descuento
                    ? `Al inscribirla autorizas el cobro de ${montoCLP(hoy)} hoy y, desde el próximo mes, ${mensualidad} automático.`
                    : vuelve
                    ? `Al inscribirla autorizas el cobro de ${mensualidad} hoy y luego el cobro automático cada mes.`
                    : `Al inscribirla autorizas el cobro automático de ${mensualidad} al mes, desde el ${fechaLarga(datos.primerCobro)}.`}{' '}
                  Se inscribe en la página segura de Flow; RepuesTop no ve ni guarda los datos de tu tarjeta.
                </p>
                <label className="at-acepto">
                  <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} disabled={ocupado} />
                  <span>Acepto las condiciones del plan: {vuelve ? `${mensualidad} hoy y cada mes` : `${mensualidad} al mes`} con cobro automático. Puedo darme de baja cuando quiera.</span>
                </label>
              </div>
            )}
          </section>

          <aside className="at-plan-caja at-plan-resumen">
            <h2>Tu plan</h2>
            <dl className="at-plan-datos">
              <div><dt>Inscripción</dt><dd>{montoCLP(plan.inscripcionMonto)}</dd></div>
              <div><dt>Mensualidad</dt><dd>{mensualidad}</dd></div>
              <div><dt>Primer cobro</dt><dd>{vuelve || descuento ? 'Hoy' : fechaLarga(datos.primerCobro)}</dd></div>
            </dl>
          </aside>
        </div>

        {datos.aprobado && (
          <>
            {alerta}
            <div className="at-plan-caja at-plan-pagar">
              <p>
                {sinPago ? 'Hoy no pagas nada' : !vuelve && !descuento ? 'Hoy pagas la inscripción' : 'Hoy pagas'}
                <strong>{montoCLP(hoy)}</strong>
                <small>Montos con IVA incluido.</small>
              </p>
              <button type="button" className="at-boton at-boton-principal" onClick={activar} disabled={!acepta || ocupado}>
                {ocupado ? <Loader2 size={18} className="spin" /> : <CreditCard size={18} />}
                {vuelve || descuento ? 'Inscribir tarjeta y pagar' : 'Inscribir tarjeta y activar'}
              </button>
            </div>
          </>
        )}
      </section>
    );
  }

  const impaga = sus === 'IMPAGA';
  const pausada = sus === 'PAUSADA';
  const enPrueba = sus === 'PRUEBA' && Boolean(datos.primerCobro);
  const recien = resultado === 'activada';
  const dias = diasHasta(datos.primerCobro);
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
      : 'Tu taller aparece en el buscador y recibe citas.';
  const tarjeta = datos.tarjetaTipo === 'AmericanExpress' ? 'Amex' : datos.tarjetaTipo || 'Tarjeta';

  return (
    <section className="at-plan">
      <header className="at-rev-cabecera at-plan-cabecera">
        <h1>{titulo}</h1>
        <p role="status">{estado}</p>
      </header>

      {aviso && <p className="at-aviso at-plan-aviso" role="status">{aviso}</p>}

      {enPrueba && (
        <PlanFranja
          datos={[
            { etiqueta: 'Estado', valor: <PlanEstado>Activado</PlanEstado> },
            { etiqueta: 'Sin mensualidad', valor: dias === 1 ? '1 día' : dias > 0 ? `${dias} días` : 'En curso' },
            { etiqueta: 'Primera mensualidad', valor: mensualidad, detalle: `El ${fechaLarga(datos.primerCobro)}, con cobro automático a tu tarjeta.` },
          ]}
        />
      )}

      <div className="at-plan-columnas">
        <section className="at-plan-caja at-plan-cobros">
          <h2>Tus cobros</h2>
          {historial.length === 0 && <p className="at-plan-vacio">Todavía no tienes cobros.</p>}
          {historial.length > 0 && (
            <ul>
              {visibles.map((c) => (
                <li key={c.clave}>
                  <strong className="at-cobro-concepto">{c.concepto}</strong>
                  <span className="at-cobro-fecha">{c.fecha}</span>
                  <strong className="at-cobro-monto">{c.monto}</strong>
                  <span className={`at-plan-estado ${c.estado === 'Pagado' ? 'pagado' : c.estado === 'Sin pagar' ? 'impago' : ''}`}>{c.estado}</span>
                  <span className="at-cobro-documento">
                    {c.documento && (
                      <>
                        {c.documento}{' '}
                        <button type="button" className="at-enlace" onClick={() => verDocumento(c.id)} disabled={ocupado}>Ver</button>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {paginas > 1 && (
            <nav className="at-plan-paginas" aria-label="Páginas de cobros">
              <button type="button" aria-label="Cobros más nuevos" disabled={paginaActual === 0} onClick={() => setPagina(paginaActual - 1)}>
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <span>{paginaActual + 1} de {paginas}</span>
              <button type="button" aria-label="Cobros anteriores" disabled={paginaActual === paginas - 1} onClick={() => setPagina(paginaActual + 1)}>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          )}
        </section>

        <aside className="at-plan-caja at-plan-resumen">
          <h2>Tu plan</h2>
          <dl className="at-plan-datos">
            {!enPrueba && !pausada && <div><dt>Mensualidad</dt><dd>{mensualidad}</dd></div>}
            {datos.tarjetaUltimos4 && <div><dt>Tarjeta</dt><dd>{tarjeta} •••• {datos.tarjetaUltimos4}</dd></div>}
          </dl>
          {!pausada && (
            <button type="button" className="at-enlace at-plan-cambiar" onClick={cambiarTarjeta} disabled={ocupado}>
              {ocupado ? <Loader2 size={16} className="spin" /> : <CreditCard size={16} aria-hidden="true" />}
              Cambiar tarjeta
            </button>
          )}
          <div className="at-plan-acciones">
            {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
            <PlanTallerBaja onBaja={trasLaBaja} />
          </div>
        </aside>
      </div>

      <PlanTallerCambio datos={datos} onCambiado={cargar} />
      <VisitasTaller />

      {!impaga && !pausada && <Premios referidos={referidos} servicio={servicio} enCobro={datos.estadoSuscripcion === 'ACTIVA'} />}

      {impaga && datos.pagoPendienteUrl && (
        <div className="at-plan-caja at-plan-pagar">
          <p>
            Total pendiente
            <strong>{porPagar.length === 1 ? porPagar[0].monto : mensualidad}</strong>
            <small>Flow se abre en otra pestaña. Al volver, esta página se actualiza sola.</small>
          </p>
          <a className="at-boton at-boton-principal" href={datos.pagoPendienteUrl} target="_blank" rel="noopener noreferrer">Pagar ahora</a>
        </div>
      )}
    </section>
  );
}
