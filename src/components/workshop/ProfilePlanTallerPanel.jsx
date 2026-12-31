import React, { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, Loader2, Lock, Wallet } from 'lucide-react';
import {
  activarPlanTallerApi, bajaPlanTallerApi, getPlanTallerApi, getWorkshopServices,
} from '../../services/workshopApi';
import { profilePath, ROUTES } from '../../routes/paths';
import { conPlanActivo, fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { useAlVolver } from '../../hooks/useAlVolver';
import { PERMISOS_CUENTA } from '../../hooks/usePermisosCuenta';
import { consejoPlanTaller } from '../../utils/consejosPerfil';
import { Aviso, Cargando, ErrorVista, Estado, VistaPerfil } from '../vista';
import PlanTallerActivo from './PlanTallerActivo';
import { PlanTallerCabecera } from './PlanTallerOpciones';
import '../../styles/vista-agenda.css';

/** Lo que Flow o el backend informan al volver (`?resultado=`). */
const AVISOS = {
  tarjeta_actualizada: 'Guardamos tu tarjeta nueva. Si tenías un cobro pendiente, lo intentaremos en ella.',
  tarjeta_no_inscrita: 'La tarjeta no quedó inscrita y no se hizo ningún cobro. Puedes intentarlo nuevamente.',
  baja: 'Cancelaste tu plan y tu taller quedó en el Gratis. No se borra nada.',
  pago_rechazado: 'Tu banco rechazó el pago y no se hizo ningún cobro. Intenta con la misma tarjeta o con otra.',
  pendiente: 'Todavía estamos confirmando tu plan. No vuelvas a pagar: revisa esta página en unos minutos.',
  error: 'No pudimos terminar la activación. Pulsa el botón para continuar; si ya habías pagado, no se cobrará de nuevo.',
};

/**
 * Plan del taller (I16): activarlo con la tarjeta, ver cómo va, cambiar la tarjeta, pagar una mensualidad impaga y
 * cancelar. El plan se elige en `/perfil/planes` y llega en `?plan=`.
 * Los montos y la fecha del primer cobro salen del backend: aquí no hay cifras fijas.
 */
export default function ProfilePlanTallerPanel({ datos: inicial, onOpenAds }) {
  const [params, setParams] = useSearchParams();
  const resultado = params.get('resultado');
  const [datos, setDatos] = useState(inicial || null);
  const [sinServicios, setSinServicios] = useState(false);
  const [error, setError] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const cache = useQueryClient();
  const cargar = useCallback(async () => {
    try { setDatos(await getPlanTallerApi()); } catch (err) { setError(err?.message || 'No pudimos cargar tu plan.'); }
    // Los candados y «Planes y precios» leen el mismo plan.
    cache.invalidateQueries({ queryKey: PERMISOS_CUENTA });
    cache.invalidateQueries({ queryKey: ['plan-taller'] });
  }, [cache]);

  useEffect(() => { cargar(); }, [cargar]);
  useAlVolver(Boolean(datos?.pagoPendienteUrl), cargar);
  useEffect(() => {
    let activo = true;
    getWorkshopServices().then((d) => { if (activo) setSinServicios(Array.isArray(d) && d.length === 0); }).catch(() => {});
    return () => { activo = false; };
  }, []);

  const intentar = async (accion) => {
    setOcupado(true);
    setError('');
    try { await accion(); } catch (err) { setError(err?.message || 'No pudimos completar la operación. Intenta nuevamente.'); }
    setOcupado(false);
  };

  const planes = datos?.planes || [];
  // El elegido en «Planes» llega en la dirección; al volver de Flow ya está guardado.
  const elegido = params.get('plan');
  const opcion = planes.find((p) => p.codigo === (elegido || datos?.planCodigo)) || planes[0] || null;

  const activar = () => intentar(async () => {
    const inicio = await activarPlanTallerApi({
      aceptaCondiciones: acepta,
      inscripcionMonto: datos.plan.inscripcionMonto,
      mensualidadMonto: opcion ? opcion.mensualidad : datos.plan.mensualidadMonto,
      aceptaCobroHoy: (opcion ? opcion.cobroHoy > 0 : Boolean(datos.cobraHoy)) && acepta,
      planCodigo: opcion?.codigo,
    });
    if (inicio.url) { window.location.assign(inicio.url); return; }
    setParams({ resultado: String(inicio.resultado).toLowerCase() }, { replace: true });
    await cargar();
  });

  const cancelar = async (motivo) => {
    await bajaPlanTallerApi(motivo);
    // Si termina hoy la pantalla pasa a la de activación, y el aviso lo confirma; si no, «Tu plan» dice hasta cuándo sigue.
    setParams({ resultado: 'baja' }, { replace: true });
    await cargar();
  };

  if (!datos) {
    return (
      <VistaPerfil vista="diagnostico" icono={CreditCard}>
        {error ? <ErrorVista titulo="No pudimos cargar tu plan" onReintentar={() => { setError(''); cargar(); }}>{error}</ErrorVista> : <Cargando filas={2} />}
      </VistaPerfil>
    );
  }

  const activo = conPlanActivo(datos);
  const aviso = resultado && !(resultado === 'baja' && activo) ? AVISOS[resultado] : '';
  const marco = (contenido) => (
    <VistaPerfil vista="diagnostico" className="vg" icono={CreditCard} consejo={consejoPlanTaller(datos, sinServicios)}>
      {aviso && <div role="status"><Aviso tono={['pago_rechazado', 'error', 'tarjeta_no_inscrita'].includes(resultado) ? 'ambar' : 'azul'}>{aviso}</Aviso></div>}
      {contenido}
    </VistaPerfil>
  );
  const { plan } = datos;
  const actualDelPlan = planes.find((p) => p.codigo === (datos.planPendiente || datos.planCodigo));
  const montoMensual = !activo && opcion ? opcion.mensualidad : actualDelPlan ? actualDelPlan.mensualidad : plan.mensualidadMonto;
  const mensualidad = montoCLP(montoMensual);

  if (!activo) {
    // Quien ya tuvo el plan paga la mensualidad al activar: no vuelve a tener periodo gratis.
    // Con planes, `descuento` es el primer mes rebajado: hoy se paga menos que la mensualidad.
    const cargo = Number(opcion?.cobroHoy || 0);
    const descuento = cargo > 0 && cargo < Number(montoMensual);
    const vuelve = opcion ? cargo >= Number(montoMensual) : Boolean(datos.cobraHoy);
    const hoy = Number(plan.inscripcionMonto) + (opcion ? cargo : vuelve ? Number(plan.mensualidadMonto) : 0);
    // Sin inscripcion que sumar, hoy y los meses siguientes paga lo mismo: un solo paso.
    const unPaso = vuelve && Number(plan.inscripcionMonto) === 0;
    return marco(
      <>
        <PlanTallerCabecera titulo={opcion ? `Plan ${opcion.nombre}` : 'Activa el plan de tu taller'} plan={opcion} precio={mensualidad}
          estado="Con el Gratis tu taller ya aparece en el buscador. Con un plan recibes citas en línea y muestras tu teléfono."
          insignia={<Estado tono="ambar">Sin activar</Estado>}>
          <div className="vp-ficha-acciones"><Link className="vp-boton is-suave" to={profilePath('planes')}><ArrowLeft size={18} aria-hidden="true" /> Elegir otro plan</Link></div>
        </PlanTallerCabecera>

        <div className="vg-dos">
          <section className="vp-caja" aria-label="Cuánto pagas">
            <h3><Wallet size={20} aria-hidden="true" /> Cuánto pagas</h3>
            <ol className="vg-pagos">
              <li aria-current="step">
                <div><h4>{unPaso ? 'Hoy y cada mes' : 'Hoy'}</h4> <strong>{montoCLP(hoy)}</strong></div>
                <p>{hoy === 0 ? 'Solo inscribes tu tarjeta.' : descuento ? 'Primer mes con el descuento de lanzamiento.' : !vuelve ? 'Inscripción, pago único.'
                  : !unPaso ? 'Inscripción y primera mensualidad.' : 'Este plan se paga desde hoy.'}</p>
              </li>
              {!vuelve && !descuento && (
                <li>
                  <div><h4>{datos.dentroCupo ? `${plan.mesesGratis === 1 ? '1 mes' : `${plan.mesesGratis} meses`} sin mensualidad` : '30 días sin mensualidad'}</h4></div>
                  <p>Hasta el {fechaLarga(datos.primerCobro)}.</p>
                </li>
              )}
              {!unPaso && (
                <li>
                  <div><h4>{vuelve || descuento ? 'Desde el próximo mes' : `Desde el ${fechaLarga(datos.primerCobro)}`}</h4> <strong>{mensualidad}</strong></div>
                  <p>Cada mes. Puedes cancelar cuando quieras en «Mi plan».</p>
                </li>
              )}
            </ol>
            <p className="vg-nota-pie">Montos con IVA incluido.</p>
          </section>

          <section className="vp-caja" aria-label="Activar">
            <h3><CreditCard size={20} aria-hidden="true" /> Activar mi plan</h3>
            {!datos.aprobado ? (
              <>
                <p>Tu taller debe estar acreditado para activar el plan.</p>
                {onOpenAds && <button type="button" className="vp-boton is-suave" onClick={onOpenAds}>Ir a Mi taller</button>}
              </>
            ) : (
              <>
                <label className="vg-acepto">
                  <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} disabled={ocupado} />
                  <span>{`Acepto las condiciones del plan: ${mensualidad} ${vuelve ? 'hoy y cada mes' : 'al mes'} con cobro automático. Puedo cancelar cuando quiera.`}</span>
                </label>
                <Link className="vp-enlace" to={ROUTES.terms} target="_blank" rel="noopener">Leer las condiciones del plan</Link>
                {error && <Aviso tono="rojo">{error}</Aviso>}
                <button type="button" className="vp-boton" onClick={activar} disabled={!acepta || ocupado}>
                  {ocupado ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}
                  {vuelve || descuento ? 'Inscribir tarjeta y pagar' : 'Inscribir tarjeta y activar'}
                </button>
                <p className="vg-linea vg-nota-pie"><Lock size={16} aria-hidden="true" /> Inscribes tu tarjeta en la página segura de Flow. RepuesTop no ve ni guarda sus datos.</p>
              </>
            )}
          </section>
        </div>
      </>,
    );
  }

  return marco(
    <PlanTallerActivo datos={datos} resultado={resultado} pedido={elegido} sinServicios={sinServicios} onOpenAds={onOpenAds}
      onCambiado={cargar} onCancelar={cancelar} />,
  );
}
