import React, { useCallback, useEffect, useState } from 'react';
import { montoCLP } from '../../utils/activacionTienda';
import { Check, Copy, Gift, QrCode, Share2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getReferralsSummary, referralsInCycle, referralsProgress } from '../../services/workshopApi';
import { apiErrorMessage } from '../../services/walletStorage';
import { shareLink } from '../../utils/shareLink';
import { consejoInvitar } from '../../utils/consejosPerfil';
import { Cargando, ErrorVista, VistaPerfil } from '../vista';
import Avance from './Avance';
import '../../styles/vista-agenda.css';

/** Cada cuánto se vuelve a pedir el avance: lo justo para ver subir la barra cuando alguien termina de registrarse. */
const REFRESH_MS = 5000;

/**
 * «Invitar clientes»: el QR y el código del taller. El comprador escanea el QR (página de bienvenida con la app de Android o
 * la web) y crea su cuenta con el código; cada 25 que lo hacen el taller gana 30 días de agendamiento gratis. Es el equivalente
 * web de `mobile/app/(workshop)/referidos.tsx`. El avance se refresca solo, únicamente con la pestaña visible.
 */
export default function WorkshopReferralsPanel() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState('');

  const load = useCallback(async () => {
    try {
      setSummary(await getReferralsSummary());
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'No pudimos cargar tus referidos.'));
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [load]);

  const copy = async () => {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summary.codigo);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Sin portapapeles: el código está a la vista. */
    }
  };

  const share = async () => {
    if (!summary) return;
    const result = await shareLink({
      url: summary.enlace,
      title: 'Crea tu cuenta en RepuesTop',
      text: `Crea tu cuenta en RepuesTop con el código de mi taller ${summary.codigo}`,
    });
    setShareNote(result === 'copied' ? 'Enlace copiado.' : result === 'failed' ? 'No se pudo compartir.' : '');
  };

  return (
    <VistaPerfil vista="invitar_compradores" className="vg" icono={QrCode} consejo={summary && { ...consejoInvitar(summary), alTocar: share }}>
      {!summary ? (error ? <ErrorVista onReintentar={load}>{error}</ErrorVista> : <Cargando filas={2} texto="Cargando tus referidos…" />) : (
        <div className="vg-invitar">
          <section className="vp-caja vg-qr" aria-label="Tu código QR">
            <div className="vg-qr-caja"><QRCodeSVG value={summary.enlace} size={240} level="M" marginSize={1} title="Código QR para crear una cuenta con tu código" /></div>
            <p>Tu cliente lo escanea con su celular, y entra a la web o descarga la app para crear su cuenta.</p>
            <div className="vg-codigo">
              <small>Código de tu taller</small>
              <strong>{summary.codigo}</strong>
            </div>
            <button type="button" className="vp-boton" onClick={share}><Share2 size={17} aria-hidden="true" /> Compartir mi enlace</button>
            <button type="button" className="vp-boton is-suave" onClick={copy}>{copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />} {copied ? 'Copiado' : 'Copiar código'}</button>
            {shareNote && <p role="status">{shareNote}</p>}
          </section>

          <div className="vg-columna">
            <section className="vp-caja" aria-label="Tu avance">
              <h3><Gift size={20} aria-hidden="true" /> Tu avance</h3>
              <p>Por cada {summary.porPremio} compradores que se registren con tu código, ganas {summary.premioMonto ? `${montoCLP(summary.premioMonto)} de descuento en tu próximo cobro (hasta 1 al mes y 3 al año)` : `${summary.diasPorPeriodo} días de agendamiento gratis`}.</p>
              <Avance valor={referralsInCycle(summary)} meta={summary.porPremio} parte={referralsProgress(summary)} que="compradores">Te faltan {summary.paraProximo}</Avance>
              <p className="vg-nota-pie">
                {summary.periodosGanados > 0
                  ? `Ya ganaste ${summary.periodosGanados} ${summary.periodosGanados === 1 ? 'periodo' : 'periodos'} de ${summary.diasPorPeriodo} días. `
                  : ''}
                Cuenta quien crea su cuenta con tu código y verifica su correo (con Google es al instante).
              </p>
            </section>

            <section className="vp-caja" aria-label="Cómo se registra tu cliente">
              <h3>Cómo se registra tu cliente</h3>
              <ol className="vp-pasos">
                <li><span>Escanea tu QR con la cámara del celular.</span></li>
                <li><span>En Android descarga la app desde Play Store; en iPhone entra directo a la web.</span></li>
                <li><span>Crea su cuenta con correo o con Google. Tu código aparece ya escrito; si no, lo ingresa a mano (está bajo el QR).</span></li>
              </ol>
            </section>
          </div>
        </div>
      )}
    </VistaPerfil>
  );
}
