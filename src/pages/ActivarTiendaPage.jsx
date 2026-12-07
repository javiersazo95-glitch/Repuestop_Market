import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { acceptSellerAdhesionApi, activarTiendaApi, cambiarTarjetaTiendaApi, getActivacionTiendaApi, getDocumentoCobroTiendaApi, getSellerAdhesionPreviewApi, getStoreDocumentUrlApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import { useAlVolver } from '../hooks/useAlVolver';
import MiPlanActivo from '../components/MiPlanActivo';
import RevisionTienda from '../components/RevisionTienda';
import ActivacionNueva from '../components/ActivacionNueva';
import PlanVista from '../components/PlanVista';
import MiPlanSinMensualidad from '../components/MiPlanSinMensualidad';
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
        diferenciaMonto: datos.plan.diferenciaMonto ?? undefined,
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
      <PlanVista
        titulo="Esta página es para tiendas"
        estado="Ingresa con la cuenta de tu casa de repuestos para activarla."
        pie={<Link className="at-boton at-boton-principal" to={ROUTES.home}>Ir al inicio</Link>}
      />
    );
  }
  if (!datos) {
    return error ? (
      <PlanVista
        titulo="No pudimos cargar tu activación"
        pie={<button type="button" className="at-boton at-boton-principal" onClick={() => { setError(''); cargar(); }}>Reintentar</button>}
      >
        <p className="at-aviso at-aviso-error" role="alert">{error}</p>
      </PlanVista>
    ) : (
      <PlanVista titulo="Cargando…">
        <Loader2 size={28} className="spin at-vista-girando" aria-hidden="true" />
      </PlanVista>
    );
  }
  if (!datos.plan) {
    return (
      <PlanVista
        tienda={user?.storeName}
        titulo="Tu tienda no necesita activación"
        estado="Mantienes las condiciones con las que te incorporaste."
        pie={<Link className="at-boton at-boton-principal" to={ROUTES.profile}>Ir a mi perfil</Link>}
      />
    );
  }

  // Tienda actual (D23): un año sin mensualidad; al terminar inscribe su tarjeta, sin implementación.
  if (datos.modelo === 'LEGADO' && !datos.estadoSuscripcion) {
    return (
      <MiPlanSinMensualidad
        tienda={user?.storeName}
        datos={datos}
        aviso={AVISOS[resultado]}
        error={error}
        ocupado={ocupado}
        acepta={aceptaContrato}
        onAcepta={setAceptaContrato}
        onContrato={verContrato}
        abriendoContrato={abriendoContrato}
        onInscribir={inscribirActual}
        rotuloBoton={resultado === 'pendiente' ? 'Revisar mi inscripción' : 'Inscribir mi tarjeta'}
      />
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
      sellerId={sellerId}
      onCambioPlan={() => { setAcepta(false); return cargar(); }}
    />
  );
}
