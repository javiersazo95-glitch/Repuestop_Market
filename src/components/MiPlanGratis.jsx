import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Info } from 'lucide-react';
import { compararPlanesPath } from '../routes/paths';
import { usePlanTienda } from '../hooks/usePlanTienda';
import { historialCobros } from '../utils/activacionTienda';
import { resumenTienda } from '../utils/resumenPlan';
import MiPlanBaja from './MiPlanBaja';
import MiPlanHistorial from './MiPlanHistorial';
import { PlanMarco } from './MiPlanPartes';
import ComisionGrande from './planes/ComisionGrande';
import LoQueQueda, { CONTABLES_TIENDA } from './planes/LoQueQueda';
import ResumenPlan from './planes/ResumenPlan';
import { Aviso } from './vista';
import VisitasTienda from './VisitasTienda';

/**
 * «Mi plan» de quien no paga mensualidad: la tienda en el Gratis, o la que ya estaba en RepuesTop y sigue por un plazo con sus
 * condiciones de siempre (`LEGADO`), que después pasa sola al Gratis.
 */
export default function MiPlanGratis({ tienda, datos, sellerId, sinComision, aviso, error, onElegir, onCambio, onVerDocumento, abriendoDocumento }) {
  const { gratis, incluye } = usePlanTienda();
  const antigua = datos.modelo === 'LEGADO';
  const historial = historialCobros(datos.cobros);
  const consejo = antigua
    ? { texto: datos.finGratis ? 'Por ahora no tienes que hacer nada. Si quieres vender más, mira los planes.' : 'Aquí no tienes que hacer nada: sigues con las condiciones con las que llegaste.' }
    : { texto: onElegir ? 'Vendes sin pagar mensualidad. Con un plan publicas más y pagas menos comisión.' : 'Tu tienda está en el plan Gratis: no pagas mensualidad.' };
  return (
    <PlanMarco consejo={consejo}>
      {aviso && <div role="status"><Aviso tono="ambar" icono={Info}>{aviso}</Aviso></div>}
      <ResumenPlan
        resumen={resumenTienda(datos)}
        sobre={tienda}
        aviso={antigua && datos.finGratis ? 'Hasta esa fecha no cambia nada. Después tu tienda pasa sola al plan Gratis, sin pagar mensualidad.' : ''}
        incluye={antigua ? [] : incluye(gratis?.codigo)}
        sinComision={sinComision}
        acciones={onElegir && (
          <>
            <button type="button" className="vp-boton" onClick={onElegir}>Elegir un plan <ArrowRight size={18} aria-hidden="true" /></button>
            <Link className="vp-boton is-suave" to={compararPlanesPath()}>Ver los demás planes</Link>
          </>
        )}
      >
        {!antigua && <ComisionGrande porcentaje={gratis?.comision} />}
      </ResumenPlan>
      {!antigua && <LoQueQueda claves={CONTABLES_TIENDA} />}
      {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
      {!antigua && (
        <>
          <VisitasTienda sellerId={sellerId} />
          <div className="vd-plan-pie">
            {historial.length > 0 && <MiPlanHistorial historial={historial} onVerDocumento={onVerDocumento} abriendoDocumento={abriendoDocumento} error={error} />}
            <MiPlanBaja datos={datos} onCambio={onCambio} />
          </div>
        </>
      )}
    </PlanMarco>
  );
}
