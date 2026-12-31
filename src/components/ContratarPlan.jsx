import React from 'react';
import { AlertCircle, CreditCard, FileText, Info, Loader2, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePlanTienda } from '../hooks/usePlanTienda';
import { compararPlanesPath } from '../routes/paths';
import { fechaLarga, montoCLP } from '../utils/activacionTienda';
import { PlanMarco, PlanesTienda } from './MiPlanPartes';
import ComisionGrande from './planes/ComisionGrande';
import { Aviso } from './vista';

/** Cuántos beneficios muestra cada tarjeta: el detalle está en «Planes y precios». */
const PRINCIPALES = 4;

/** Paso 1: los planes pagados. Cada uno dice solo lo que cambia frente al anterior; el primero, frente al Gratis. `elegido`: el que venía eligiendo. */
export function ElegirPlanTienda({ ofertas, elegido, aviso, error, ocupado, onSeguir, onGratis, onVolver }) {
  const { planDe, gratis, incluye } = usePlanTienda();
  const primera = ofertas.some((o) => Number(o.implementacionMonto) > 0);
  const planes = ofertas.map((o, i) => {
    const previo = i > 0 ? ofertas[i - 1] : gratis;
    const anterior = previo ? incluye(previo.codigo) : [];
    const plan = planDe(o.codigo);
    return {
      codigo: o.codigo, nombre: o.nombre, precio: o.mensualidadMonto, comision: plan?.comision, recomendado: plan?.recomendado, elegido: o.codigo === elegido,
      puntos: incluye(o.codigo).filter((t) => !anterior.includes(t)).slice(0, PRINCIPALES), frenteA: previo?.nombre,
    };
  });
  return (
    <PlanMarco
      titulo="Elige tu plan"
      bajada={primera ? 'Tu primer plan parte con un mes sin mensualidad.' : 'Pagas hoy la mensualidad y tus repuestos en pausa vuelven solos.'}
      consejo={{ texto: 'Elige uno y te muestro cuánto pagas hoy y cada mes, antes de confirmar.' }}
    >
      {aviso && <div role="status"><Aviso tono="ambar" icono={Info}>{aviso}</Aviso></div>}
      <PlanesTienda planes={planes} rotulo={(p) => `Continuar con ${p.nombre}`} onElegir={onSeguir} deshabilitado={ocupado} />
      {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
      <div className="vd-plan-pie">
        {onGratis && <button type="button" className="vp-boton is-suave" onClick={onGratis} disabled={ocupado}>Partir en el plan Gratis</button>}
        {onVolver && <button type="button" className="vp-boton is-suave" onClick={onVolver}>Volver</button>}
        <Link className="vp-enlace" to={compararPlanesPath()}>Ver todo lo que incluye</Link>
      </div>
    </PlanMarco>
  );
}

/** Paso 2: qué se paga hoy y después, la aceptación y el botón que lleva a Flow. */
export function PagoPlanTienda({ oferta, contratoFirmado, plazoDias, aviso, error, acepta, onAcepta, ocupado, onActivar, onCambiar, onContrato, abriendoContrato }) {
  const { planDe } = usePlanTienda();
  const ingreso = Number(oferta.implementacionMonto);
  const hoy = Number(oferta.pagaHoy);
  const mensualidad = Number(oferta.mensualidadMonto);
  return (
    <PlanMarco
      titulo="Qué pagas y cuándo"
      bajada={`Plan ${oferta.nombre}`}
      consejo={{ texto: 'Revisa cuánto pagas hoy y cuánto después. Al terminar en Flow, tu plan queda activo.' }}
    >
      {aviso && <div role="status"><Aviso tono="ambar" icono={Info}>{aviso}</Aviso></div>}
      <div className="vd-activar">
        <div className="vp-caja">
          <h3 className="vd-fila">Plan {oferta.nombre} <button type="button" className="vp-enlace" onClick={onCambiar} disabled={ocupado} aria-label="Cambiar el plan elegido">Cambiar</button></h3>
          <ComisionGrande porcentaje={planDe(oferta.codigo)?.comision} detalle="Solo pagas cuando vendes. El costo de Flow va aparte." />
          <ol className="vd-recorrido">
            <li className="actual">
              <h4 className="vd-fila">Hoy <strong>{montoCLP(hoy)}</strong></h4>
              <p>{ingreso > 0 ? 'Ingreso, una sola vez. Te ayudamos a cargar hasta 500 repuestos.' : hoy > 0 ? 'La mensualidad de este mes.' : 'No pagas nada para partir.'}</p>
            </li>
            {(hoy < mensualidad || ingreso > 0) && (
              <li>
                <h4 className="vd-fila">Hasta el {fechaLarga(oferta.proximoCobro)} <strong>{montoCLP(0)}</strong></h4>
                <p>Sin mensualidad: es tu primer plan pagado.</p>
              </li>
            )}
            <li>
              <h4 className="vd-fila">Desde el {fechaLarga(oferta.proximoCobro)} <strong>{montoCLP(mensualidad)}</strong></h4>
              <p>Cada mes. Cancelas cuando quieras y tu tienda sigue en el Gratis.</p>
            </li>
          </ol>
          <p className="vd-nota">Montos con IVA incluido.</p>
        </div>

        <div className="vp-caja">
          <h3>Contrata tu plan</h3>
          <label className="vd-acepto">
            <input type="checkbox" checked={acepta} onChange={(e) => onAcepta(e.target.checked)} disabled={ocupado} />
            <span>
              Acepto {contratoFirmado ? '' : 'el contrato actualizado, '}estos montos y su cobro automático en mi tarjeta. Si un cobro no se
              paga{plazoDias > 0 ? ` en ${plazoDias} días` : ''}, mi tienda pasa al plan Gratis.
            </span>
          </label>
          <button type="button" className="vp-enlace" onClick={onContrato} disabled={abriendoContrato}>
            <FileText size={17} aria-hidden="true" /> {abriendoContrato ? 'Abriendo…' : contratoFirmado ? 'Leer tu contrato' : 'Leer el contrato actualizado'}
          </button>
          {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
          <button type="button" className="vp-boton is-verde" onClick={onActivar} disabled={!acepta || ocupado}>
            {ocupado ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}
            Inscribir tarjeta y contratar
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
