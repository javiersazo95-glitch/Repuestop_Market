import React, { useState } from 'react';
import { AlertCircle, CreditCard, FileText, Info, Loader2, Lock } from 'lucide-react';
import { fechaLarga, montoCLP } from '../utils/activacionTienda';
import ElegirPlanActivacion from './ElegirPlanActivacion';
import { PlanMarco } from './MiPlanPartes';
import { Aviso } from './vista';

/**
 * Tienda aprobada que aún no se activa: qué paga hoy y desde cuándo, sobre el mismo recorrido de la
 * vista en revisión, y la aceptación junto al botón que lleva a Flow.
 */
export default function ActivacionNueva({
  tienda, datos, plazoDias, aviso, error, acepta, onAcepta, ocupado, onActivar, rotuloBoton,
  onContrato, abriendoContrato, sellerId, onCambioPlan,
}) {
  const { plan, primerCobro, dentroCupo } = datos;
  // Mientras se guarda otro plan, los montos a la vista son del anterior: se atenúan y no se puede pagar.
  const [cambiando, setCambiando] = useState(false);
  // Sobre el plan Básico, la diferencia se paga desde hoy: los meses gratis cubren solo el valor del Básico.
  const diferencia = Number(plan.diferenciaMonto || 0);

  return (
    <PlanMarco
      titulo="Activa tu tienda"
      bajada="Aprobamos tus documentos. Al activarla se publica en RepuesTop y puede vender."
      consejo={{ texto: 'Revisa cuánto pagas hoy y cuánto después. Cuando actives tu plan, tu tienda se publica.' }}
    >
      {tienda && <p className="vd-tienda">{tienda}</p>}
      <ElegirPlanActivacion datos={datos} sellerId={sellerId} onCambio={onCambioPlan} onCambiando={setCambiando} deshabilitado={ocupado} />
      {aviso && <div role="status"><Aviso tono="ambar" icono={Info}>{aviso}</Aviso></div>}

      <div className={`vd-activar ${cambiando ? 'is-cambiando' : ''}`} aria-busy={cambiando}>
        <div className="vp-caja">
          <h3>Qué pagas y cuándo</h3>
          <ol className="vd-recorrido">
            <li className="actual">
              <h4 className="vd-fila">Hoy <strong>{montoCLP(Number(plan.implementacionMonto) + diferencia)}</strong></h4>
              <p>
                {diferencia > 0
                  ? `Implementación (${montoCLP(plan.implementacionMonto)}, pago único) y diferencia del plan ${plan.nombre} (${montoCLP(diferencia)}).`
                  : 'Implementación, pago único.'}
              </p>
            </li>
            <li>
              {diferencia > 0 && dentroCupo ? (
                <>
                  <h4 className="vd-fila">{plan.mesesGratis} meses con descuento <strong>{montoCLP(diferencia)}</strong></h4>
                  <p>Cada mes, {montoCLP(plan.mensualidadMonto - diferencia)} menos que el precio del plan.</p>
                </>
              ) : (
                <h4>{dentroCupo ? `${plan.mesesGratis} meses sin mensualidad` : diferencia > 0 ? 'Primeros 30 días' : '30 días sin mensualidad'}</h4>
              )}
              {!dentroCupo && diferencia > 0 && <p>Cubiertos con lo que pagas hoy.</p>}
              {dentroCupo && (
                <p>
                  Eres de las primeras tiendas.
                  {plan.garantiaMeses > 0 && ` Si al terminar no estás conforme, puedes pedir ${plan.garantiaMeses} meses más, una sola vez.`}
                </p>
              )}
            </li>
            <li>
              <h4 className="vd-fila">Desde el {fechaLarga(primerCobro)} <strong>{montoCLP(plan.mensualidadMonto)}</strong></h4>
              <p>Cada mes. Puedes dar de baja tu plan en «Mi plan».</p>
            </li>
          </ol>

          <p className="vd-nota">Montos con IVA incluido. Además, cada venta paga la tarifa de servicio y el costo de Flow, como indica tu contrato.</p>
        </div>

        <div className="vp-caja">
          <h3>Activa tu plan</h3>
          <label className="vd-acepto">
            <input type="checkbox" checked={acepta} onChange={(e) => onAcepta(e.target.checked)} disabled={ocupado} />
            <span>
              Acepto estos montos y su cobro automático en mi tarjeta.
              {plazoDias > 0
                ? ` Si un cobro no se paga en ${plazoDias} días, mi tienda se oculta.`
                : ' Si un cobro no se paga, mi tienda se oculta.'}
            </span>
          </label>
          <button type="button" className="vp-enlace" onClick={onContrato} disabled={abriendoContrato}>
            <FileText size={17} aria-hidden="true" />
            {abriendoContrato ? 'Abriendo…' : 'Leer el contrato'}
          </button>
          {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
          <button type="button" className="vp-boton is-verde" onClick={onActivar} disabled={!acepta || ocupado || cambiando}>
            {ocupado ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}
            {rotuloBoton}
          </button>
          <p className="vd-seguro">
            <Lock size={14} aria-hidden="true" />
            Inscribes tu tarjeta en la página segura de Flow. RepuesTop no ve ni guarda sus datos.
          </p>
        </div>
      </div>
    </PlanMarco>
  );
}
