import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, Trophy } from 'lucide-react';
import { getSellerProductTopSummaryApi, updateSellerProductTopApi } from '../services/api';
import { fetchTokensBalance } from '../services/walletStorage';
import { getProductTopStatus, topExpiryDateLabel } from '../utils/productTop';
import { coinsToPesos } from '../services/workshopApi';
import ProductTopBadge from './ProductTopBadge';
import RepuestopCoin from './wallet/RepuestopCoin';
import RechargeTokensModal from './wallet/RechargeTokensModal';
import { Aviso, HojaVista } from './vista';
import '../styles/vista-repuestos.css';

const DEFAULT_SUMMARY = {
  activos: 0,
  gratuitosDisponibles: 0,
  maximo: 10,
  cuposGratuitos: 2,
  costoMonedas: 200,
  duracionDias: 30,
  saldoMonedas: 0,
  incluidosMes: 0,
  incluidosDisponibles: 0,
};

export default function ProductTopManagementModal({ product, sellerId, onClose, onUpdated }) {
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [rechargeOpen, setRechargeOpen] = useState(false);

  const status = useMemo(() => getProductTopStatus(product), [product]);
  const active = status.state === 'active';
  const expired = status.state === 'expired';
  const wasTopBefore = status.state !== 'none' || Boolean(product?.topExpiresAt ?? product?.topHasta);
  const fromPlan = Number(summary.incluidosDisponibles) > 0;
  const isFree = fromPlan || (!wasTopBefore && Number(summary.gratuitosDisponibles) > 0);
  const cost = isFree ? 0 : Number(summary.costoMonedas || 200);
  const missingCoins = Math.max(0, cost - Number(summary.saldoMonedas || 0));
  const atLimit = !active && Number(summary.activos || 0) >= Number(summary.maximo || 10);

  const loadSummary = async () => {
    if (!sellerId) return;
    setLoading(true);
    setError('');
    try {
      setSummary({ ...DEFAULT_SUMMARY, ...(await getSellerProductTopSummaryApi(sellerId)) });
    } catch (requestError) {
      setError(requestError?.message || 'No pudimos revisar tus destacados.');
      const balance = await fetchTokensBalance().catch(() => 0);
      setSummary((current) => ({ ...current, saldoMonedas: balance }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadSummary(); }, [sellerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const activate = async () => {
    if (!sellerId || !product?.id || saving || loading || atLimit || missingCoins > 0) return;
    setSaving(true);
    setError('');
    try {
      const updated = await updateSellerProductTopApi(sellerId, product.id, true, active);
      const refreshed = await getSellerProductTopSummaryApi(sellerId).catch(() => null);
      if (refreshed) setSummary({ ...DEFAULT_SUMMARY, ...refreshed });
      await fetchTokensBalance().catch(() => null);
      onUpdated?.(updated, active ? 'Sumamos 30 días a tu repuesto destacado.' : 'Tu repuesto quedó destacado por 30 días.');
      onClose?.();
    } catch (requestError) {
      const message = requestError?.message || 'No pudimos destacar el repuesto.';
      setError(message);
      if (message.toLocaleLowerCase('es').includes('saldo insuficiente')) setRechargeOpen(true);
    } finally {
      setSaving(false);
    }
  };

  const precio = fromPlan ? 'incluido en tu plan' : isFree ? 'gratis' : `${cost.toLocaleString('es-CL')} monedas`;
  const actionLabel = atLimit
    ? `Ya tienes ${summary.maximo} destacados`
    : missingCoins > 0
      ? `Te faltan ${missingCoins.toLocaleString('es-CL')} monedas`
      : `${active ? `Sumar ${summary.duracionDias} días` : expired ? 'Destacar otra vez' : 'Destacar'} · ${precio}`;
  const vence = topExpiryDateLabel(status);
  const nombre = product?.nombrePublicado || product?.repuestoNombre || product?.nombre;

  return (
    <>
      {!rechargeOpen && (
        <HojaVista
          titulo={active ? 'Tu repuesto está destacado' : expired ? 'Tu repuesto dejó de estar destacado' : 'Destacar este repuesto'}
          bajada={nombre}
          icono={<span className="vr-hoja-icono"><Trophy size={22} aria-hidden="true" /></span>}
          fijo={saving}
          onCerrar={onClose}
          pie={(
            <button type="button" className="vp-boton" disabled={saving || loading || atLimit || missingCoins > 0} onClick={activate}>
              {saving || loading ? <Loader2 size={18} className="spin-icon" /> : <Trophy size={18} aria-hidden="true" />}
              {loading ? 'Revisando…' : saving ? 'Guardando…' : actionLabel}
            </button>
          )}
        >
          <div className="vr-destacar">
            <ProductTopBadge compact />
            <strong>{active ? (status.daysLeft ? `${status.daysLeft === 1 ? 'Queda 1 día' : `Quedan ${status.daysLeft} días`}` : 'Destacado') : `${summary.duracionDias} días`}</strong>
            <span>{vence ? `${active ? 'Hasta' : 'Terminó'} el ${vence}` : 'Sale primero en las búsquedas y con una insignia.'}</span>
          </div>
          {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
          <div className="vr-saldo">
            <RepuestopCoin size={28} face="front" />
            <span>Tienes <b>{Number(summary.saldoMonedas || 0).toLocaleString('es-CL')} monedas</b></span>
            <button type="button" className={`vp-boton ${missingCoins > 0 && !loading ? '' : 'is-suave'}`} onClick={() => setRechargeOpen(true)}>Cargar monedas</button>
          </div>
          <h4>{loading ? 'Cómo funciona' : `Llevas ${summary.activos} de ${summary.maximo} destacados`}</h4>
          <ul className="vr-reglas">
            {Number(summary.incluidosMes) > 0 && <li>Tu plan trae {summary.incluidosMes} al mes y te quedan {summary.incluidosDisponibles}. No se acumulan.</li>}
            {Number(summary.cuposGratuitos) > 0 && <li>Los primeros {summary.cuposGratuitos} repuestos que destacas son gratis la primera vez.</li>}
            <li>Después, y cada vez que renuevas, cuesta {summary.costoMonedas} monedas ({coinsToPesos(summary.costoMonedas)} CLP).</li>
            <li>Dura {summary.duracionDias} días y termina solo. Si renuevas antes, los días se suman.</li>
          </ul>
        </HojaVista>
      )}

      <RechargeTokensModal
        isOpen={rechargeOpen}
        origin="INVENTARIO"
        onClose={() => setRechargeOpen(false)}
        onRechargeSuccess={(balance) => setSummary((current) => ({ ...current, saldoMonedas: balance }))}
      />
    </>
  );
}
