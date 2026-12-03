import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, CreditCard, EyeOff, Gift, Loader2, Store } from 'lucide-react';
import { acceptSellerAdhesionApi, activarTiendaApi, cambiarTarjetaTiendaApi, getActivacionTiendaApi, getDocumentoCobroTiendaApi, getSellerAdhesionPreviewApi, getStoreDocumentUrlApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import { useAlVolver } from '../hooks/useAlVolver';
import { montoCLP, fechaLarga, tiempoRestante, textoRestante } from '../utils/activacionTienda';
import MiPlanActivo from '../components/MiPlanActivo';
import RevisionTienda from '../components/RevisionTienda';
import ActivacionNueva from '../components/ActivacionNueva';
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
  // Con un pago pendiente se paga en otra pestaña: al volver se pregunta de nuevo.
  useAlVolver(Boolean(datos?.pagoPendienteUrl), cargar);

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
    return (
      <MiPlanActivo
        tienda={user?.storeName}
        datos={datos}
        sellerId={sellerId}
        recien={resultado === 'activada'}
        aviso={avisoPlan || AVISOS_TARJETA[resultado]}
        error={error}
        ocupado={ocupado}
        onCambiarTarjeta={cambiarTarjeta}
        onVerDocumento={verDocumento}
        abriendoDocumento={abriendoDocumento}
        onCambio={alCambiarPlan}
      />
    );
  }
  if (!datos.aprobada) {
    return (
      <RevisionTienda sellerId={sellerId} tienda={user?.storeName} correo={user?.email}
        plan={datos.plan} dentroCupo={datos.dentroCupo} />
    );
  }

  return (
    <ActivacionNueva
      tienda={user?.storeName}
      datos={datos}
      plazoDias={plazoDias}
      aviso={AVISOS[resultado]}
      error={error}
      acepta={acepta}
      onAcepta={setAcepta}
      ocupado={ocupado}
      onActivar={activar}
      rotuloBoton={resultado === 'pendiente' ? 'Revisar mi activación' : 'Inscribir tarjeta y activar'}
      onContrato={verContratoFirmado}
      abriendoContrato={abriendoContrato}
    />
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
