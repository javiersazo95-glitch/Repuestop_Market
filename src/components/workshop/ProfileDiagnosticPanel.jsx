import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, CalendarClock, Clock, Gift, Loader2, QrCode, Wallet } from 'lucide-react';
import {
  activateDiagnostic, coinsToPesos, daysLeft, getDiagnosticStatus, getReferralsSummary, prizeProgress, referralsInCycle, referralsProgress,
} from '../../services/workshopApi';
import { fetchTokensBalance } from '../../services/walletStorage';
import { ROUTES, profilePath } from '../../routes/paths';
import { consejoServicioTaller } from '../../utils/consejosPerfil';
import { Aviso, Cargando, Contadores, ErrorVista, HojaVista, Palabra, VistaPerfil } from '../vista';
import Avance from './Avance';
import '../../styles/vista-agenda.css';

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Servicio de agendamiento (en el backend, «Diagnóstico»): cuánto cuesta, cómo activarlo paso a paso y cómo conseguirlo
 * gratis con encargos de repuestos. Mismo contenido que `mobile/components/workshop/BookingServiceGuide.tsx`.
 */
export default function ProfileDiagnosticPanel({ onOpenAds }) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try { setStatus(await getDiagnosticStatus()); } catch (err) { setError(err?.message || 'No pudimos cargar tu servicio de agendamiento.'); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Avance de la otra vía gratis (compradores que se registran con el código del taller); si falla, el bloque no se muestra.
  const [referrals, setReferrals] = useState(null);
  useEffect(() => {
    let active = true;
    getReferralsSummary().then((data) => { if (active) setReferrals(data); }).catch(() => {});
    return () => { active = false; };
  }, []);

  // window.confirm no abre nada en un navegador embebido y dejaba el boton mudo: se confirma en una ventana.
  // El saldo se vuelve a leer: pudo recargar en el monedero sin salir de esta pantalla.
  const requestActivate = async () => {
    if (!status) return;
    setBusy(true);
    setError('');
    try {
      const fresh = await getDiagnosticStatus();
      setStatus(fresh);
      if (fresh.saldoMonedas < fresh.costoMonedas) {
        setError(`Necesitas ${fresh.costoMonedas} monedas y tienes ${fresh.saldoMonedas}. Recarga tu monedero para continuar.`);
        return;
      }
      setConfirming(true);
    } catch (err) {
      setError(err?.message || 'No pudimos revisar tu saldo.');
    } finally {
      setBusy(false);
    }
  };

  const activate = async () => {
    setBusy(true);
    setError('');
    try { setStatus(await activateDiagnostic()); setConfirming(false); fetchTokensBalance().catch(() => {}); } catch (err) { setError(err?.message || 'No pudimos activar el servicio.'); } finally { setBusy(false); }
  };

  if (!status) {
    return (
      <VistaPerfil vista="diagnostico" icono={CalendarClock}>
        {error ? <ErrorVista titulo="No pudimos cargar el servicio" onReintentar={load}>{error}</ErrorVista> : <Cargando filas={2} />}
      </VistaPerfil>
    );
  }

  const days = daysLeft(status);
  const done = status.necesidadesPorGratis - status.necesidadesParaProximoGratis;
  const price = coinsToPesos(status.costoMonedas);
  const actionLabel = status.activo ? `Agregar ${status.vigenciaDias} días` : 'Activar servicio';

  return (
    <VistaPerfil vista="diagnostico" className="vg" icono={CalendarClock}
      bajada="Recibe citas en línea desde tu perfil y ofrece agendar en tus comentarios de fallas, con el horario principal de tu taller."
      consejo={{ ...consejoServicioTaller(status, days), alTocar: onOpenAds }}>
      <Contadores etiqueta="Tu servicio" items={[
        status.activo
          ? { id: 'estado', valor: days === 1 ? '1 día' : `${days} días`, texto: days === 1 ? 'te queda' : 'te quedan', icono: CalendarCheck, tono: 'verde', detalle: status.venceEn ? `Vence el ${formatDate(status.venceEn)}` : null }
          : { id: 'estado', valor: 'Apagado', texto: 'Citas en línea', icono: CalendarClock, tono: 'gris', detalle: 'Tus clientes aún no pueden agendar contigo.' },
        { id: 'precio', valor: price, texto: `por ${status.vigenciaDias} días`, icono: Clock, tono: 'azul', detalle: `Equivale a ${status.costoMonedas} monedas (cada moneda vale $50).` },
        { id: 'saldo', valor: status.saldoMonedas, texto: 'monedas tienes', icono: Wallet, tono: status.saldoMonedas < status.costoMonedas ? 'ambar' : 'verde', detalle: status.saldoMonedas < status.costoMonedas ? 'Recarga en el monedero, arriba a la derecha.' : 'Te alcanza.' },
      ]} />

      <section className="vp-caja">
        <h3>{status.activo ? 'Agregar más días' : 'Cómo activarlo'}</h3>
        {status.activo && <p>Puedes apagar las citas en Mi taller cuando quieras.</p>}
        <ol className="vp-pasos" aria-label={status.activo ? 'Cómo agregar más días' : 'Cómo activarlo'}>
          <li><span>Registra tu horario para recibir citas en Mi taller › Horario y citas.</span></li>
          <li><span>Ten {status.costoMonedas} <Palabra id="monedas">monedas</Palabra> en tu saldo: si te faltan, recarga en el monedero, con la moneda de arriba a la derecha.</span></li>
          <li><span>Toca «{actionLabel}» y confirma: se descuentan las monedas y se suman {status.vigenciaDias} días. {status.activo ? '' : '«Recibir citas en línea» queda encendido en Mi taller.'}</span></li>
        </ol>
        {!status.agendaConfigurada && (
          <Aviso tono="ambar" icono={Clock} titulo="Falta tu horario" accion={onOpenAds && <button type="button" className="vp-boton is-suave" onClick={onOpenAds}>Registrar horario</button>}>
            Antes de activarlo registra el horario de tu taller: es la agenda de tus citas.
          </Aviso>
        )}
        {error && !confirming && <Aviso tono="rojo">{error}</Aviso>}
        <div className="vp-ficha-acciones">
          <button type="button" className="vp-boton" onClick={requestActivate} disabled={busy || !status.agendaConfigurada}>
            {busy && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} {busy ? 'Procesando…' : actionLabel}
          </button>
        </div>
      </section>

      <div className="vp-subtitulo"><h3>O consíguelo gratis</h3></div>
      <div className="vg-dos is-iguales">
        <section className="vp-caja">
          <h3><Gift size={20} aria-hidden="true" /> Con encargos de repuestos</h3>
          <p>Cuando se completan {status.necesidadesPorGratis} pedidos pagados por encargos de repuestos, se agregan {status.vigenciaDias} días a tu contador.</p>
          <Avance valor={done} meta={status.necesidadesPorGratis} parte={prizeProgress(status)} que="pedidos pagados">Te faltan {status.necesidadesParaProximoGratis}</Avance>
          <p className="vg-nota-pie">Premios ganados: {status.periodosGanados}</p>
          <div className="vp-ficha-acciones"><Link className="vp-boton is-suave" to={ROUTES.auctions}>Encargar un repuesto</Link></div>
        </section>
        {referrals && (
          <section className="vp-caja">
            <h3><QrCode size={20} aria-hidden="true" /> Invitando clientes</h3>
            <p>Por cada {referrals.porPremio} compradores que se registren con el código de tu taller, se agregan {referrals.diasPorPeriodo} días a tu contador.</p>
            <Avance valor={referralsInCycle(referrals)} meta={referrals.porPremio} parte={referralsProgress(referrals)} que="compradores">Te faltan {referrals.paraProximo}</Avance>
            <p className="vg-nota-pie">Premios ganados: {referrals.periodosGanados}</p>
            <div className="vp-ficha-acciones"><Link className="vp-boton is-suave" to={profilePath('invitar_compradores')}>Ver mi código QR</Link></div>
          </section>
        )}
      </div>

      {confirming && (
        <HojaVista
          titulo={status.activo ? `Agregar ${status.vigenciaDias} días` : 'Activar servicio de agendamiento'}
          fijo={busy}
          onCerrar={() => setConfirming(false)}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" onClick={() => setConfirming(false)} disabled={busy}>No, volver</button>
              <button type="button" className="vp-boton" onClick={activate} disabled={busy}>{busy && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} {status.activo ? 'Sí, agregar' : 'Sí, activar'}</button>
            </>
          )}
        >
          <p className="vp-hoja-para">{`Se descontarán ${status.costoMonedas} monedas (${price}) por ${status.vigenciaDias} días${status.activo ? ', que se suman a los que ya tienes' : ''}.`}</p>
          {error && <Aviso tono="rojo">{error}</Aviso>}
        </HojaVista>
      )}
    </VistaPerfil>
  );
}
