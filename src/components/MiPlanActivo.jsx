import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, CreditCard, Loader2 } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { diasHasta, fechaLarga, historialCobros, montoCLP } from '../utils/activacionTienda';
import MiPlanBaja from './MiPlanBaja';
import MiPlanCambio from './MiPlanCambio';
import MiPlanHistorial from './MiPlanHistorial';
import MiPlanIntegracion from './MiPlanIntegracion';
import PlanFranja, { PlanEstado } from './PlanFranja';
import VisitasTienda from './VisitasTienda';
import { getPlanesPublicosApi } from '../services/api';
import { beneficiosDelPlan } from '../utils/planBeneficios';

/**
 * Plan de una tienda ya activada («Mi plan»): primero qué plan tiene, cuánto vale y qué incluye; después
 * el próximo cobro, la tarjeta, el historial de pagos y la baja.
 */
export default function MiPlanActivo({
  tienda, datos, sellerId, recien, aviso, error, ocupado, onCambiarTarjeta, onVerDocumento,
  abriendoDocumento, onCambio,
}) {
  const { plan } = datos;
  const impaga = datos.estadoSuscripcion === 'IMPAGA';
  const pausada = datos.estadoSuscripcion === 'PAUSADA';
  // Con plazo debe una mensualidad pero la tienda se sigue viendo.
  const conPlazo = impaga && Boolean(datos.plazoHasta);
  const baja = datos.bajaEnCurso;
  // Con la baja pedida o el cobro en pausa no hay proximo cobro que mostrar.
  const sinCobros = baja || pausada;
  const enPrueba = !sinCobros && datos.estadoSuscripcion === 'PRUEBA' && Boolean(datos.primerCobro);
  const diasGratis = enPrueba ? diasHasta(datos.primerCobro) : 0;
  const historial = historialCobros(datos.cobros);
  const [planes, setPlanes] = useState([]);
  useEffect(() => {
    let vivo = true;
    getPlanesPublicosApi()
      .then((r) => { if (vivo) setPlanes((Array.isArray(r) ? r : []).filter((p) => p.perfil === 'TIENDA')); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);
  const catalogo = planes.find((p) => p.codigo === plan.codigo);
  const incluye = beneficiosDelPlan(catalogo?.beneficios, { sinTope: datos.modelo === 'LEGADO' });
  const porPagar = historial.filter((c) => c.estado === 'Sin pagar');
  const hayPago = impaga && Boolean(datos.pagoPendienteUrl);
  const tarjeta = datos.tarjetaTipo === 'AmericanExpress' ? 'Amex' : datos.tarjetaTipo;
  // La tienda actual ya vendía: al inscribir su tarjeta no «se activa».
  const actual = datos.modelo === 'LEGADO';

  const titulo = impaga ? 'Tienes una mensualidad pendiente'
    : baja ? 'Mi plan'
      : pausada ? 'Tu mensualidad está en pausa'
        : recien ? (actual ? 'Tu tarjeta quedó inscrita' : '¡Tu tienda está activa!') : 'Mi plan';
  const estado = conPlazo ? `Tienes hasta el ${fechaLarga(datos.plazoHasta)} para pagar. Mientras tanto tu tienda se sigue viendo.`
    : impaga ? 'Tu tienda dejó de mostrarse en RepuesTop. Vuelve a verse apenas se pague; los pedidos que ya te pagaron siguen en curso.'
      : baja ? 'Pediste la baja de tu plan.'
        : pausada ? 'Mientras tu cuenta esté desactivada o suspendida no se te cobra la mensualidad. El cobro se reanuda solo cuando tu cuenta vuelve.'
          : recien && actual && enPrueba ? '' : 'Ya se ve en RepuesTop y puede vender.';

  return (
    <main className="at-pagina">
      <section className="at-plan">
        <header className="at-rev-cabecera at-plan-cabecera">
          {tienda && <p className="at-rev-tienda">{tienda}</p>}
          <div className="at-plan-titulo">
            <h1>{titulo === 'Mi plan' ? `Plan ${plan.nombre}` : titulo}</h1>
            {!impaga && !pausada && !baja && <PlanEstado>Activo</PlanEstado>}
          </div>
          <p className="at-plan-precio">
            {titulo !== 'Mi plan' && `Plan ${plan.nombre} · `}{montoCLP(catalogo?.mensualidad ?? plan.mensualidadMonto)} al mes
          </p>
          {estado && <p role="status">{estado}</p>}
          {!sinCobros && !actual && ['PRUEBA', 'ACTIVA'].includes(datos.estadoSuscripcion) && (
            <MiPlanCambio datos={datos} planes={planes} sellerId={sellerId} onCambio={onCambio} />
          )}
          {incluye.length > 0 && (
            <ul className="at-plan-incluye" aria-label="Lo que incluye tu plan">
              {incluye.map(({ texto, pronto }) => (
                <li key={texto} className={pronto ? 'pronto' : undefined}>
                  {pronto ? <Clock size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
                  {texto}{pronto && ' · Pronto'}
                </li>
              ))}
            </ul>
          )}
        </header>

        {aviso && <p className="at-aviso at-plan-aviso" role="status">{aviso}</p>}

        <VisitasTienda sellerId={sellerId} />

        {catalogo?.beneficios?.['inventario.conectado'] === 'SI' && <MiPlanIntegracion sellerId={sellerId} />}

        <PlanFranja
          datos={[
            enPrueba && { etiqueta: datos.diferencia ? 'Con descuento' : 'Sin mensualidad', valor: diasGratis === 1 ? '1 día' : diasGratis > 0 ? `${diasGratis} días` : 'En curso' },
            !sinCobros && (enPrueba && datos.diferencia
              ? {
                etiqueta: 'Próximo cobro',
                valor: montoCLP(datos.diferencia.monto),
                detalle: `El ${fechaLarga(datos.diferencia.proximoCobro)}, diferencia de tu plan.`,
              }
              : {
                etiqueta: enPrueba ? 'Próximo cobro' : 'Mensualidad',
                valor: montoCLP(plan.mensualidadMonto),
                detalle: enPrueba ? `El ${fechaLarga(datos.primerCobro)}, automático.` : 'Cobro automático.',
              }),
            (datos.tarjetaUltimos4 || !sinCobros) && {
              etiqueta: 'Tarjeta',
              valor: datos.tarjetaUltimos4 ? `${tarjeta} •••• ${datos.tarjetaUltimos4}` : 'Sin tarjeta',
              detalle: !sinCobros && (
                <button type="button" className="at-enlace at-plan-cambiar" onClick={onCambiarTarjeta} disabled={ocupado}>
                  {ocupado ? <Loader2 size={16} className="spin" /> : <CreditCard size={16} aria-hidden="true" />}
                  Cambiar tarjeta
                </button>
              ),
            },
          ]}
        />

        {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}

        <div className="at-plan-pie">
          <MiPlanHistorial historial={historial} onVerDocumento={onVerDocumento} abriendoDocumento={abriendoDocumento} error={error} />
          <Link className="at-plan-perfil" to={ROUTES.profile}>Ir a mi perfil</Link>
          {!baja && <MiPlanBaja datos={datos} sellerId={sellerId} onCambio={onCambio} />}
        </div>

        {/* Con la baja en curso hay cosas por hacer: va a todo el ancho, no apretada junto al plan. */}
        {baja && <MiPlanBaja datos={datos} sellerId={sellerId} onCambio={onCambio} />}

        {hayPago && (
          <div className="at-plan-caja at-plan-pagar">
            <p>
              Total pendiente
              {porPagar.length === 1 && <strong>{porPagar[0].monto}</strong>}
              <small>Flow se abre en otra pestaña. Al volver, esta página se actualiza sola.</small>
            </p>
            <a className="at-boton at-boton-principal" href={datos.pagoPendienteUrl} target="_blank" rel="noopener noreferrer">Pagar ahora</a>
          </div>
        )}
      </section>
    </main>
  );
}
