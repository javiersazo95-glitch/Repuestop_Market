import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, CreditCard, Loader2 } from 'lucide-react';
import {
  bajaPlanTallerApi, cambiarTarjetaTallerApi, activarPlanTallerApi, getDiagnosticStatus, getDocumentoCobroTallerApi, getPlanTallerApi,
  getReferralsSummary, prizeProgress, referralsInCycle, referralsProgress,
} from '../../services/workshopApi';
import { ROUTES } from '../../routes/paths';
import { diasHasta, fechaLarga, montoCLP } from '../../utils/activacionTienda';
import ConfirmDialog from '../ConfirmDialog';
import { useAlVolver } from '../../hooks/useAlVolver';
import '../../styles/faults.css';
import '../talleres/taller-profile.css';

/** Lo que Flow o el backend informan al volver (`?resultado=`). */
const AVISOS = {
  activada: 'Tu plan quedó activo. Tu taller ya aparece en el buscador.',
  tarjeta_actualizada: 'Guardamos tu tarjeta nueva. Si tenías un cobro pendiente, lo intentaremos en ella.',
  tarjeta_no_inscrita: 'La tarjeta no quedó inscrita y no se hizo ningún cobro. Puedes intentarlo nuevamente.',
  pago_rechazado: 'Tu banco rechazó el pago y no se hizo ningún cobro. Intenta con la misma tarjeta o con otra.',
  pendiente: 'Todavía estamos confirmando tu plan. No vuelvas a pagar: revisa esta página en unos minutos.',
  error: 'No pudimos terminar la activación. Pulsa el botón para continuar; si ya habías pagado, no se cobrará de nuevo.',
};

const ESTADOS_COBRO = { PAGADO: 'Pagado', PENDIENTE: 'En proceso', RECHAZADO: 'Sin pagar', ANULADO: 'Anulado' };
const MOTIVO_MINIMO = 10;

function Estado({ clase, texto }) {
  return <span className={`ft-badge ${clase || ''}`}>{texto}</span>;
}

/** Los dos caminos para sumar días sin mensualidad: se ven aquí porque corren la fecha del primer cobro. */
function Premios({ referidos, servicio }) {
  const porGratis = Number(servicio?.necesidadesPorGratis || 0);
  const hechas = porGratis - Number(servicio?.necesidadesParaProximoGratis || 0);
  const dias = Number(servicio?.vigenciaDias || 30);
  if (!porGratis && !referidos) return null;
  return (
    <section className="ft-card">
      <h3>Suma días sin mensualidad</h3>
      <p className="ft-sub">Cada premio corre tu primer cobro {dias} días.</p>
      {porGratis > 0 && (
        <>
          <div className="ft-progress" role="progressbar" aria-label="Encargos de repuestos" aria-valuemin={0} aria-valuemax={porGratis} aria-valuenow={hechas}>
            <div style={{ width: `${Math.round(prizeProgress(servicio) * 100)}%` }} />
          </div>
          <p className="ft-sub">Encargos de repuestos pagados: {hechas}/{porGratis}. Te faltan {servicio.necesidadesParaProximoGratis}.</p>
        </>
      )}
      {referidos && (
        <>
          <div className="ft-progress" role="progressbar" aria-label="Compradores invitados" aria-valuemin={0} aria-valuemax={referidos.porPremio} aria-valuenow={referralsInCycle(referidos)}>
            <div style={{ width: `${Math.round(referralsProgress(referidos) * 100)}%` }} />
          </div>
          <p className="ft-sub">Compradores invitados: {referralsInCycle(referidos)}/{referidos.porPremio}. <Link to={ROUTES.profile + '/invitar_compradores'}>Ver mi código QR</Link></p>
        </>
      )}
    </section>
  );
}

/**
 * Plan del taller (I16): activarlo con la tarjeta, ver cómo va, cambiar la tarjeta, pagar una mensualidad impaga y
 * darse de baja. Reemplaza al pago del Diagnóstico con Monedas cuando el plan está encendido (`taller.plan.activo`).
 * Los montos y la fecha del primer cobro salen del backend: aquí no hay cifras fijas.
 */
export default function ProfilePlanTallerPanel({ datos: inicial, onOpenAds }) {
  const [params, setParams] = useSearchParams();
  const resultado = params.get('resultado');
  const [datos, setDatos] = useState(inicial || null);
  const [servicio, setServicio] = useState(null);
  const [referidos, setReferidos] = useState(null);
  const [error, setError] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [baja, setBaja] = useState(false);
  const [motivo, setMotivo] = useState('');

  const cargar = useCallback(async () => {
    try { setDatos(await getPlanTallerApi()); } catch (err) { setError(err?.message || 'No pudimos cargar tu plan.'); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);
  useAlVolver(Boolean(datos?.pagoPendienteUrl), cargar);
  useEffect(() => {
    let activo = true;
    getDiagnosticStatus().then((d) => { if (activo) setServicio(d); }).catch(() => {});
    getReferralsSummary().then((d) => { if (activo) setReferidos(d); }).catch(() => {});
    return () => { activo = false; };
  }, []);

  const intentar = async (accion) => {
    setOcupado(true);
    setError('');
    try { await accion(); } catch (err) { setError(err?.message || 'No pudimos completar la operación. Intenta nuevamente.'); }
    setOcupado(false);
  };

  const activar = () => intentar(async () => {
    const inicio = await activarPlanTallerApi({
      aceptaCondiciones: acepta,
      inscripcionMonto: datos.plan.inscripcionMonto,
      mensualidadMonto: datos.plan.mensualidadMonto,
    });
    if (inicio.url) { window.location.assign(inicio.url); return; }
    setParams({ resultado: String(inicio.resultado).toLowerCase() }, { replace: true });
    await cargar();
  });

  const cambiarTarjeta = () => intentar(async () => {
    const inicio = await cambiarTarjetaTallerApi();
    if (inicio.url) window.location.assign(inicio.url);
  });

  /** El enlace es de un solo uso, así que se pide al hacer clic. */
  const verDocumento = (cobroId) => intentar(async () => {
    const { url } = await getDocumentoCobroTallerApi(cobroId);
    window.open(url, '_blank', 'noopener');
  });

  const darDeBaja = () => intentar(async () => {
    await bajaPlanTallerApi(motivo.trim());
    setBaja(false);
    setMotivo('');
    setParams({}, { replace: true });
    await cargar();
  });

  if (error && !datos) return <div className="ft-empty" role="alert"><AlertCircle size={20} /><strong>No pudimos cargar tu plan</strong>{error}</div>;
  if (!datos) return <div className="ft-empty"><Loader2 size={20} className="spin-icon" /> Cargando…</div>;

  const sus = datos.estadoSuscripcion;
  const activo = ['PRUEBA', 'ACTIVA', 'IMPAGA', 'PAUSADA'].includes(sus);
  const aviso = resultado ? AVISOS[resultado] : '';
  const dias = diasHasta(datos.primerCobro);
  const cobros = (datos.cobros || []).filter((c) => !(c.concepto === 'INSCRIPCION' && c.estado === 'RECHAZADO'));

  return (
    <div className="ft-page" style={{ background: 'transparent', minHeight: 0, paddingBottom: 0 }}>
      <div className="ft-shell" style={{ padding: 0 }}>
        <div className="ft-head"><div><h2>Plan de tu taller</h2><p>Con el plan tu taller aparece en el buscador, muestra su dirección y mapa, y recibe citas en línea.</p></div></div>

        {aviso && <p className={resultado === 'activada' || resultado === 'tarjeta_actualizada' ? 'ft-note' : 'ft-error'} role="status">{aviso}</p>}

        {!activo && (
          <section className="ft-card">
            <div className="ft-card-top"><h3>Activa el plan de tu taller</h3><Estado clase="is-closed" texto="Por activar" /></div>
            <dl className="taller-plan__filas">
              <div><dt>Inscripción</dt><dd>{montoCLP(datos.plan.inscripcionMonto)}</dd></div>
              <div><dt>Mensualidad (IVA incluido)</dt><dd>{montoCLP(datos.plan.mensualidadMonto)}</dd></div>
              <div>
                <dt>{datos.dentroCupo ? 'Mes sin mensualidad' : 'Primer cobro'}</dt>
                <dd>{datos.dentroCupo ? `Hasta el ${fechaLarga(datos.primerCobro)}` : fechaLarga(datos.primerCobro)}</dd>
              </div>
            </dl>
            <p className="ft-sub"><CreditCard size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />
              {Number(datos.plan.inscripcionMonto) === 0
                ? `Hoy no pagas nada. Inscribes tu tarjeta en Flow y el primer cobro es el ${fechaLarga(datos.primerCobro)}.`
                : `Hoy pagas ${montoCLP(datos.plan.inscripcionMonto)} de inscripción. El primer cobro mensual es el ${fechaLarga(datos.primerCobro)}.`}
            </p>
            {!datos.aprobado ? (
              <p className="ft-note">Tu taller debe estar acreditado para activar el plan.{onOpenAds && <> <button type="button" className="ft-btn ft-btn-outline" onClick={onOpenAds}>Ir a Mi taller</button></>}</p>
            ) : (
              <>
                <label className="taller-plan__acepto">
                  <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
                  <span>Acepto las <Link to={ROUTES.terms} target="_blank" rel="noopener">condiciones del plan</Link>: {montoCLP(datos.plan.mensualidadMonto)} al mes con cobro automático. Puedo darme de baja cuando quiera.</span>
                </label>
                {error && <p className="ft-error" role="alert"><AlertCircle size={15} /> {error}</p>}
                <div className="ft-actions"><button type="button" className="ft-btn ft-btn-primary" onClick={activar} disabled={!acepta || ocupado}>{ocupado ? 'Procesando…' : 'Inscribir tarjeta y activar'}</button></div>
              </>
            )}
          </section>
        )}

        {activo && sus !== 'IMPAGA' && (
          <section className="ft-card">
            <div className="ft-card-top">
              <h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><CheckCircle2 size={20} color="#0e7038" /> {sus === 'PAUSADA' ? 'Plan en pausa' : 'Plan activo'}</h3>
              <Estado clase={sus === 'PAUSADA' ? 'is-closed' : ''} texto={sus === 'PRUEBA' ? 'Sin mensualidad por ahora' : sus === 'PAUSADA' ? 'En pausa' : 'Al día'} />
            </div>
            <p className="ft-sub">
              {sus === 'PAUSADA' && 'Tu cuenta está desactivada, así que no se cobra ni apareces en el buscador. Al reactivarla, el plan sigue solo.'}
              {sus === 'PRUEBA' && `Tu primer cobro de ${montoCLP(datos.plan.mensualidadMonto)} es el ${fechaLarga(datos.primerCobro)}. ${dias === 1 ? 'Te queda 1 día.' : `Te quedan ${dias} días.`}`}
              {sus === 'ACTIVA' && `Se te cobran ${montoCLP(datos.plan.mensualidadMonto)} al mes con la tarjeta que inscribiste.`}
            </p>
            {datos.tarjetaUltimos4 && (
              <div className="taller-plan__tarjeta">
                <span><CreditCard size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />{datos.tarjetaTipo || 'Tarjeta'} terminada en {datos.tarjetaUltimos4}</span>
                <button type="button" className="ft-btn ft-btn-outline" onClick={cambiarTarjeta} disabled={ocupado}>Cambiar tarjeta</button>
              </div>
            )}
          </section>
        )}

        {sus === 'IMPAGA' && (
          <section className="ft-card" style={{ borderColor: '#f3b6b6' }}>
            <div className="ft-card-top"><h3>No pudimos cobrar tu mensualidad</h3><span className="ft-badge is-closed" style={{ background: '#fdecec', color: '#a32d2d' }}>Impaga</span></div>
            <p className="ft-sub">
              {datos.plazoHasta
                ? `Tu taller sigue visible hasta el ${fechaLarga(datos.plazoHasta)}. Paga ahora o cambia tu tarjeta para no salir del buscador.`
                : 'Tu taller dejó de aparecer en el buscador. Paga tu mensualidad o cambia tu tarjeta para volver.'}
            </p>
            <div className="ft-actions">
              {datos.pagoPendienteUrl && <a className="ft-btn ft-btn-primary" href={datos.pagoPendienteUrl} target="_blank" rel="noopener noreferrer">Pagar {montoCLP(datos.plan.mensualidadMonto)}</a>}
              <button type="button" className="ft-btn ft-btn-outline" onClick={cambiarTarjeta} disabled={ocupado}>Cambiar tarjeta</button>
            </div>
            {datos.pagoPendienteUrl && <p className="ft-sub">Flow se abre en otra pestaña. Al volver, esta página se actualiza sola.</p>}
          </section>
        )}

        {activo && sus !== 'IMPAGA' && sus !== 'PAUSADA' && <Premios referidos={referidos} servicio={servicio} />}

        {error && activo && <p className="ft-error" role="alert"><AlertCircle size={15} /> {error}</p>}

        {activo && (
          <section className="ft-card">
            <details>
              <summary style={{ fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>Cobros</summary>
              {cobros.length === 0 ? <p className="ft-sub" style={{ marginTop: 8 }}>Aquí aparecerán tus mensualidades, con su estado.</p> : (
                <ul className="taller-plan__cobros">
                  {cobros.map((c) => (
                    <li key={c.id}>
                      <span>{c.concepto === 'INSCRIPCION' ? 'Inscripción' : 'Mensualidad'}{c.periodoDesde ? ` · ${fechaLarga(c.periodoDesde)}` : ''}</span>
                      <span>
                        {montoCLP(c.monto)} · {ESTADOS_COBRO[c.estado] || c.estado}
                        {c.documentoFolio && (
                          <> · {c.documentoTipo === 'BOLETA' ? 'Boleta' : 'Factura'} N.º {c.documentoFolio}{' '}
                            <button type="button" className="ft-btn ft-btn-outline" onClick={() => verDocumento(c.id)} disabled={ocupado}>Ver</button></>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </details>
            <details>
              <summary style={{ fontSize: 14, fontWeight: 700, cursor: 'pointer', color: '#a32d2d' }}>Darme de baja</summary>
              <p className="ft-sub" style={{ marginTop: 8 }}>Se cancelan los cobros y tu taller deja de aparecer en el buscador. Lo ya cobrado no se devuelve.</p>
              <div className="ft-actions"><button type="button" className="ft-btn ft-btn-outline" onClick={() => setBaja(true)}>Quiero darme de baja</button></div>
            </details>
          </section>
        )}
      </div>

      <ConfirmDialog
        isOpen={baja}
        tone="danger"
        title="Darme de baja del plan"
        message="Tu taller dejará de aparecer en el buscador y se cancelan los cobros siguientes. Lo ya cobrado no se devuelve. Cuéntanos por qué te vas (mínimo 10 caracteres)."
        confirmLabel="Sí, darme de baja"
        isBusy={ocupado}
        confirmDisabled={motivo.trim().length < MOTIVO_MINIMO}
        error={baja ? error : ''}
        onConfirm={darDeBaja}
        onCancel={() => setBaja(false)}
      >
        <textarea
          rows={3}
          maxLength={500}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          aria-label="Motivo de la baja"
          placeholder="Por qué te vas"
          style={{ width: '100%', boxSizing: 'border-box', padding: 10, border: '1px solid #cbd5e1', borderRadius: 10, font: 'inherit' }}
        />
      </ConfirmDialog>
    </div>
  );
}
