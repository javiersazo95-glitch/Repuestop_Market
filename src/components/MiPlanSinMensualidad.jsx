import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, CreditCard, Gift, Loader2 } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { fechaLarga, montoCLP, textoRestante, tiempoRestante } from '../utils/activacionTienda';
import PlanFranja, { PlanEstado } from './PlanFranja';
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

  return (
    <main className="at-pagina">
      <section className="at-plan">
        <header className="at-rev-cabecera at-plan-cabecera">
          {tienda && <p className="at-rev-tienda">{tienda}</p>}
          <div className="at-plan-titulo">
            <h1>{titulo}</h1>
            <PlanEstado tono={oculta ? 'mal' : enPlazo ? 'aviso' : 'bien'}>{oculta ? 'Oculta' : enPlazo ? 'Visible' : 'Activo'}</PlanEstado>
          </div>
          <p className="at-plan-precio">
            {terminado && `Plan ${plan.nombre} · `}{mensualidad} al mes {desde}
          </p>
          {estado && <p role="status">{estado}</p>}
          {!terminado && (
            <p className="at-gracias">
              <Gift size={18} aria-hidden="true" />
              Por ser una de las primeras tiendas en confiar en RepuesTop, tienes un año sin mensualidad.
            </p>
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

        <PlanFranja
          datos={[
            { etiqueta: enPlazo ? 'Para inscribir tu tarjeta' : 'Sin mensualidad', valor, esContador: true },
            {
              etiqueta: 'Primera mensualidad',
              valor: mensualidad,
              detalle: `${terminado ? 'Al inscribir tu tarjeta' : `El ${fechaLarga(datos.finGratis)}`}, con cobro automático. Sin implementación.`,
            },
            {
              etiqueta: 'Tarjeta',
              valor: 'Sin tarjeta',
              detalle: datos.inscripcionAbierta ? 'Inscríbela más abajo.' : 'Todavía no la necesitas.',
            },
          ]}
        />

        {datos.inscripcionAbierta && (
          <div className="at-plan-caja at-plan-contrato">
            {!datos.contratoActualFirmado && (
              <button type="button" className="at-enlace" onClick={onContrato} disabled={abriendoContrato}>
                {abriendoContrato ? 'Abriendo…' : 'Leer el contrato actualizado'}
              </button>
            )}
            <p>
              Al inscribirla autorizas el cobro automático de {mensualidad} al mes, {desde}. Se inscribe en la
              página segura de Flow; RepuesTop no ve ni guarda los datos de tu tarjeta.
            </p>
            {!datos.contratoActualFirmado && (
              <label className="at-acepto">
                <input type="checkbox" checked={acepta} onChange={(e) => onAcepta(e.target.checked)} disabled={ocupado} />
                <span>Acepto el contrato actualizado, que incluye la mensualidad de {mensualidad} {desde} y su cobro automático.</span>
              </label>
            )}
          </div>
        )}

        {datos.inscripcionAbierta && (
          <>
            {error && <p className="at-aviso at-aviso-error at-plan-aviso" role="alert">{error}</p>}
            <div className="at-plan-caja at-plan-pagar">
              <p>
                Mensualidad {desde}
                <strong>{mensualidad}</strong>
                <small>IVA incluido.</small>
              </p>
              <button type="button" className="at-boton at-boton-principal" onClick={onInscribir}
                disabled={ocupado || (!datos.contratoActualFirmado && !acepta)}>
                {ocupado ? <Loader2 size={18} className="spin" /> : <CreditCard size={18} />}
                {rotuloBoton}
              </button>
            </div>
          </>
        )}

        <div className="at-plan-pie">
          <Link className="at-plan-perfil" to={ROUTES.profile}>Ir a mi perfil</Link>
        </div>
      </section>
    </main>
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
