import React, { useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, CreditCard, Gift, Info, Loader2 } from 'lucide-react';
import { diasHasta, fechaLarga, historialCobros, montoCLP } from '../utils/activacionTienda';
import MiPlanBaja from './MiPlanBaja';
import MiPlanCambio from './MiPlanCambio';
import MiPlanHistorial from './MiPlanHistorial';
import MiPlanIntegracion from './MiPlanIntegracion';
import { PlanDatos, PlanIncluye, PlanMarco } from './MiPlanPartes';
import { Aviso, Estado } from './vista';
import VisitasTienda from './VisitasTienda';
import { getPlanesPublicosApi } from '../services/api';
import { beneficiosDelPlan } from '../utils/planBeneficios';

/**
 * Plan de una tienda ya activada («Mi plan»): primero lo que debe, si debe algo; después qué plan tiene, cuánto vale y qué
 * incluye, el próximo cobro, la tarjeta, el historial de pagos y la baja.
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

  const consejo = impaga ? { texto: conPlazo ? 'Paga tu mensualidad antes de la fecha límite y tu tienda se sigue viendo.' : 'Tu tienda está oculta. Paga la mensualidad y vuelve a verse.', tono: 'ambar' }
    : baja ? { texto: 'Tu baja está en curso. Si cambias de idea, puedes cancelarla aquí mismo.' }
      : pausada ? { texto: 'Mientras tu cuenta esté en pausa no se te cobra la mensualidad.' }
        : { texto: 'Tu plan está activo. Aquí ves cuánto pagas, con qué tarjeta y lo que ya pagaste.' };

  return (
    <PlanMarco consejo={consejo}>
      {aviso && <div role="status"><Aviso tono="azul" icono={Info}>{aviso}</Aviso></div>}

      {hayPago && (
        <section className="vp-caja vd-pago is-rojo" aria-label="Mensualidad pendiente">
          <p>
            <span>Total pendiente</span>
            {porPagar.length === 1 && <strong>{porPagar[0].monto}</strong>}
            <small>Flow se abre en otra pestaña. Al volver, esta página se actualiza sola.</small>
          </p>
          <a className="vp-boton is-verde" href={datos.pagoPendienteUrl} target="_blank" rel="noopener noreferrer"><CreditCard size={18} aria-hidden="true" /> Pagar ahora</a>
        </section>
      )}

      {/* Con la baja en curso hay cosas por hacer: va primero. */}
      {baja && <MiPlanBaja datos={datos} sellerId={sellerId} onCambio={onCambio} />}

      <section className="vp-caja vd-plan-caja">
        <header>
          <div>
            {tienda && <small>{tienda}</small>}
            <h3>{titulo === 'Mi plan' ? `Plan ${plan.nombre}` : titulo}{!impaga && !pausada && !baja && <Estado tono="verde" icono={CheckCircle2}>Activo</Estado>}</h3>
            {estado && <p role="status">{estado}</p>}
          </div>
          <p className="vd-precio">
            {titulo !== 'Mi plan' && <span>Plan {plan.nombre}</span>}
            <strong>{montoCLP(catalogo?.mensualidad ?? plan.mensualidadMonto)}</strong> al mes
          </p>
        </header>
        <PlanIncluye incluye={incluye} etiqueta="Lo que incluye tu plan" />
        {!sinCobros && !actual && ['PRUEBA', 'ACTIVA'].includes(datos.estadoSuscripcion) && (
          <MiPlanCambio datos={datos} planes={planes} sellerId={sellerId} onCambio={onCambio} />
        )}
      </section>

      <PlanDatos
        datos={[
          enPrueba && { icono: Gift, etiqueta: datos.diferencia ? 'Con descuento' : 'Sin mensualidad', valor: diasGratis === 1 ? '1 día' : diasGratis > 0 ? `${diasGratis} días` : 'En curso' },
          !sinCobros && (enPrueba && datos.diferencia
            ? {
              icono: CalendarDays,
              etiqueta: 'Próximo cobro',
              valor: montoCLP(datos.diferencia.monto),
              detalle: `El ${fechaLarga(datos.diferencia.proximoCobro)}, diferencia de tu plan.`,
            }
            : {
              icono: CalendarDays,
              etiqueta: enPrueba ? 'Próximo cobro' : 'Mensualidad',
              valor: montoCLP(plan.mensualidadMonto),
              detalle: enPrueba ? `El ${fechaLarga(datos.primerCobro)}, automático.` : 'Cobro automático.',
            }),
          (datos.tarjetaUltimos4 || !sinCobros) && {
            icono: CreditCard,
            etiqueta: 'Tarjeta',
            valor: datos.tarjetaUltimos4 ? `${tarjeta} •••• ${datos.tarjetaUltimos4}` : 'Sin tarjeta',
            detalle: !sinCobros && (
              <button type="button" className="vp-enlace" onClick={onCambiarTarjeta} disabled={ocupado}>
                {ocupado && <Loader2 size={16} className="spin-icon" aria-hidden="true" />} Cambiar tarjeta
              </button>
            ),
          },
        ]}
      />
      {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}

      <VisitasTienda sellerId={sellerId} />
      {catalogo?.beneficios?.['inventario.conectado'] === 'SI' && <MiPlanIntegracion sellerId={sellerId} />}

      <div className="vd-plan-pie">
        <MiPlanHistorial historial={historial} onVerDocumento={onVerDocumento} abriendoDocumento={abriendoDocumento} error={error} />
        {!baja && <MiPlanBaja datos={datos} sellerId={sellerId} onCambio={onCambio} />}
      </div>
    </PlanMarco>
  );
}
