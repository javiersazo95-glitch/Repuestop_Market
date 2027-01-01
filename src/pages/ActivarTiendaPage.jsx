import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Store } from 'lucide-react';
import { acceptSellerAdhesionApi, activarTiendaApi, cambiarTarjetaTiendaApi, elegirPlanTiendaApi, getActivacionTiendaApi, getDocumentoCobroTiendaApi, getSellerAdhesionPreviewApi, getSellerStoreApi, getStoreDocumentUrlApi } from '../services/api';
import { qk } from '../services/queryKeys';
import { useAuth } from '../context/AuthContext';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import { useAlVolver } from '../hooks/useAlVolver';
import { PERMISOS_TIENDA } from '../hooks/usePermisosTienda';
import { ElegirPlanTienda, PagoPlanTienda } from '../components/ContratarPlan';
import MiPlanActivo from '../components/MiPlanActivo';
import MiPlanGratis from '../components/MiPlanGratis';
import RevisionTienda from '../components/RevisionTienda';
import { PlanMarco } from '../components/MiPlanPartes';
import { Cargando, ErrorVista, Vacio } from '../components/vista';
import { useParametro } from '../remoteConfig/hooks';
import { conPlanActivo } from '../utils/activacionTienda';
import { sinComisionHasta } from '../utils/fundadora';
import { PLAN_TIENDA_GRATIS } from '../utils/planesTienda';

/** Lo que Flow o el backend informan al volver (`?resultado=`). Los mismos textos de la app. */
const AVISOS = {
  tarjeta_actualizada: 'Guardamos tu tarjeta nueva. Si tenías un cobro pendiente, lo intentaremos en ella.',
  tarjeta_no_inscrita: 'La tarjeta no quedó inscrita y no se hizo ningún cobro. Puedes intentarlo nuevamente.',
  pago_rechazado: 'Tu banco rechazó el pago y no se hizo ningún cobro. Intenta con la misma tarjeta o con otra.',
  pendiente: 'Todavía estamos confirmando con Flow. No vuelvas a pagar: revisa esta página en unos minutos.',
  error: 'No pudimos terminar la inscripción de tu tarjeta. Inténtalo de nuevo; si ya habías pagado, no se cobrará otra vez.',
};

/**
 * «Mi plan» de la tienda: el Gratis, contratar un plan en dos pasos (elegir y ver qué se paga) y el plan contratado. Los montos se
 * aceptan aquí, porque la página de Flow donde se inscribe la tarjeta no los muestra. `?plan=` trae el que eligió en «Planes y
 * precios» o en un candado: queda marcado en la elección.
 */
export default function ActivarTiendaPage() {
  const { user, role } = useAuth();
  const sellerId = role === 'SELLER' ? user?.sellerId : null;
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const resultado = params.get('resultado');
  // Cada vez que llega con un plan elegido, aunque esta página ya estuviera abierta o sea el mismo plan.
  const { key: llegada } = useLocation();
  const plan = params.get('plan');
  const [pedido, setPedido] = useState({ plan, llegada });
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [eligiendo, setEligiendo] = useState(Boolean(plan));
  // El plan del paso 2.
  const [pagando, setPagando] = useState(null);
  const [acepta, setAcepta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [abriendoDocumento, setAbriendoDocumento] = useState(null);
  const [abriendoContrato, setAbriendoContrato] = useState(false);
  useDocumentTitle('Mi plan');
  // Solo para decir hasta cuándo no paga comisión la Fundadora que aún tiene ese beneficio. Misma clave que usa el perfil.
  const { data: ficha } = useQuery({
    queryKey: qk.sellerStore(sellerId),
    queryFn: ({ signal }) => getSellerStoreApi(sellerId, { signal }),
    enabled: Boolean(sellerId),
    staleTime: 5 * 60 * 1000,
  });
  // Días para pagar una mensualidad antes de pasar al Gratis (parámetro del mantenedor).
  const plazoDias = useParametro('tienda.suscripcion.plazo.dias', 7);

  const cargar = useCallback(async () => {
    if (!sellerId) return;
    try {
      setDatos(await getActivacionTiendaApi(sellerId));
    } catch (err) {
      setError(err?.message || 'No pudimos cargar tu plan.');
    }
  }, [sellerId]);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    if (!plan) return;
    setPedido({ plan, llegada });
    setEligiendo(true);
    setPagando(null);
  }, [plan, llegada]);
  // Se aceptan estos montos y este contrato: si algo cambia al releer, se acepta de nuevo.
  const porPagar = datos?.ofertas?.find((o) => o.codigo === pagando);
  const aceptado = porPagar ? [pagando, porPagar.implementacionMonto, porPagar.mensualidadMonto, porPagar.pagaHoy, datos.contratoActualFirmado].join('|') : '';
  useEffect(() => { setAcepta(false); }, [aceptado]);
  // Con un pago pendiente se paga en otra pestaña: al volver se pregunta de nuevo.
  useAlVolver(Boolean(datos?.pagoPendienteUrl), cargar);

  /** Tras contratar, cambiar o cancelar, los candados y el menú del perfil se vuelven a preguntar. */
  const recargar = async () => {
    setParams({}, { replace: true });
    await cargar();
    cache.invalidateQueries({ queryKey: PERMISOS_TIENDA });
    cache.invalidateQueries({ queryKey: ['activacion-tienda'] });
  };

  const contratar = async (oferta) => {
    setOcupado(true);
    setError('');
    try {
      // Firmar y pagar van juntos: el contrato actualizado se acepta justo antes de inscribir la tarjeta.
      if (!datos.contratoActualFirmado) await acceptSellerAdhesionApi(sellerId);
      const inicio = await activarTiendaApi(sellerId, {
        aceptaCondiciones: acepta,
        planCodigo: oferta.codigo,
        implementacionMonto: oferta.implementacionMonto,
        mensualidadMonto: oferta.mensualidadMonto,
        pagaHoy: oferta.pagaHoy,
      });
      if (inicio.url) {
        window.location.assign(inicio.url);
        return;
      }
      await recargar();
      setParams({ resultado: String(inicio.resultado).toLowerCase() }, { replace: true });
    } catch (err) {
      setError(err?.message || 'No se pudo iniciar el pago de tu plan.');
      await cargar();
    }
    setOcupado(false);
  };

  /** Quien se registró con un plan pagado deja de esperar el pago y parte gratis. */
  const partirGratis = async () => {
    setOcupado(true);
    setError('');
    try {
      await elegirPlanTiendaApi(sellerId, PLAN_TIENDA_GRATIS);
      setEligiendo(false);
      await recargar();
    } catch (err) {
      setError(err?.message || 'No pudimos pasarte al plan Gratis. Intenta nuevamente.');
    }
    setOcupado(false);
  };

  /** Abre el contrato actualizado (el PDF real del servidor) para leerlo antes de aceptarlo. */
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

  /** Abre el contrato que la tienda ya firmó, a mano antes de autorizar el cobro. */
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
      <PlanMarco sinPerfil consejo={{ texto: 'Esta página es para tiendas.' }}>
        <Vacio icono={Store} titulo="Esta página es para tiendas" accion={<Link className="vp-boton" to={ROUTES.home}>Ir al inicio</Link>}>Ingresa con la cuenta de tu casa de repuestos para ver tu plan.</Vacio>
      </PlanMarco>
    );
  }
  if (!datos) {
    return (
      <PlanMarco>
        {error ? <ErrorVista titulo="No pudimos cargar tu plan" onReintentar={() => { setError(''); cargar(); }}>{error}</ErrorVista> : <Cargando filas={2} />}
      </PlanMarco>
    );
  }

  const tienda = user?.storeName;
  const sinComision = sinComisionHasta(ficha);
  const conPlan = conPlanActivo(datos);
  if (conPlan || datos.bajaEnCurso) {
    return (
      <MiPlanActivo
        tienda={tienda}
        datos={datos}
        sellerId={sellerId}
        sinComision={sinComision}
        pedido={pedido}
        recien={resultado === 'activada'}
        aviso={AVISOS[resultado]}
        error={error}
        ocupado={ocupado}
        onCambiarTarjeta={cambiarTarjeta}
        onVerDocumento={verDocumento}
        abriendoDocumento={abriendoDocumento}
        onCambio={recargar}
      />
    );
  }

  const antigua = datos.modelo === 'LEGADO';
  if (!antigua && !datos.aprobada) {
    return (
      <RevisionTienda sellerId={sellerId} tienda={tienda} correo={user?.email} plan={datos.plan}
        onGratis={datos.pendienteActivacion ? partirGratis : undefined} ocupado={ocupado} error={error} />
    );
  }

  const ofertas = datos.ofertas ?? [];
  const puedeContratar = datos.aprobada && ofertas.length > 0;
  const oferta = puedeContratar ? porPagar : null;
  const elegir = (codigo) => { setPagando(codigo); setError(''); window.scrollTo(0, 0); };
  if (oferta) {
    return (
      <PagoPlanTienda
        oferta={oferta}
        contratoFirmado={datos.contratoActualFirmado}
        plazoDias={plazoDias}
        aviso={AVISOS[resultado]}
        error={error}
        acepta={acepta}
        onAcepta={setAcepta}
        ocupado={ocupado}
        onActivar={() => contratar(oferta)}
        onCambiar={() => { setEligiendo(true); elegir(null); }}
        onContrato={datos.contratoActualFirmado ? verContratoFirmado : verContrato}
        abriendoContrato={abriendoContrato}
      />
    );
  }
  if (puedeContratar && (eligiendo || datos.pendienteActivacion)) {
    return (
      <ElegirPlanTienda
        ofertas={ofertas}
        elegido={pedido.plan}
        aviso={AVISOS[resultado]}
        error={error}
        ocupado={ocupado}
        onSeguir={elegir}
        onGratis={datos.pendienteActivacion ? partirGratis : undefined}
        onVolver={datos.pendienteActivacion ? undefined : () => setEligiendo(false)}
      />
    );
  }

  return (
    <MiPlanGratis
      tienda={tienda}
      datos={datos}
      sellerId={sellerId}
      sinComision={sinComision}
      aviso={AVISOS[resultado]}
      error={error}
      onElegir={puedeContratar ? () => { setEligiendo(true); window.scrollTo(0, 0); } : undefined}
      onCambio={recargar}
      onVerDocumento={verDocumento}
      abriendoDocumento={abriendoDocumento}
    />
  );
}
