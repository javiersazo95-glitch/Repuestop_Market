import React, { useState } from 'react';
import { CreditCard, Loader2, Lock } from 'lucide-react';
import { fechaLarga, montoCLP } from '../utils/activacionTienda';
import ElegirPlanActivacion from './ElegirPlanActivacion';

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
    <main className="at-pagina">
      <section className="at-rev at-activar">
        <header className="at-rev-cabecera">
          {tienda && <p className="at-rev-tienda">{tienda}</p>}
          <h1>Activa tu tienda</h1>
          <p>Aprobamos tus documentos. Al activarla se publica en RepuesTop y puede vender.</p>
        </header>

        <ElegirPlanActivacion datos={datos} sellerId={sellerId} onCambio={onCambioPlan} onCambiando={setCambiando} deshabilitado={ocupado} />

        <div className="at-act-aviso">{aviso && <p className="at-aviso" role="status">{aviso}</p>}</div>

        <div className={`at-act-columnas${cambiando ? ' cambiando' : ''}`} aria-busy={cambiando}>
          <div>
            <ol className="at-rev-pasos at-act-pasos">
              <li className="actual">
                <span className="at-rev-marca" />
                <h2 className="at-act-fila">Hoy <strong>{montoCLP(Number(plan.implementacionMonto) + diferencia)}</strong></h2>
                <p>
                  {diferencia > 0
                    ? `Implementación (${montoCLP(plan.implementacionMonto)}, pago único) y diferencia del plan ${plan.nombre} (${montoCLP(diferencia)}).`
                    : 'Implementación, pago único.'}
                </p>
              </li>
              <li>
                <span className="at-rev-marca" />
                {diferencia > 0 && dentroCupo ? (
                  <>
                    <h2 className="at-act-fila">{plan.mesesGratis} meses con descuento <strong>{montoCLP(diferencia)}</strong></h2>
                    <p>Cada mes, {montoCLP(plan.mensualidadMonto - diferencia)} menos que el precio del plan.</p>
                  </>
                ) : (
                  <h2>{dentroCupo ? `${plan.mesesGratis} meses sin mensualidad` : diferencia > 0 ? 'Primeros 30 días' : '30 días sin mensualidad'}</h2>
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
                <span className="at-rev-marca" />
                <h2 className="at-act-fila">Desde el {fechaLarga(primerCobro)} <strong>{montoCLP(plan.mensualidadMonto)}</strong></h2>
                <p>Cada mes. Puedes dar de baja tu plan en «Mi plan».</p>
              </li>
            </ol>

            <div className="at-act-detalle">
              <p>Montos con IVA incluido. Además, cada venta paga la tarifa de servicio y el costo de Flow, como indica tu contrato.</p>
            </div>
          </div>

          <footer className="at-act-pie">
            <label className="at-acepto">
              <input type="checkbox" checked={acepta} onChange={(e) => onAcepta(e.target.checked)} disabled={ocupado} />
              <span>
                  Acepto estos montos y su cobro automático en mi tarjeta.
                  {plazoDias > 0
                    ? ` Si un cobro no se paga en ${plazoDias} días, mi tienda se oculta.`
                    : ' Si un cobro no se paga, mi tienda se oculta.'}
                </span>
            </label>
            <button type="button" className="at-enlace" onClick={onContrato} disabled={abriendoContrato}>
              {abriendoContrato ? 'Abriendo…' : 'Leer el contrato'}
            </button>
            {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
            <button type="button" className="at-boton at-boton-principal" onClick={onActivar} disabled={!acepta || ocupado || cambiando}>
              {ocupado ? <Loader2 size={18} className="spin" /> : <CreditCard size={18} />}
              {rotuloBoton}
            </button>
            <p className="at-act-seguro">
              <Lock size={14} aria-hidden="true" />
              Inscribes tu tarjeta en la página segura de Flow. RepuesTop no ve ni guarda sus datos.
            </p>
          </footer>
        </div>
      </section>
    </main>
  );
}
