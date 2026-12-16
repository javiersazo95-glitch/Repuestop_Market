import React, { useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, Clock, CreditCard, EyeOff, FileText, Gift, Info, Loader2 } from 'lucide-react';
import { fechaLarga, montoCLP, textoRestante, tiempoRestante } from '../utils/activacionTienda';
import { PlanDatos, PlanIncluye, PlanMarco } from './MiPlanPartes';
import { Aviso, Estado } from './vista';
import { getPlanesPublicosApi } from '../services/api';
import { beneficiosDelPlan } from '../utils/planBeneficios';

/**
 * Plan de una tienda actual (D23): un año sin mensualidad y, al terminar, inscribe su tarjeta sin pagar
 * implementación. Misma distribución que «Mi plan»: primero el plan y su precio, después los datos.
 */
export default function MiPlanSinMensualidad({
  tienda, datos, aviso, error, ocupado, acepta, onAcepta, onContrato, abriendoContrato, onInscribir, rotuloBoton,
}) {
  const { plan } = datos;
  const oculta = datos.pendienteActivacion;
  const enPlazo = Boolean(datos.plazoSinTarjetaHasta) && !oculta;
  const terminado = oculta || enPlazo;
  const mensualidad = montoCLP(plan.mensualidadMonto);
  const desde = terminado ? 'desde hoy' : `desde el ${fechaLarga(datos.finGratis)}`;
  const restante = useRestante(enPlazo ? datos.plazoSinTarjetaHasta : datos.finGratis, enPlazo);

  const [incluye, setIncluye] = useState([]);
  useEffect(() => {
    let vivo = true;
    getPlanesPublicosApi()
      .then((r) => {
        const catalogo = (Array.isArray(r) ? r : []).find((p) => p.perfil === 'TIENDA' && p.codigo === plan.codigo);
        if (vivo) setIncluye(beneficiosDelPlan(catalogo?.beneficios, { sinTope: true }));
      })
      .catch(() => {});
    return () => { vivo = false; };
  }, [plan.codigo]);

  const titulo = oculta ? 'Tu tienda dejó de mostrarse' : enPlazo ? 'Inscribe tu tarjeta para seguir' : `Plan ${plan.nombre}`;
  const estado = oculta ? 'Vuelve a verse apenas inscribas tu tarjeta. Los pedidos ya pagados siguen en curso.'
    : enPlazo ? `Tienes hasta el ${fechaLarga(datos.plazoSinTarjetaHasta)} para inscribirla. Tu tienda se sigue viendo.`
      : '';
  const valor = oculta ? 'Terminó' : restante || (enPlazo ? 'Inscribe tu tarjeta' : 'En curso');

  const consejo = oculta ? { texto: 'Inscribe tu tarjeta y tu tienda vuelve a verse.', tono: 'ambar' }
    : enPlazo ? { texto: 'Inscribe tu tarjeta antes de la fecha límite y tu tienda se sigue viendo.', tono: 'ambar' }
      : datos.inscripcionAbierta ? { texto: 'Ya puedes dejar tu tarjeta inscrita para cuando termine tu año sin mensualidad.' }
        : { texto: 'Estás en tu año sin mensualidad. Por ahora no tienes que hacer nada.' };

  return (
    <PlanMarco consejo={consejo}>
      {aviso && <div role="status"><Aviso tono="azul" icono={Info}>{aviso}</Aviso></div>}

      <section className="vp-caja vd-plan-caja">
        <header>
          <div>
            {tienda && <small>{tienda}</small>}
            <h3>{titulo}<Estado tono={oculta ? 'rojo' : enPlazo ? 'ambar' : 'verde'} icono={oculta ? EyeOff : CheckCircle2}>{oculta ? 'Oculta' : enPlazo ? 'Visible' : 'Activo'}</Estado></h3>
            {estado && <p role="status">{estado}</p>}
          </div>
          <p className="vd-precio">
            {terminado && <span>Plan {plan.nombre}</span>}
            <strong>{mensualidad}</strong> al mes {desde}
          </p>
        </header>
        {!terminado && <Aviso tono="verde" icono={Gift}>Por ser una de las primeras tiendas en confiar en RepuesTop, tienes un año sin mensualidad.</Aviso>}
        <PlanIncluye incluye={incluye} etiqueta="Lo que incluye tu plan" />
      </section>

      <PlanDatos
        datos={[
          { icono: Clock, etiqueta: enPlazo ? 'Para inscribir tu tarjeta' : 'Sin mensualidad', valor, esContador: true },
          {
            icono: CalendarDays,
            etiqueta: 'Primera mensualidad',
            valor: mensualidad,
            detalle: `${terminado ? 'Al inscribir tu tarjeta' : `El ${fechaLarga(datos.finGratis)}`}, con cobro automático. Sin implementación.`,
          },
          {
            icono: CreditCard,
            etiqueta: 'Tarjeta',
            valor: 'Sin tarjeta',
            detalle: datos.inscripcionAbierta ? 'Inscríbela más abajo.' : 'Todavía no la necesitas.',
          },
        ]}
      />

      {datos.inscripcionAbierta && (
        <section className="vp-caja vd-inscribir">
          <h3>Inscribe tu tarjeta</h3>
          <p>
            Al inscribirla autorizas el cobro automático de {mensualidad} al mes, {desde}. Se inscribe en la
            página segura de Flow; RepuesTop no ve ni guarda los datos de tu tarjeta.
          </p>
          {!datos.contratoActualFirmado && (
            <>
              <button type="button" className="vp-enlace" onClick={onContrato} disabled={abriendoContrato}>
                <FileText size={17} aria-hidden="true" /> {abriendoContrato ? 'Abriendo…' : 'Leer el contrato actualizado'}
              </button>
              <label className="vd-acepto">
                <input type="checkbox" checked={acepta} onChange={(e) => onAcepta(e.target.checked)} disabled={ocupado} />
                <span>Acepto el contrato actualizado, que incluye la mensualidad de {mensualidad} {desde} y su cobro automático.</span>
              </label>
            </>
          )}
          {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
          <div className="vd-pago">
            <p>
              <span>Mensualidad {desde}</span>
              <strong>{mensualidad}</strong>
              <small>IVA incluido.</small>
            </p>
            <button type="button" className="vp-boton is-verde" onClick={onInscribir}
              disabled={ocupado || (!datos.contratoActualFirmado && !acepta)}>
              {ocupado ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}
              {rotuloBoton}
            </button>
          </div>
        </section>
      )}
    </PlanMarco>
  );
}

/** Días y horas que faltan, actualizado cada minuto; vacío al llegar a cero. */
function useRestante(hasta, incluirDia) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 60000);
    return () => clearInterval(id);
  }, []);
  if (!hasta) return '';
  const t = tiempoRestante(hasta, { incluirDia, ahora });
  return t.termino ? '' : textoRestante(t);
}
