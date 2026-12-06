import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, CreditCard, Loader2 } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { diasHasta, fechaLarga, historialCobros, montoCLP } from '../utils/activacionTienda';
import MiPlanBaja from './MiPlanBaja';
import MiPlanCambio from './MiPlanCambio';

/** Cobros por pagina: con 4 la tarjeta «Tus cobros» queda a la altura de «Tu plan». */
export const COBROS_POR_PAGINA = 4;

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
  const [pagina, setPagina] = useState(0);
  const paginas = Math.max(1, Math.ceil(historial.length / COBROS_POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas - 1);
  const visibles = historial.slice(paginaActual * COBROS_POR_PAGINA, (paginaActual + 1) * COBROS_POR_PAGINA);
  const porPagar = historial.filter((c) => c.estado === 'Sin pagar');
  const hayPago = impaga && Boolean(datos.pagoPendienteUrl);
  const tarjeta = datos.tarjetaTipo === 'AmericanExpress' ? 'Amex' : datos.tarjetaTipo;
  // La tienda actual ya vendía: al inscribir su tarjeta no «se activa».
  const actual = datos.modelo === 'LEGADO';

  const titulo = impaga ? 'Tienes una mensualidad pendiente'
    : baja ? 'Mi plan'
      : pausada ? 'Tu mensualidad está en pausa'
        : recien ? (actual ? 'Tu tarjeta quedó inscrita' : '¡Tu tienda está activa!') : 'Mi plan';
  const estado = conPlazo ? `Tienes hasta el ${fechaLarga(datos.plazoHasta)} para pagar. Mientras tanto tu tienda se sigue viendo.`
    : impaga ? 'Tu tienda dejó de mostrarse en RepuesTop. Vuelve a verse apenas se pague; los pedidos que ya te pagaron siguen en curso.'
      : baja ? 'Pediste la baja de tu plan.'
        : pausada ? 'Mientras tu cuenta esté desactivada o suspendida no se te cobra la mensualidad. El cobro se reanuda solo cuando tu cuenta vuelve.'
          : recien && actual && enPrueba ? '' : 'Ya se ve en RepuesTop y puede vender.';

  return (
    <main className="at-pagina">
      <section className="at-plan">
        <header className="at-rev-cabecera at-plan-cabecera">
          {tienda && <p className="at-rev-tienda">{tienda}</p>}
          <h1>{titulo}</h1>
          {estado && <p role="status">{estado}</p>}
        </header>

        {aviso && <p className="at-aviso at-plan-aviso" role="status">{aviso}</p>}

        {enPrueba && (
          <ol className="at-rev-pasos at-act-pasos at-plan-caja at-plan-pasos">
            <li className="hecho">
              <span className="at-rev-marca"><Check size={14} aria-label="Listo" /></span>
              <h2>{actual ? 'Tienda activa' : 'Tienda activada'}</h2>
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

        <div className="at-plan-columnas">
          <section className="at-plan-caja at-plan-cobros">
            <h2>Tus cobros</h2>
            {historial.length === 0 && <p className="at-plan-vacio">Todavía no tienes cobros.</p>}
            {historial.length > 0 && (
              <ul>
                {visibles.map((c) => (
                  <li key={c.clave}>
                    <strong className="at-cobro-concepto">{c.concepto}</strong>
                    <span className="at-cobro-fecha">{c.fecha}</span>
                    <strong className="at-cobro-monto">{c.monto}</strong>
                    <span className={`at-plan-estado ${c.estado === 'Pagado' ? 'pagado' : c.estado === 'Sin pagar' ? 'impago' : ''}`}>{c.estado}</span>
                    <span className="at-cobro-documento">
                      {c.documento && (
                        <>
                          {c.documento}{' '}
                          <button type="button" className="at-enlace" onClick={() => onVerDocumento(c.id)} disabled={abriendoDocumento === c.id}>
                            {abriendoDocumento === c.id ? 'Abriendo…' : 'Ver'}
                          </button>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {paginas > 1 && (
              <nav className="at-plan-paginas" aria-label="Páginas de cobros">
                <button type="button" aria-label="Cobros más nuevos" disabled={paginaActual === 0} onClick={() => setPagina(paginaActual - 1)}>
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <span>{paginaActual + 1} de {paginas}</span>
                <button type="button" aria-label="Cobros anteriores" disabled={paginaActual === paginas - 1} onClick={() => setPagina(paginaActual + 1)}>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </nav>
            )}
          </section>

          <aside className="at-plan-caja at-plan-resumen">
            <h2>Tu plan</h2>
            <dl className="at-plan-datos">
              <div><dt>Plan</dt><dd>{plan.nombre}</dd></div>
              {!sinCobros && !enPrueba && <div><dt>Mensualidad</dt><dd>{montoCLP(plan.mensualidadMonto)}</dd></div>}
              {datos.tarjetaUltimos4 && <div><dt>Tarjeta</dt><dd>{tarjeta} •••• {datos.tarjetaUltimos4}</dd></div>}
            </dl>
            {!sinCobros && !actual && ['PRUEBA', 'ACTIVA'].includes(datos.estadoSuscripcion) && (
              <MiPlanCambio datos={datos} sellerId={sellerId} onCambio={onCambio} />
            )}
            {!sinCobros && (
              <button type="button" className="at-enlace at-plan-cambiar" onClick={onCambiarTarjeta} disabled={ocupado}>
                {ocupado ? <Loader2 size={16} className="spin" /> : <CreditCard size={16} aria-hidden="true" />}
                Cambiar tarjeta
              </button>
            )}
            <div className="at-plan-acciones">
              {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
              <Link className="at-plan-perfil" to={ROUTES.profile}>Ir a mi perfil</Link>
              {!baja && <MiPlanBaja datos={datos} sellerId={sellerId} onCambio={onCambio} />}
            </div>
          </aside>
        </div>

        {/* Con la baja en curso hay cosas por hacer: va a todo el ancho, no apretada junto al plan. */}
        {baja && <MiPlanBaja datos={datos} sellerId={sellerId} onCambio={onCambio} />}

        {hayPago && (
          <div className="at-plan-caja at-plan-pagar">
            <p>
              Total pendiente
              {porPagar.length === 1 && <strong>{porPagar[0].monto}</strong>}
              <small>Flow se abre en otra pestaña. Al volver, esta página se actualiza sola.</small>
            </p>
            <a className="at-boton at-boton-principal" href={datos.pagoPendienteUrl} target="_blank" rel="noopener noreferrer">Pagar ahora</a>
          </div>
        )}
      </section>
    </main>
  );
}
