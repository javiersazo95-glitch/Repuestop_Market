import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CreditCard, Info, Loader2 } from 'lucide-react';
import { compararPlanesPath } from '../routes/paths';
import { historialCobros } from '../utils/activacionTienda';
import MiPlanBaja from './MiPlanBaja';
import MiPlanCambio from './MiPlanCambio';
import MiPlanHistorial from './MiPlanHistorial';
import MiPlanIntegracion from './MiPlanIntegracion';
import { PlanMarco } from './MiPlanPartes';
import ComisionGrande from './planes/ComisionGrande';
import LoQueQueda, { CONTABLES_TIENDA } from './planes/LoQueQueda';
import ResumenPlan from './planes/ResumenPlan';
import { Aviso } from './vista';
import VisitasTienda from './VisitasTienda';
import { usePlanTienda } from '../hooks/usePlanTienda';
import { nombreTarjeta } from '../utils/cambioPlan';
import { resumenTienda } from '../utils/resumenPlan';

/**
 * Plan de una tienda ya activada («Mi plan»): primero lo que debe, si debe algo; después el resumen con las fechas, el
 * último pago y los botones, y al final la tarjeta, el historial de pagos y el cierre. `sinComision`: hasta cuándo no paga comisión
 * por ser Fundadora.
 */
export default function MiPlanActivo({
  tienda, datos, sellerId, sinComision, pedido, recien, aviso, error, ocupado, onCambiarTarjeta, onVerDocumento,
  abriendoDocumento, onCambio,
}) {
  const { plan } = datos;
  const impaga = datos.estadoSuscripcion === 'IMPAGA';
  const pausada = datos.estadoSuscripcion === 'PAUSADA';
  const baja = datos.bajaEnCurso;
  // Con la baja pedida o el cobro en pausa no hay proximo cobro que mostrar.
  const sinCobros = baja || pausada;
  const historial = historialCobros(datos.cobros);
  const { planDe, incluye } = usePlanTienda(plan.codigo);
  const porPagar = historial.filter((c) => c.estado === 'Sin pagar');
  const hayPago = impaga && Boolean(datos.pagoPendienteUrl);
  const verPlanes = <Link className="vp-boton is-suave" to={compararPlanesPath()}>Ver los demás planes</Link>;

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

      <ResumenPlan
        resumen={resumenTienda(datos, { planDe })}
        sobre={recien ? '¡Listo! Tu plan quedó activo' : tienda}
        incluye={incluye(plan.codigo)}
        sinComision={sinComision}
        acciones={sinCobros ? verPlanes : <MiPlanCambio datos={datos} sellerId={sellerId} key={pedido.llegada} inicial={pedido.plan} onCambio={onCambio}>{verPlanes}</MiPlanCambio>}
      >
        <ComisionGrande porcentaje={planDe(plan.codigo)?.comision} />
      </ResumenPlan>

      <LoQueQueda claves={CONTABLES_TIENDA} />

      {(datos.tarjetaUltimos4 || !sinCobros) && (
        <section className="vp-caja vd-tarjeta" aria-label="Tarjeta">
          <p><CreditCard size={20} aria-hidden="true" /> {datos.tarjetaUltimos4 ? <span>Pagas con <b>{nombreTarjeta(datos.tarjetaTipo)} •••• {datos.tarjetaUltimos4}</b></span> : 'Sin tarjeta'}</p>
          {!sinCobros && (
            <button type="button" className="vp-boton is-suave" onClick={onCambiarTarjeta} disabled={ocupado}>
              {ocupado && <Loader2 size={16} className="spin-icon" aria-hidden="true" />} Cambiar tarjeta
            </button>
          )}
        </section>
      )}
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
