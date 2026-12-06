import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CreditCard, Gift, Loader2 } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { fechaLarga, montoCLP, textoRestante, tiempoRestante } from '../utils/activacionTienda';

/**
 * Plan de una tienda actual (D23): un año sin mensualidad y, al terminar, inscribe su tarjeta sin pagar
 * implementación. Misma distribución que «Mi plan».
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

  const titulo = oculta ? 'Tu tienda dejó de mostrarse' : enPlazo ? 'Inscribe tu tarjeta para seguir' : 'Tu año sin mensualidad';
  const estado = oculta ? 'Vuelve a verse apenas inscribas tu tarjeta. Los pedidos ya pagados siguen en curso.'
    : enPlazo ? `Tienes hasta el ${fechaLarga(datos.plazoSinTarjetaHasta)} para inscribirla. Tu tienda se sigue viendo.`
      : `Termina el ${fechaLarga(datos.finGratis)}. No pagas implementación.`;
  const paso = oculta ? 'Inscribe tu tarjeta'
    : restante ? `${enPlazo ? 'Para inscribirla quedan' : 'Te quedan'} ${restante}`
      : enPlazo ? 'Inscribe tu tarjeta' : 'Período sin mensualidad';

  return (
    <main className="at-pagina">
      <section className="at-plan">
        <header className="at-rev-cabecera at-plan-cabecera">
          {tienda && <p className="at-rev-tienda">{tienda}</p>}
          <h1>{titulo}</h1>
          <p role="status">{estado}</p>
          {!terminado && (
            <p className="at-gracias">
              <Gift size={18} aria-hidden="true" />
              En agradecimiento por ser una de las primeras tiendas en confiar en RepuesTop, te obsequiamos un año sin mensualidad.
            </p>
          )}
        </header>

        {aviso && <p className="at-aviso at-plan-aviso" role="status">{aviso}</p>}

        <ol className="at-rev-pasos at-act-pasos at-plan-caja at-plan-pasos">
          <li className="hecho">
            <span className="at-rev-marca"><Check size={14} aria-label="Listo" /></span>
            <h2>{terminado ? 'Año sin mensualidad' : 'Tienda activa'}</h2>
          </li>
          <li className="actual" aria-current="step">
            <span className="at-rev-marca" />
            <h2 role="timer">{paso}</h2>
          </li>
          <li>
            <span className="at-rev-marca" />
            <h2 className="at-act-fila">Primera mensualidad <strong>{mensualidad}</strong></h2>
            <p>{terminado ? 'Al inscribir tu tarjeta' : `El ${fechaLarga(datos.finGratis)}`}, con cobro automático.</p>
          </li>
        </ol>

        <div className="at-plan-columnas">
          <section className="at-plan-caja at-plan-cobros">
            <h2>Tu tarjeta</h2>
            {!datos.inscripcionAbierta && <p className="at-plan-vacio">Todavía no necesitas inscribirla.</p>}
            {datos.inscripcionAbierta && (
              <div className="at-plan-contrato">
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
          </section>

          <aside className="at-plan-caja at-plan-resumen">
            <h2>Tu plan</h2>
            <dl className="at-plan-datos">
              <div><dt>Plan</dt><dd>{plan.nombre}</dd></div>
              <div><dt>Mensualidad</dt><dd>{mensualidad}</dd></div>
              <div><dt>Implementación</dt><dd>{montoCLP(0)}</dd></div>
            </dl>
            <div className="at-plan-acciones">
              <Link className="at-plan-perfil" to={ROUTES.profile}>Ir a mi perfil</Link>
            </div>
          </aside>
        </div>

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
