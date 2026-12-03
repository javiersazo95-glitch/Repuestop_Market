import React from 'react';
import { Link } from 'react-router-dom';
import { Check, CreditCard, Loader2 } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { diasHasta, fechaLarga, historialCobros, montoCLP } from '../utils/activacionTienda';
import MiPlanBaja from './MiPlanBaja';

/**
 * Plan de una tienda ya activada («Mi plan»): en qué estado está, cuándo es el próximo cobro, la
 * tarjeta, los cobros hechos y la baja. Misma línea visual que la revisión y la activación.
 */
export default function MiPlanActivo({
  tienda, datos, sellerId, recien, aviso, error, ocupado, onCambiarTarjeta, onVerDocumento,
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
  const enPrueba = !sinCobros && datos.estadoSuscripcion === 'PRUEBA' && Boolean(datos.primerCobro);
  const diasGratis = enPrueba ? diasHasta(datos.primerCobro) : 0;
  const historial = historialCobros(datos.cobros);

  const titulo = impaga ? 'Tienes una mensualidad pendiente'
    : baja ? 'Mi plan'
      : pausada ? 'Tu mensualidad está en pausa'
        : recien ? '¡Tu tienda está activa!' : 'Mi plan';
  const estado = conPlazo ? `Tienes hasta el ${fechaLarga(datos.plazoHasta)} para pagar. Mientras tanto tu tienda se sigue viendo.`
    : impaga ? 'Tu tienda dejó de mostrarse en RepuesTop. Vuelve a verse apenas se pague; los pedidos que ya te pagaron siguen en curso.'
      : baja ? 'Pediste la baja de tu plan.'
        : pausada ? 'Mientras tu cuenta esté desactivada o suspendida no se te cobra la mensualidad. El cobro se reanuda solo cuando tu cuenta vuelve.'
          : 'Ya se ve en RepuesTop y puede vender.';

  return (
    <main className="at-pagina">
      <section className="at-rev">
        <header className="at-rev-cabecera">
          {tienda && <p className="at-rev-tienda">{tienda}</p>}
          <h1>{titulo}</h1>
          <p role="status">{estado}</p>
        </header>

        <div className="at-act-aviso">{aviso && <p className="at-aviso" role="status">{aviso}</p>}</div>

        {enPrueba && (
          <ol className="at-rev-pasos at-act-pasos">
            <li className="hecho">
              <span className="at-rev-marca"><Check size={14} aria-label="Listo" /></span>
              <h2>Tienda activada</h2>
            </li>
            <li className="actual" aria-current="step">
              <span className="at-rev-marca" />
              <h2>{diasGratis > 0 ? `Te quedan ${diasGratis} días sin mensualidad` : 'Período sin mensualidad'}</h2>
            </li>
            <li>
              <span className="at-rev-marca" />
              <h2 className="at-act-fila">Primera mensualidad <strong>{montoCLP(plan.mensualidadMonto)}</strong></h2>
              <p>El {fechaLarga(datos.primerCobro)}, con cobro automático a tu tarjeta.</p>
            </li>
          </ol>
        )}

        <dl className="at-plan-datos">
          <div><dt>Plan</dt><dd>{plan.nombre}</dd></div>
          {!sinCobros && !enPrueba && <div><dt>Mensualidad</dt><dd>{montoCLP(plan.mensualidadMonto)}</dd></div>}
          {datos.tarjetaUltimos4 && <div><dt>Tarjeta</dt><dd>{datos.tarjetaTipo} terminada en {datos.tarjetaUltimos4}</dd></div>}
        </dl>
        {!sinCobros && (
          <button type="button" className="at-enlace at-plan-cambiar" onClick={onCambiarTarjeta} disabled={ocupado}>
            {ocupado ? <Loader2 size={16} className="spin" /> : <CreditCard size={16} aria-hidden="true" />}
            Cambiar tarjeta
          </button>
        )}

        {historial.length > 0 && (
          <section className="at-plan-cobros">
            <h2>Tus cobros</h2>
            <ul>
              {historial.map((c) => (
                <li key={c.clave}>
                  <div>
                    <strong>{c.concepto}</strong>
                    {c.fecha && <span>{c.fecha}</span>}
                    {c.documento && (
                      <span>
                        {c.documento}{' '}
                        <button type="button" className="at-enlace" onClick={() => onVerDocumento(c.id)} disabled={abriendoDocumento === c.id}>
                          {abriendoDocumento === c.id ? 'Abriendo…' : 'Ver'}
                        </button>
                      </span>
                    )}
                  </div>
                  <div className="at-plan-monto">
                    <strong>{c.monto}</strong>
                    <span className={`at-plan-estado ${c.estado === 'Pagado' ? 'pagado' : c.estado === 'Sin pagar' ? 'impago' : ''}`}>{c.estado}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="at-act-pie">
          {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
          {impaga && datos.pagoPendienteUrl && (
            <a className="at-boton at-boton-principal" href={datos.pagoPendienteUrl}>Pagar ahora</a>
          )}
          <Link className={`at-boton ${impaga ? 'at-boton-secundario' : 'at-boton-principal'}`} to={ROUTES.profile}>Ir a mi perfil</Link>
          <MiPlanBaja datos={datos} sellerId={sellerId} onCambio={onCambio} />
        </footer>
      </section>
    </main>
  );
}
