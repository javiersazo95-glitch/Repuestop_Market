import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, CreditCard, EyeOff, Gift, Loader2, ShieldCheck, Store } from 'lucide-react';
import { acceptSellerAdhesionApi, activarTiendaApi, cambiarTarjetaTiendaApi, getActivacionTiendaApi, getDocumentoCobroTiendaApi, getSellerAdhesionPreviewApi, getStoreDocumentUrlApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import { montoCLP, fechaLarga, diasHasta, historialCobros, tiempoRestante, textoRestante } from '../utils/activacionTienda';
import MiPlanBaja from '../components/MiPlanBaja';
import { useParametro } from '../remoteConfig/hooks';
import '../styles/activar-tienda.css';

/** Lo que Flow o el backend informan al volver (`?resultado=`). */
const AVISOS = {
  activada: null,
  tarjeta_no_inscrita: 'La tarjeta no quedó inscrita y no se hizo ningún cobro. Puedes intentarlo nuevamente.',
  pago_rechazado: 'Tu banco rechazó el pago y no se hizo ningún cobro. Intenta con la misma tarjeta o con otra.',
  pendiente: 'Todavía estamos confirmando tu activación. No vuelvas a pagar: pulsa «Revisar mi activación» en unos minutos.',
  error: 'No pudimos terminar la activación. Pulsa el botón para continuar; si ya habías pagado, no se cobrará de nuevo.',
};

/** Lo mismo para una tienda ya activada, que vuelve de cambiar su tarjeta. */
const AVISOS_TARJETA = {
  tarjeta_actualizada: 'Guardamos tu tarjeta nueva. Si tenías un cobro pendiente, lo intentaremos en ella.',
  tarjeta_no_inscrita: 'La tarjeta nueva no quedó inscrita. Puedes intentarlo nuevamente.',
  pendiente: 'Todavía estamos confirmando tu tarjeta. Revisa esta página en unos minutos.',
  error: 'No pudimos confirmar tu tarjeta nueva. Intenta nuevamente.',
};

/**
 * Activacion de la tienda (modelo con suscripcion): la tienda acepta los montos aqui, porque la
 * pagina de Flow donde inscribe la tarjeta no los muestra. Ya activada, muestra su plan, permite
 * cambiar la tarjeta y pagar una mensualidad pendiente.
 */
export default function ActivarTiendaPage() {
  const { user, role } = useAuth();
  const sellerId = role === 'SELLER' ? user?.sellerId : null;
  const [params, setParams] = useSearchParams();
  const resultado = params.get('resultado');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [avisoPlan, setAvisoPlan] = useState('');
  const [abriendoDocumento, setAbriendoDocumento] = useState(null);
  const [aceptaContrato, setAceptaContrato] = useState(false);
  const [abriendoContrato, setAbriendoContrato] = useState(false);
  useDocumentTitle(datos && (datos.modelo === 'LEGADO' || !datos.pendienteActivacion) ? 'Mi plan' : 'Activa tu tienda');
  // Dias que la tienda sigue visible si un cobro mensual falla (parametro del mantenedor).
  const plazoDias = useParametro('tienda.suscripcion.plazo.dias', 7);

  const cargar = useCallback(async () => {
    if (!sellerId) return;
    try {
      setDatos(await getActivacionTiendaApi(sellerId));
    } catch (err) {
      setError(err?.message || 'No pudimos cargar tu activación.');
    }
  }, [sellerId]);

  useEffect(() => { cargar(); }, [cargar]);

  const activar = async (aceptaDirecto = false) => {
    setOcupado(true);
    setError('');
    try {
      const inicio = await activarTiendaApi(sellerId, {
        aceptaCondiciones: acepta || aceptaDirecto === true,
        implementacionMonto: datos.plan.implementacionMonto,
        mensualidadMonto: datos.plan.mensualidadMonto,
      });
      if (inicio.url) {
        window.location.assign(inicio.url);
        return;
      }
      setParams({ resultado: String(inicio.resultado).toLowerCase() }, { replace: true });
      await cargar();
    } catch (err) {
      setError(err?.message || 'No se pudo iniciar la activación.');
      await cargar();
    }
    setOcupado(false);
  };

  /** I8: abre el contrato actualizado (el PDF real del servidor) para leerlo antes de aceptarlo. */
  const verContrato = async () => {
    setAbriendoContrato(true);
    setError('');
    try {
      const blob = await getSellerAdhesionPreviewApi(sellerId);
      window.open(URL.createObjectURL(blob), '_blank', 'noopener');
    } catch (err) {
      setError(err?.message || 'No pudimos abrir el contrato. Intenta nuevamente.');
    }
    setAbriendoContrato(false);
  };

  /** Abre el contrato que la tienda nueva ya firmó, a mano antes de autorizar el cobro. */
  const verContratoFirmado = async () => {
    // La pestaña se abre antes de pedir el enlace: después del await el navegador la bloquea.
    const pestana = window.open('', '_blank');
    setAbriendoContrato(true);
    setError('');
    try {
      const data = await getStoreDocumentUrlApi(sellerId, 'CONTRATO_ADHESION');
      if (!data?.url) throw new Error('No se recibió un enlace para el contrato.');
      if (pestana) { pestana.opener = null; pestana.location.href = data.url; } else { window.location.assign(data.url); }
    } catch (err) {
      pestana?.close();
      setError(err?.message || 'No pudimos abrir el contrato. Intenta nuevamente.');
    }
    setAbriendoContrato(false);
  };

  /**
   * Tienda actual (I8): acepta el contrato que dice que despues de su año paga y, con eso firmado,
   * inscribe la tarjeta. Firmar y cobrar van juntos para que la aceptacion llegue justo cuando cambia algo.
   */
  const inscribirActual = async () => {
    if (!datos.contratoActualFirmado) {
      setOcupado(true);
      setError('');
      try {
        await acceptSellerAdhesionApi(sellerId);
      } catch (err) {
        setError(err?.message || 'No pudimos registrar tu aceptación del contrato. Intenta nuevamente.');
        setOcupado(false);
        return;
      }
    }
    await activar(true);
  };

  const alCambiarPlan = async (que) => {
    setAvisoPlan(que === 'garantia' ? 'Listo: sumamos los meses gratis a tu plan.' : '');
    setParams({}, { replace: true });
    await cargar();
  };

  /** Abre la factura o boleta de un cobro; el enlace es de un solo uso, asi que se pide al hacer clic. */
  const verDocumento = async (cobroId) => {
    setAbriendoDocumento(cobroId);
    setError('');
    try {
      const { url } = await getDocumentoCobroTiendaApi(sellerId, cobroId);
      window.open(url, '_blank', 'noopener');
    } catch (err) {
      setError(err?.message || 'No pudimos abrir el documento. Intenta nuevamente.');
    }
    setAbriendoDocumento(null);
  };

  const cambiarTarjeta = async () => {
    setOcupado(true);
    setError('');
    try {
      const inicio = await cambiarTarjetaTiendaApi(sellerId);
      if (inicio.url) {
        window.location.assign(inicio.url);
        return;
      }
    } catch (err) {
      setError(err?.message || 'No pudimos abrir Flow para cambiar tu tarjeta.');
    }
    setOcupado(false);
  };

  if (!sellerId) {
    return (
      <Tarjeta icono={Store} titulo="Esta página es para tiendas">
        <p>Ingresa con la cuenta de tu casa de repuestos para activarla.</p>
        <Link className="at-boton at-boton-principal" to={ROUTES.home}>Ir al inicio</Link>
      </Tarjeta>
    );
  }
  if (!datos) {
    return (
      <Tarjeta icono={error ? AlertCircle : Loader2} titulo={error ? 'No pudimos cargar tu activación' : 'Cargando…'}>
        {error && <><p role="alert">{error}</p><button type="button" className="at-boton at-boton-principal" onClick={() => { setError(''); cargar(); }}>Reintentar</button></>}
      </Tarjeta>
    );
  }
  if (!datos.plan) {
    return (
      <Tarjeta icono={CheckCircle2} titulo="Tu tienda no necesita activación">
        <p>Mantienes las condiciones con las que te incorporaste.</p>
        <Link className="at-boton at-boton-principal" to={ROUTES.profile}>Ir a mi perfil</Link>
      </Tarjeta>
    );
  }

  const { plan } = datos;
  // Tienda actual (D23): un año sin mensualidad; al terminar inscribe su tarjeta, sin implementación.
  if (datos.modelo === 'LEGADO' && !datos.estadoSuscripcion) {
    const oculta = datos.pendienteActivacion;
    const enPlazo = Boolean(datos.plazoSinTarjetaHasta) && !oculta;
    const terminado = oculta || enPlazo;
    const avisoActual = AVISOS[resultado];
    return (
      <Tarjeta
        icono={oculta ? EyeOff : enPlazo ? Clock : Gift}
        titulo={oculta ? 'Tu tienda dejó de mostrarse' : enPlazo ? 'Inscribe tu tarjeta para seguir' : 'Tu año sin mensualidad'}
      >
        {oculta
          ? <p className="at-aviso at-aviso-error" role="status">Vuelve a verse apenas inscribas tu tarjeta. Los pedidos ya pagados siguen en curso.</p>
          : enPlazo
            ? <p className="at-aviso" role="status">Tienes hasta el {fechaLarga(datos.plazoSinTarjetaHasta)} para inscribirla. Tu tienda se sigue viendo.</p>
            : <p>Termina el {fechaLarga(datos.finGratis)}. No pagas implementación.</p>}
        {!oculta && (
          <Contador
            hasta={enPlazo ? datos.plazoSinTarjetaHasta : datos.finGratis}
            incluirDia={enPlazo}
            etiqueta={enPlazo ? 'Para inscribirla quedan' : 'Te quedan'}
          />
        )}
        {avisoActual && <p className="at-aviso" role="status">{avisoActual}</p>}
        <dl className="at-montos">
          <div><dt>{terminado ? 'Mensualidad' : 'Mensualidad desde esa fecha'}</dt><dd>{montoCLP(plan.mensualidadMonto)}</dd></div>
          <div><dt>Implementación</dt><dd>{montoCLP(0)}</dd></div>
        </dl>
        {datos.inscripcionAbierta && (
          <>
            {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
            {!datos.contratoActualFirmado && (
              <>
                <button type="button" className="at-enlace" onClick={verContrato} disabled={abriendoContrato}>
                  {abriendoContrato ? 'Abriendo…' : 'Leer el contrato actualizado'}
                </button>
                <label className="at-acepto">
                  <input type="checkbox" checked={aceptaContrato} onChange={(e) => setAceptaContrato(e.target.checked)} disabled={ocupado} />
                  <span>
                    Acepto el contrato actualizado, que incluye la mensualidad de {montoCLP(plan.mensualidadMonto)}
                    {terminado ? ' desde hoy' : ` desde el ${fechaLarga(datos.finGratis)}`} y su cobro automático.
                  </span>
                </label>
              </>
            )}
            <button type="button" className="at-boton at-boton-principal" onClick={inscribirActual}
              disabled={ocupado || (!datos.contratoActualFirmado && !aceptaContrato)}>
              {ocupado ? <Loader2 size={18} className="spin" /> : <CreditCard size={18} />}
              {resultado === 'pendiente' ? 'Revisar mi inscripción' : 'Inscribir mi tarjeta'}
            </button>
            <p className="at-nota">
              Montos con IVA incluido. Al inscribirla autorizas el cobro automático de {montoCLP(plan.mensualidadMonto)} al mes
              {terminado ? ', desde hoy.' : ` desde el ${fechaLarga(datos.finGratis)}.`}
              {' '}Se inscribe en la página segura de Flow; RepuesTop no ve ni guarda los datos de tu tarjeta.
            </p>
          </>
        )}
      </Tarjeta>
    );
  }
  if (!datos.pendienteActivacion) {
    const impaga = datos.estadoSuscripcion === 'IMPAGA';
    const pausada = datos.estadoSuscripcion === 'PAUSADA';
    // Con plazo debe una mensualidad pero la tienda se sigue viendo.
    const conPlazo = impaga && Boolean(datos.plazoHasta);
    const avisoTarjeta = avisoPlan || AVISOS_TARJETA[resultado];
    const recien = resultado === 'activada';
    const baja = datos.bajaEnCurso;
    // Con la baja pedida o el cobro en pausa no hay proximo cobro que mostrar.
    const sinCobros = baja || pausada;
    const diasGratis = !sinCobros && datos.estadoSuscripcion === 'PRUEBA' ? diasHasta(datos.primerCobro) : 0;
    const historial = historialCobros(datos.cobros);
    return (
      <Tarjeta
        icono={impaga || pausada || baja ? AlertCircle : CheckCircle2}
        titulo={impaga ? 'Tienes una mensualidad pendiente' : baja ? 'Mi plan' : pausada ? 'Tu mensualidad está en pausa'
          : recien ? '¡Tu tienda está activa!' : 'Mi plan'}
      >
        <p role="status">
          {conPlazo ? `Tienes hasta el ${fechaLarga(datos.plazoHasta)} para pagar. Mientras tanto tu tienda se sigue viendo.`
            : impaga ? 'Tu tienda dejó de mostrarse en RepuesTop. Vuelve a verse apenas se pague; los pedidos que ya te pagaron siguen en curso.'
            : baja ? 'Pediste la baja de tu plan.'
            : pausada ? 'Mientras tu cuenta esté desactivada o suspendida no se te cobra la mensualidad. El cobro se reanuda solo cuando tu cuenta vuelve.'
              : 'Ya se ve en RepuesTop y puede vender.'}
        </p>
        {avisoTarjeta && <p className="at-aviso" role="status">{avisoTarjeta}</p>}
        <dl className="at-montos">
          <div><dt>Plan</dt><dd>{plan.nombre}</dd></div>
          {!sinCobros && (datos.primerCobro && datos.estadoSuscripcion === 'PRUEBA'
            ? <div><dt>Primera mensualidad</dt><dd>{montoCLP(plan.mensualidadMonto)} el {fechaLarga(datos.primerCobro)}</dd></div>
            : <div><dt>Mensualidad</dt><dd>{montoCLP(plan.mensualidadMonto)}</dd></div>)}
          {diasGratis > 0 && <div><dt>Días sin mensualidad</dt><dd>{diasGratis}</dd></div>}
          {datos.tarjetaUltimos4 && <div><dt>Tarjeta</dt><dd>{datos.tarjetaTipo} terminada en {datos.tarjetaUltimos4}</dd></div>}
        </dl>
        {historial.length > 0 && (
          <section className="at-bloque">
            <h2>Tus cobros</h2>
            <ul className="at-cobros">
              {historial.map((c) => (
                <li key={c.clave}>
                  <span>{c.concepto}{c.fecha ? ` · ${c.fecha}` : ''}</span>
                  <strong>
                    {c.monto} · {c.estado}
                    {c.documento && (
                      <>
                        {' · '}{c.documento}{' · '}
                        <button type="button" className="at-enlace" onClick={() => verDocumento(c.id)} disabled={abriendoDocumento === c.id}>
                          {abriendoDocumento === c.id ? 'Abriendo…' : 'Ver'}
                        </button>
                      </>
                    )}
                  </strong>
                </li>
              ))}
            </ul>
          </section>
        )}
        {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}
        {impaga && datos.pagoPendienteUrl && (
          <a className="at-boton at-boton-principal" href={datos.pagoPendienteUrl}>Pagar ahora</a>
        )}
        {!sinCobros && (
          <button type="button" className="at-boton at-boton-secundario" onClick={cambiarTarjeta} disabled={ocupado}>
            {ocupado ? <Loader2 size={18} className="spin" /> : <CreditCard size={18} />}
            Cambiar tarjeta
          </button>
        )}
        <Link className={`at-boton ${impaga ? 'at-boton-secundario' : 'at-boton-principal'}`} to={ROUTES.profile}>Ir a mi perfil</Link>
        <MiPlanBaja datos={datos} sellerId={sellerId} onCambio={alCambiarPlan} />
      </Tarjeta>
    );
  }
  if (!datos.aprobada) {
    return (
      <Tarjeta icono={ShieldCheck} titulo="Estamos revisando tu tienda">
        <p>Podrás activarla cuando aprobemos tus documentos. Te avisaremos por correo.</p>
        <Link className="at-boton at-boton-principal" to={ROUTES.profile}>Ir a mi perfil</Link>
      </Tarjeta>
    );
  }

  const aviso = AVISOS[resultado];
  return (
    <Tarjeta icono={Store} titulo="Activa tu tienda">
      <p>Aprobamos tus documentos. Al activarla, tu tienda se publica en RepuesTop y puede vender.</p>
      {aviso && <p className="at-aviso" role="status">{aviso}</p>}

      <section className="at-bloque">
        <h2>Plan {plan.nombre}</h2>
        <ul>{plan.beneficios.map((b) => <li key={b}>{b}</li>)}</ul>
      </section>

      <dl className="at-montos">
        <div><dt>Hoy, implementación (pago único)</dt><dd>{montoCLP(plan.implementacionMonto)}</dd></div>
        <div><dt>Desde el {fechaLarga(datos.primerCobro)}, cada mes</dt><dd>{montoCLP(plan.mensualidadMonto)}</dd></div>
      </dl>
      <p className="at-nota">
        Montos con IVA incluido.{' '}
        {datos.dentroCupo
          ? `Estás entre las primeras tiendas: ${plan.mesesGratis} meses sin mensualidad. Si al terminar no estás conforme, puedes pedir ${plan.garantiaMeses} meses más, una sola vez.`
          : 'La primera mensualidad se cobra 30 días después de activar.'}
        {' '}Además, cada venta paga la tarifa de servicio y el costo de Flow, como indica tu contrato.
      </p>

      <button type="button" className="at-enlace" onClick={verContratoFirmado} disabled={abriendoContrato}>
        {abriendoContrato ? 'Abriendo…' : 'Leer el contrato'}
      </button>

      <label className="at-acepto">
        <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} disabled={ocupado} />
        <span>
          Acepto estos montos y autorizo a que se cobren automáticamente en la tarjeta que inscriba:
          {' '}{montoCLP(plan.implementacionMonto)} ahora y {montoCLP(plan.mensualidadMonto)} cada mes desde el {fechaLarga(datos.primerCobro)}.
          {plazoDias > 0
              ? ` Si un cobro mensual falla tengo ${plazoDias} días para pagarlo; después mi tienda deja de mostrarse hasta ponerme al día.`
              : ' Si un cobro mensual no se paga, mi tienda deja de mostrarse hasta ponerme al día.'}
        </span>
      </label>

      {error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>}

      <button type="button" className="at-boton at-boton-principal" onClick={activar} disabled={!acepta || ocupado}>
        {ocupado ? <Loader2 size={18} className="spin" /> : <CreditCard size={18} />}
        {resultado === 'pendiente' ? 'Revisar mi activación' : 'Inscribir tarjeta y activar'}
      </button>
      <p className="at-nota">Vas a inscribir tu tarjeta en la página segura de Flow. RepuesTop no ve ni guarda sus datos.</p>
    </Tarjeta>
  );
}

/** Cuenta regresiva en días y horas; se actualiza cada minuto y desaparece al llegar a cero. */
function Contador({ hasta, incluirDia = false, etiqueta }) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 60000);
    return () => clearInterval(id);
  }, []);
  const t = tiempoRestante(hasta, { incluirDia, ahora });
  if (t.termino) return null;
  return (
    <p className="at-contador" role="timer">
      <Clock size={16} aria-hidden="true" /> {etiqueta} <strong>{textoRestante(t)}</strong>
    </p>
  );
}

function Tarjeta({ icono: Icono, titulo, children }) {
  return (
    <main className="at-pagina">
      <section className="at-tarjeta">
        <div className="at-titulo">
          <span className="at-icono"><Icono size={22} aria-hidden="true" /></span>
          <h1>{titulo}</h1>
        </div>
        {children}
      </section>
    </main>
  );
}
