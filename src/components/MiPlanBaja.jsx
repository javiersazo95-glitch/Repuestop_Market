import React, { useEffect, useState } from 'react';
import { AlertCircle, CalendarClock, EyeOff, Gift, Loader2, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../routes/paths';
import { getAccountClosureSummaryApi, pedirGarantiaTiendaApi, reactivateAccountApi, requestAccountClosureApi } from '../services/api';
import { fechaLarga } from '../utils/activacionTienda';
import { useLista } from '../remoteConfig/hooks';
import { Aviso, HojaVista } from './vista';

const MINIMO_MOTIVO = 10;
const OTRO = 'otro';

/** Cabecera de cada paso de la ventana. */
const PASOS = {
  motivo: { titulo: '¿Por qué quieres darte de baja?', bajada: 'Tu respuesta nos ayuda a mejorar.' },
  oferta: { titulo: 'Antes de irte', bajada: 'Tenemos algo para ti.' },
  confirmar: { titulo: 'Confirma tu baja', bajada: 'Esto es lo que va a pasar.' },
};

/** Respaldo si el mantenedor aún no entrega la lista `MOTIVO_BAJA_PLAN`. */
const MOTIVOS = [
  'No he tenido ventas.',
  'La mensualidad no me conviene.',
  'Me cuesta usar la plataforma.',
  'Voy a cerrar o pausar mi negocio.',
  'Voy a vender por otro medio.',
].map((etiqueta, orden) => ({ valor: String(orden), etiqueta }));

/**
 * Baja del plan. Es el mismo cierre de cuenta del perfil, contado para una tienda con plan: motivo,
 * oferta de meses gratis (solo si le corresponde) y confirmacion. Con algo pendiente la baja queda en
 * curso; sin nada, quedan programados los 30 dias antes del borrado.
 */
export default function MiPlanBaja({ datos, sellerId, onCambio }) {
  const navigate = useNavigate();
  const [paso, setPaso] = useState('inicio');
  const [elegido, setElegido] = useState('');
  const [escrito, setEscrito] = useState('');
  const motivos = useLista('MOTIVO_BAJA_PLAN', MOTIVOS);
  // Se guarda el texto: la opcion elegida, o lo escrito cuando es «Otro».
  const motivo = elegido === OTRO ? escrito.trim() : motivos.find((m) => m.valor === elegido)?.etiqueta || '';
  const motivoListo = elegido === OTRO ? motivo.length >= MINIMO_MOTIVO : Boolean(motivo);
  const [resumen, setResumen] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!datos.bajaEnCurso) return;
    getAccountClosureSummaryApi('PROVEEDOR').then(setResumen).catch(() => undefined);
  }, [datos.bajaEnCurso]);

  const intentar = async (accion) => {
    setOcupado(true);
    setError('');
    try {
      await accion();
    } catch (err) {
      setError(err?.message || 'No pudimos completar la operación. Intenta nuevamente.');
    }
    setOcupado(false);
  };

  const revisar = () => intentar(async () => {
    setResumen(await getAccountClosureSummaryApi('PROVEEDOR'));
    setPaso(datos.primerCobroConGarantia ? 'oferta' : 'confirmar');
  });

  const aceptarOferta = () => intentar(async () => {
    await pedirGarantiaTiendaApi(sellerId, motivo);
    setPaso('inicio');
    await onCambio('garantia');
  });

  const confirmar = () => intentar(async () => {
    const respuesta = await requestAccountClosureApi({ perfil: 'PROVEEDOR', action: 'SCHEDULE_DELETION', reason: motivo });
    if (respuesta?.status === 'DELETION_SCHEDULED') {
      // La pagina publica de confirmacion muestra el aviso y alli se cierra la sesion.
      navigate(ROUTES.planCancelled, { replace: true, state: { cerrarSesion: true } });
      return;
    }
    setResumen(respuesta);
    setPaso('inicio');
    await onCambio();
  });

  const arrepentirse = () => intentar(async () => {
    await reactivateAccountApi('PROVEEDOR');
    await onCambio();
  });

  const alerta = error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>;

  if (datos.bajaEnCurso) {
    return (
      <section className="vp-caja vd-baja">
        <div>
          <h3>Tu baja está en curso</h3>
          <p>Tu tienda ya no se muestra. Los 30 días para eliminar la cuenta empiezan cuando termines lo pendiente; mientras tengas pedidos por entregar, la mensualidad se cobra.</p>
        </div>
        <Pendientes resumen={resumen} />
        {alerta}
        <button type="button" className="vp-boton" onClick={arrepentirse} disabled={ocupado}>Cancelar mi baja y seguir vendiendo</button>
      </section>
    );
  }

  const cerrar = () => {
    if (ocupado) return;
    setPaso('inicio');
    setElegido('');
    setEscrito('');
    setError('');
  };
  const girando = ocupado && <Loader2 size={16} className="spin-icon" aria-hidden="true" />;

  return (
    <>
      <button type="button" className="vp-enlace is-peligro" onClick={() => { setError(''); setPaso('motivo'); }}>
        Dar de baja mi servicio
      </button>
      {paso !== 'inicio' && (
        <HojaVista
          titulo={PASOS[paso].titulo}
          bajada={PASOS[paso].bajada}
          fijo={ocupado}
          onCerrar={cerrar}
          pie={(
            <>
              {paso === 'oferta'
                ? <button type="button" className="vp-boton is-suave" onClick={() => setPaso('confirmar')} disabled={ocupado}>No, seguir con la baja</button>
                : <button type="button" className="vp-boton is-suave" onClick={cerrar} disabled={ocupado}>Volver sin cambios</button>}
              {paso === 'motivo' && <button type="button" className="vp-boton" onClick={revisar} disabled={ocupado || !motivoListo}>{girando}Continuar</button>}
              {paso === 'oferta' && <button type="button" className="vp-boton is-verde" onClick={aceptarOferta} disabled={ocupado}>{girando}Quedarme con {datos.plan.garantiaMeses} meses gratis</button>}
              {paso === 'confirmar' && <button type="button" className="vp-boton is-peligro" onClick={confirmar} disabled={ocupado}>{girando}Dar de baja mi servicio</button>}
            </>
          )}
        >
          {paso === 'motivo' && (
            <>
              <label className="vp-campo">
                <span>Motivo</span>
                <select value={elegido} onChange={(e) => setElegido(e.target.value)} aria-label="Motivo de la baja">
                  <option value="">Elige un motivo</option>
                  {motivos.map((m) => <option key={m.valor} value={m.valor}>{m.etiqueta}</option>)}
                  <option value={OTRO}>Otro (escribirlo)</option>
                </select>
              </label>
              {elegido === OTRO && (
                <label className="vp-campo">
                  <span>Cuéntanos qué pasó</span>
                  <textarea rows={3} maxLength={500} value={escrito} onChange={(e) => setEscrito(e.target.value)}
                    aria-label="Escribe el motivo" placeholder={`Mínimo ${MINIMO_MOTIVO} letras`} />
                </label>
              )}
            </>
          )}
          {paso === 'oferta' && (
            <div className="vd-oferta">
              <Gift size={30} aria-hidden="true" />
              <strong>{datos.plan.garantiaMeses} meses más sin mensualidad</strong>
              <p>Tu primer cobro pasaría al {fechaLarga(datos.primerCobroConGarantia)}. Se puede aceptar una sola vez.</p>
            </div>
          )}
          {paso === 'confirmar' && (
            <>
              <ul className="vd-efectos">
                <li><EyeOff size={20} aria-hidden="true" /> <span>Tu catálogo deja de mostrarse de inmediato.</span></li>
                <li><Wallet size={20} aria-hidden="true" /> <span>{resumen?.items?.length
                  ? 'Tienes cosas pendientes: la cuenta sigue abierta hasta que las termines y la mensualidad se cobra mientras tengas pedidos por entregar.'
                  : datos.estadoSuscripcion === 'PRUEBA'
                    ? 'No se te cobra nada. Si vuelves, conservas los días sin mensualidad que te queden.'
                    : 'No se te cobra más y no se devuelven los días no usados del mes pagado.'}</span></li>
                <li><CalendarClock size={20} aria-hidden="true" /> <span>Tienes 30 días para volver pagando solo la mensualidad. Después se elimina la cuenta y volver cuesta la implementación otra vez.</span></li>
              </ul>
              <Pendientes resumen={resumen} />
            </>
          )}
          {alerta}
        </HojaVista>
      )}
    </>
  );
}

function Pendientes({ resumen }) {
  if (!resumen?.items?.length) return null;
  return (
    <ul className="vd-pendientes">
      {resumen.items.map((item) => <li key={item.id}>{item.detail}</li>)}
    </ul>
  );
}
