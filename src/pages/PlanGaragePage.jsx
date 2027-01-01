import React, { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Crown } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { AutosDelPlan } from '../components/garage/AutosEnPausa';
import { Volver } from '../components/garage/comun';
import { CobrosPlanGarage, PlanGarageActivo, UsosDelPlan } from '../components/planes/PlanGarageActivo';
import { CambiarPlanGarage, ConfirmarPlanGarage, ElegirPlanGarage } from '../components/planes/PlanGaragePasos';
import ResumenPlan from '../components/planes/ResumenPlan';
import { Aviso, Cargando, ErrorVista, VistaPerfil } from '../components/vista';
import { useAlVolver } from '../hooks/useAlVolver';
import { useAutomotora } from '../hooks/useAutomotora';
import { PERMISOS_CUENTA } from '../hooks/usePermisosCuenta';
import { CLAVE_PLAN_GARAGE } from '../hooks/usePlanGarage';
import useTieneGarage from '../hooks/useTieneGarage';
import { profilePath } from '../routes/paths';
import { useDocumentTitle, useNoIndex } from '../routes/useDocumentTitle';
import {
  cambiarPlanGarage, cambiarTarjetaPlanGarage, cancelarPlanGarage, contratarPlanGarage, obtenerPlanGarage, urlDocumentoPlanGarage, verCambioPlanGarage,
} from '../services/garagePlanApi';
import { fechaLarga } from '../utils/activacionTienda';
import { planCompletoDesde, planQueSigue, queTraePlanGarage } from '../utils/planGarage';
import { resumenGarage } from '../utils/resumenPlan';
import '../styles/zona-comunidad.css';
import '../styles/vista-agenda.css';
import '../styles/plan-garage.css';

/** Lo que informa el backend al volver de Flow (`?resultado=`). Los mismos textos de la app. */
const AVISOS = {
  tarjeta_actualizada: 'Guardamos tu tarjeta nueva. Si tenías un cobro pendiente, lo intentaremos en ella.',
  tarjeta_no_inscrita: 'La tarjeta no quedó inscrita y no se hizo ningún cobro. Puedes intentarlo nuevamente.',
  pago_rechazado: 'Tu banco rechazó el pago y no se hizo ningún cobro. Intenta con la misma tarjeta o con otra.',
  pendiente: 'Todavía estamos confirmando con Flow. No vuelvas a pagar: revisa esta página en unos minutos.',
  error: 'No pudimos terminar la inscripción de tu tarjeta. Inténtalo de nuevo; si ya habías pagado, no se cobrará otra vez.',
};
const RECOMENDADO = 'GARAGE_MEDIO';
const DE_AUTOMOTORA = 'AUTOMOTORA_MEDIO';

/**
 * El plan del Garage: elegirlo, confirmarlo y pagarlo, y después ver cuánto se ha usado, cambiarlo o cancelarlo. Los montos y
 * las fechas salen del backend. La tarjeta se inscribe en la página de Flow, que devuelve aquí. La automotora usa esta misma
 * página con sus planes: parte con días gratis y paga solo al mes.
 */
export default function PlanGaragePage() {
  const { esAutomotora } = useAutomotora();
  useDocumentTitle(esAutomotora ? 'Mi plan de automotora' : 'Mi plan del Garage');
  useNoIndex();
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const aplica = useTieneGarage();
  const pedido = params.get('plan');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [elegido, setElegido] = useState(pedido || (esAutomotora ? DE_AUTOMOTORA : RECOMENDADO));
  const [periodicidad, setPeriodicidad] = useState(params.get('periodo') === 'ANUAL' ? 'ANUAL' : 'MENSUAL');
  /** Con plan contratado, si abrió «Cambiar de plan» o llegó desde los planes con uno elegido. */
  const [cambiando, setCambiando] = useState(Boolean(pedido));
  const [confirmando, setConfirmando] = useState(false);
  const [cambio, setCambio] = useState(null);
  const [acepta, setAcepta] = useState(false);

  // El resto de la cuenta (autos en pausa, candados) lee el mismo plan.
  const recibir = useCallback((plan) => {
    setDatos(plan);
    cache.invalidateQueries({ queryKey: CLAVE_PLAN_GARAGE });
    cache.invalidateQueries({ queryKey: PERMISOS_CUENTA });
  }, [cache]);
  const cargar = useCallback(async () => {
    try { recibir(await obtenerPlanGarage()); setError(''); } catch (e) { setError(e?.message || 'No pudimos cargar tu plan.'); }
  }, [recibir]);
  useEffect(() => { if (aplica) cargar(); }, [aplica, cargar]);
  // La renovación impaga se paga en otra pestaña: al volver se lee cómo quedó.
  useAlVolver(Boolean(datos?.pagoUrl), cargar);

  if (!aplica) return <Navigate to={profilePath('resumen')} replace />;

  const intentar = async (accion) => {
    setOcupado(true);
    setError('');
    try { await accion(); } catch (e) { setError(e?.message || 'Inténtalo nuevamente.'); }
    setOcupado(false);
  };
  const volverAlPlan = async (resultado) => {
    setConfirmando(false);
    setCambiando(false);
    setCambio(null);
    setAcepta(false);
    setParams(resultado ? { resultado: String(resultado).toLowerCase() } : {}, { replace: true });
    await cargar();
  };
  const dejarConfirmacion = () => { setConfirmando(false); setCambio(null); setAcepta(false); setError(''); };

  const contratado = datos?.periodicidad != null;
  // Con el plan gratis no se ve la tarjeta del plan: aquí mira lo que compró suelto.
  const comprados = !contratado && datos ? datos.usos.filter((u) => u.comprado) : [];
  const eligiendo = datos != null && (!contratado || cambiando);
  const opcion = datos?.planes.find((p) => p.codigo === elegido);
  const aviso = AVISOS[params.get('resultado')];
  // Mientras su solicitud no esté aprobada, el servidor todavía no la trata como automotora.
  const sinAprobar = esAutomotora && datos != null && datos.perfil !== 'AUTOMOTORA';
  const plazo = esAutomotora && !contratado && datos?.automotora?.plazoHasta;

  const seguir = () => intentar(async () => {
    if (contratado) setCambio(await verCambioPlanGarage(elegido, periodicidad));
    setConfirmando(true);
  });
  const pagar = () => intentar(async () => {
    const monto = periodicidad === 'ANUAL' ? opcion.anual : opcion.mensual;
    const inicio = await contratarPlanGarage({ planCodigo: elegido, periodicidad, monto, aceptaCondiciones: acepta });
    if (inicio.url) { window.location.assign(inicio.url); return; }
    await volverAlPlan(inicio.resultado);
  });
  const aplicar = (planCodigo, periodo, cargoHoy) => intentar(async () => {
    await cambiarPlanGarage({ planCodigo, periodicidad: periodo, cargoHoy });
    await volverAlPlan();
  });
  const cambiarTarjeta = () => intentar(async () => {
    const { url } = await cambiarTarjetaPlanGarage();
    if (url) window.location.assign(url);
  });
  const cancelar = async (motivo) => { await cancelarPlanGarage(motivo); await cargar(); };
  const verDocumento = (cobroId) => intentar(async () => { window.open((await urlDocumentoPlanGarage(cobroId)).url, '_blank', 'noopener'); });

  const alerta = error && <Aviso tono="rojo">{error}</Aviso>;
  let contenido;
  if (!datos) contenido = error ? <ErrorVista titulo="No pudimos cargar tu plan" onReintentar={cargar}>{error}</ErrorVista> : <Cargando filas={2} />;
  else if (confirmando && opcion) {
    contenido = (
      <ConfirmarPlanGarage opcion={opcion} periodicidad={periodicidad} cambio={cambio} oferta={datos.automotora} enPrueba={Boolean(planCompletoDesde(datos))} acepta={acepta} onAcepta={setAcepta} ocupado={ocupado} onVolver={dejarConfirmacion}
        onPagar={() => (cambio ? aplicar(elegido, periodicidad, cambio.cargoHoy) : pagar())}>{alerta}</ConfirmarPlanGarage>
    );
  } else if (sinAprobar) {
    contenido = <Aviso>Podrás elegir tu plan cuando aprobemos tu automotora.</Aviso>;
  } else {
    contenido = (
      <>
        {alerta}
        {!eligiendo && (
          <PlanGarageActivo datos={datos} ocupado={ocupado} onTarjeta={cambiarTarjeta} onCancelar={cancelar} onMantener={() => aplicar(datos.planCodigo, datos.periodicidad, 0)}
            onCambiar={() => { setElegido(planQueSigue(datos.planCodigo, esAutomotora)?.codigo ?? null); setPeriodicidad(datos.periodicidad); setCambiando(true); }} />
        )}
        {!contratado && datos.enVenta && datos.planCodigo && <ResumenPlan resumen={resumenGarage(datos)} incluye={queTraePlanGarage(datos.planCodigo)} />}
        {eligiendo && !datos.enVenta && <Aviso>{esAutomotora ? 'Los planes de automotora aún no están disponibles. Por ahora publicas sin plan.' : 'Los planes del Garage aún no están disponibles. Por ahora lo usas sin plan.'}</Aviso>}
        {eligiendo && plazo && <Aviso>Tus autos siguen a la vista hasta el {fechaLarga(plazo)}. Elige un plan antes para que no se pausen.</Aviso>}
        {eligiendo && datos.enVenta && contratado && (
          <CambiarPlanGarage datos={datos} elegido={elegido} periodicidad={periodicidad} onElegir={setElegido} onPeriodo={setPeriodicidad} onSeguir={seguir} ocupado={ocupado}
            onVolver={() => { setCambiando(false); setError(''); }} />
        )}
        {eligiendo && datos.enVenta && !contratado && (
          <ElegirPlanGarage planes={datos.planes} elegido={elegido} actual={datos.planCodigo} periodicidad={periodicidad} oferta={datos.automotora}
            onElegir={setElegido} onPeriodo={setPeriodicidad} onSeguir={seguir} ocupado={ocupado} />
        )}
        {comprados.length > 0 && <section className="vp-caja" aria-label="Lo que compraste"><h3>Lo que compraste</h3><UsosDelPlan usos={comprados} /></section>}
        {!esAutomotora && <AutosDelPlan plan={datos} onCambio={recibir} />}
        <CobrosPlanGarage cobros={datos.cobros} onDocumento={verDocumento} />
      </>
    );
  }

  const titulo = confirmando ? 'Confirma tu plan' : eligiendo && contratado ? 'Cambiar de plan' : eligiendo ? (esAutomotora ? 'Elige tu plan' : 'Plan de tu Garage') : 'Mi plan';
  return (
    <main className="zc">
      <div className="zc-ancho zc-vista">
        <VistaPerfil vista="garage_plan" perfil={esAutomotora ? 'dealer' : 'buyer'} icono={Crown} titulo={titulo} bajada={confirmando ? 'Revisa cuánto pagas y acepta.' : eligiendo && contratado ? 'Elige otro plan y mira cuánto cambia.' : eligiendo ? (esAutomotora ? 'Elige cuántos autos quieres publicar.' : 'Elige cómo quieres cuidar tus autos.') : 'Tu plan, lo que llevas usado y tus cobros.'} className="ga vg pg"
          consejo={{ texto: eligiendo ? (esAutomotora ? 'Elige según cuántos autos publicas. Puedes cambiar o cancelar cuando quieras.' : 'Elige según cuántos autos tienes. Puedes cambiar o cancelar cuando quieras.') : 'Aquí ves cuánto llevas usado. Puedes cambiar o cancelar tu plan cuando quieras.' }}>
          <Volver a={profilePath(!esAutomotora ? 'garage' : contratado ? 'resumen' : 'planes')}>{!esAutomotora ? 'Mi Garage' : contratado ? 'Mi panel' : 'Planes y precios'}</Volver>
          {aviso && <div role="status"><Aviso tono={params.get('resultado') === 'tarjeta_actualizada' ? 'azul' : 'ambar'}>{aviso}</Aviso></div>}
          {contenido}
        </VistaPerfil>
      </div>
    </main>
  );
}
