import React from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { usePlanTienda } from '../hooks/usePlanTienda';
import { fechaLarga, historialCobros } from '../utils/activacionTienda';
import MiPlanBaja from './MiPlanBaja';
import MiPlanHistorial from './MiPlanHistorial';
import { PlanIncluye, PlanMarco } from './MiPlanPartes';
import ComisionGrande from './planes/ComisionGrande';
import LoQueQueda, { CONTABLES_TIENDA } from './planes/LoQueQueda';
import { Aviso, Estado } from './vista';
import VisitasTienda from './VisitasTienda';

/**
 * «Mi plan» de quien no paga mensualidad: la tienda en el Gratis, o la que ya estaba en RepuesTop y sigue por un plazo con sus
 * condiciones de siempre (`LEGADO`), que después pasa sola al Gratis.
 */
export default function MiPlanGratis({ tienda, datos, sellerId, aviso, error, onElegir, onCambio, onVerDocumento, abriendoDocumento }) {
  const { gratis, incluye } = usePlanTienda();
  const antigua = datos.modelo === 'LEGADO';
  const historial = historialCobros(datos.cobros);
  const consejo = antigua
    ? { texto: datos.finGratis ? 'Por ahora no tienes que hacer nada. Si quieres vender más, mira los planes.' : 'Aquí no tienes que hacer nada: sigues con las condiciones con las que llegaste.' }
    : { texto: onElegir ? 'Vendes sin pagar mensualidad. Con un plan publicas más y pagas menos comisión.' : 'Tu tienda está en el plan Gratis: no pagas mensualidad.' };
  return (
    <PlanMarco consejo={consejo}>
      {aviso && <div role="status"><Aviso tono="ambar" icono={Info}>{aviso}</Aviso></div>}
      <section className="vp-caja vd-plan-caja">
        <header>
          <div>
            {tienda && <small>{tienda}</small>}
            <h3>{antigua ? (datos.finGratis ? 'Sigues con tus condiciones de hoy' : 'Tu tienda no tiene mensualidad') : 'Plan Gratis'}{!antigua && <Estado tono="verde" icono={CheckCircle2}>Activo</Estado>}</h3>
            <p>
              {!antigua ? 'Sin mensualidad ni tarjeta. Tu tienda se ve en RepuesTop y puede vender.'
                : datos.finGratis ? `Hasta el ${fechaLarga(datos.finGratis)} no cambia nada. Después tu tienda pasa sola al plan Gratis, sin pagar mensualidad. Si quieres más, contrata un plan cuando quieras.`
                  : 'Mantienes las condiciones con las que te incorporaste.'}
            </p>
          </div>
        </header>
        {!antigua && <ComisionGrande porcentaje={gratis?.comision} />}
        {!antigua && <PlanIncluye incluye={incluye(gratis?.codigo)} etiqueta="Lo que incluye tu plan" />}
        {onElegir && <button type="button" className="vp-boton vd-elegir" onClick={onElegir}>Elegir un plan <ArrowRight size={18} aria-hidden="true" /></button>}
      </section>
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
