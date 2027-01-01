import React from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, CreditCard, Gift, Info, Loader2 } from 'lucide-react';
import { diasHasta, fechaLarga, historialCobros, montoCLP } from '../utils/activacionTienda';
import MiPlanBaja from './MiPlanBaja';
import MiPlanCambio from './MiPlanCambio';
import MiPlanHistorial from './MiPlanHistorial';
import MiPlanIntegracion from './MiPlanIntegracion';
import { PlanDatos, PlanIncluye, PlanMarco } from './MiPlanPartes';
import ComisionGrande from './planes/ComisionGrande';
import LoQueQueda, { CONTABLES_TIENDA } from './planes/LoQueQueda';
import { Aviso, Estado } from './vista';
import VisitasTienda from './VisitasTienda';
import { usePlanTienda } from '../hooks/usePlanTienda';
import { nombreTarjeta } from '../utils/cambioPlan';
import { PLAN_TIENDA_GRATIS } from '../utils/planesTienda';

/**
 * Plan de una tienda ya activada («Mi plan»): primero lo que debe, si debe algo; después qué plan tiene, cuánto vale y qué
 * incluye, el próximo cobro, la tarjeta, el historial de pagos y el cierre.
 */
export default function MiPlanActivo({
  tienda, datos, sellerId, pedido, recien, aviso, error, ocupado, onCambiarTarjeta, onVerDocumento,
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
  const cancelado = datos.planPendiente?.codigo === PLAN_TIENDA_GRATIS;
  const enPrueba = !sinCobros && datos.estadoSuscripcion === 'PRUEBA' && Boolean(datos.primerCobro);
  const diasGratis = enPrueba ? diasHasta(datos.primerCobro) : 0;
  const historial = historialCobros(datos.cobros);
  const { planDe, incluye } = usePlanTienda(plan.codigo);
  const porPagar = historial.filter((c) => c.estado === 'Sin pagar');
  const hayPago = impaga && Boolean(datos.pagoPendienteUrl);

  const titulo = impaga ? 'Tienes una mensualidad pendiente'
    : baja ? 'Mi plan'
      : pausada ? 'Tu mensualidad está en pausa'
        : recien ? '¡Tu plan está activo!' : 'Mi plan';
  const estado = conPlazo ? `Tienes hasta el ${fechaLarga(datos.plazoHasta)} para pagar. Si no, tu tienda pasa al plan Gratis.`
    : impaga ? 'Terminó tu plazo para pagar: tu tienda pasa al plan Gratis.'
      : baja ? 'Pediste la baja de tu plan.'
        : pausada ? 'Mientras tu cuenta esté desactivada o suspendida no se te cobra la mensualidad.'
          : 'Tu tienda se ve en RepuesTop y puede vender.';

  const consejo = impaga ? { texto: 'Paga tu mensualidad y sigues con tu plan completo.', tono: 'ambar' }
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
      {baja && <MiPlanBaja datos={datos} onCambio={onCambio} />}

      <section className="vp-caja vd-plan-caja">
        <header>
          <div>
            {tienda && <small>{tienda}</small>}
            <h3>{titulo === 'Mi plan' ? `Plan ${plan.nombre}` : titulo}{!impaga && !pausada && !baja && <Estado tono="verde" icono={CheckCircle2}>Activo</Estado>}</h3>
            {estado && <p role="status">{estado}</p>}
          </div>
          <p className="vd-precio">
            {titulo !== 'Mi plan' && <span>Plan {plan.nombre}</span>}
            {/* Con una bajada pedida, el monto del plan ya es el del que viene. */}
            <strong>{montoCLP(datos.planPendiente && !cancelado ? planDe(plan.codigo)?.precio ?? plan.mensualidadMonto : plan.mensualidadMonto)}</strong> al mes
          </p>
        </header>
        <ComisionGrande porcentaje={planDe(plan.codigo)?.comision} />
        <PlanIncluye incluye={incluye(plan.codigo)} etiqueta="Lo que incluye tu plan" />
        {!sinCobros && <MiPlanCambio datos={datos} sellerId={sellerId} key={pedido.llegada} inicial={pedido.plan} onCambio={onCambio} />}
      </section>

      <LoQueQueda claves={CONTABLES_TIENDA} />

      <PlanDatos
        datos={[
          enPrueba && { icono: Gift, etiqueta: 'Sin mensualidad', valor: diasGratis === 1 ? '1 día' : diasGratis > 0 ? `${diasGratis} días` : 'En curso' },
          !sinCobros && !cancelado && {
            icono: CalendarDays,
            etiqueta: enPrueba ? 'Primera mensualidad' : 'Mensualidad',
            valor: montoCLP(plan.mensualidadMonto),
            detalle: enPrueba ? `El ${fechaLarga(datos.primerCobro)}, automática.` : 'Cobro automático.',
          },
          (datos.tarjetaUltimos4 || !sinCobros) && {
            icono: CreditCard,
            etiqueta: 'Tarjeta',
            valor: datos.tarjetaUltimos4 ? `${nombreTarjeta(datos.tarjetaTipo)} •••• ${datos.tarjetaUltimos4}` : 'Sin tarjeta',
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
      <MiPlanIntegracion sellerId={sellerId} />

      <div className="vd-plan-pie">
        <MiPlanHistorial historial={historial} onVerDocumento={onVerDocumento} abriendoDocumento={abriendoDocumento} error={error} />
        {!baja && <MiPlanBaja datos={datos} onCambio={onCambio} />}
      </div>
    </PlanMarco>
  );
}
