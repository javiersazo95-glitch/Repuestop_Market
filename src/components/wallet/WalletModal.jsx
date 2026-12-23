import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Lightbulb, ArrowRight } from 'lucide-react';
import RepuestopCoin from './RepuestopCoin';
import TokensWalletCard from './TokensWalletCard';
import { useParametro } from '../../remoteConfig/hooks';
import { coinsToPesos } from '../../services/workshopApi';
import RechargeTokensModal from './RechargeTokensModal';
import TokensHistoryModal from './TokensHistoryModal';
import CoinDropAnimation from './CoinDropAnimation';
import { profilePath } from '../../routes/paths';
import ProductTopBadge from '../ProductTopBadge';

/**
 * Monedero de Monedas RepuesTop, global. Se abre desde el indicador de la moneda
 * en la cabecera (sitio público y panel de perfil), igual que en la app móvil el
 * saldo del `TopAppBar` abre la pantalla de monedas (`mobile/app/wallet.tsx`).
 *
 * Hoy las Monedas se gastan en destacar repuestos con la etiqueta Promocionado.
 */

const TOP_SALES_STEPS = [
  'Abre "Mi catálogo" desde tu perfil.',
  'Ubica el repuesto que quieres destacar.',
  'Pulsa "Marcar como Top" en su tarjeta y revisa la vigencia de la etiqueta Promocionado.',
  'Confirma. La promoción dura 30 días; si corresponde canje, se descuentan las Monedas.'
];

function StepList({ steps }) {
  return (
    <ol className="steps-legend">
      {steps.map((step, index) => (
        <li key={step}>
          <span className="steps-legend-num">{index + 1}</span>
          <span className="steps-legend-body"><span>{step}</span></span>
        </li>
      ))}
    </ol>
  );
}

/** Quien pidio menos movimiento en su sistema se salta la lluvia. */
function prefiereMenosMovimiento() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function WalletModal({
  balance = 0,
  isSeller = false,
  isWorkshop = false,
  celebrar = false,
  onCelebracionLista,
  onClose,
}) {
  const planTaller = useParametro('taller.plan.activo', false);
  const costoTop = Number(useParametro('inventario.top.costo', 200)) || 200;
  const sinUso = isWorkshop && planTaller;
  const [isRechargeOpen, setIsRechargeOpen] = useState(false);
  // La lluvia solo corre si se llego aca volviendo de un pago, y nunca para quien pidio
  // menos movimiento: a ese se le muestra el saldo ya actualizado y nada mas.
  const [lloviendo, setLloviendo] = useState(celebrar && !prefiereMenosMovimiento());
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  return createPortal(
    <div
      className="booking-modal-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
      role="dialog"
      aria-modal="true"
    >
      <div className="booking-modal-card wallet-modal-card">
        <div className="booking-modal-header">
          <div>
            <h3><RepuestopCoin size={24} face="front" /> Monedas RepuesTop</h3>
            <p>{sinUso ? 'Revisa tus compras y canjes.' : 'Recarga Monedas y revisa tus compras y canjes.'}</p>
          </div>
          <button
            type="button"
            className="story-close-btn"
            style={{ background: '#f1f5f9', color: '#0f172a' }}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <TokensWalletCard
          tokensBalance={balance}
          isWorkshop={isWorkshop}
          onOpenRechargeModal={() => setIsRechargeOpen(true)}
          onOpenHistoryModal={() => setIsHistoryOpen(true)}
        />

        <div className="wallet-modal-note">
          <span className="wallet-modal-note-ic"><Lightbulb size={18} /></span>
          <p>
            <strong>¿Para qué sirven tus Monedas?</strong><br />
            Cada Moneda vale $50 CLP. {sinUso
              ? 'Pronto tendrán un uso para tu taller; hoy tu agendamiento va incluido en el plan'
              : isWorkshop
                ? 'Se usan para activar tu servicio de agendamiento y recibir citas en línea'
                : 'Se usan para dar más visibilidad a tus repuestos con la etiqueta Promocionado'}
            {' '}y <b>nunca se descuentan sin tu confirmación</b>.
          </p>
        </div>

        {isSeller && (
          <div className="wallet-modal-guide is-top-sales">
            <h4><ProductTopBadge compact className="wallet-top-sales-badge" /> Destaca uno de tus repuestos</h4>
            <p className="wallet-modal-guide-lead">
              La etiqueta <strong>Promocionado</strong> posiciona el repuesto primero en las búsquedas
              y filtros de tu tienda y de la portada.
            </p>
            <div className="wallet-modal-value-banner">
              <strong>Tus 2 primeros repuestos promocionados son gratis</strong>
              <span>Del 3.º al 10.º: {costoTop} Monedas ({coinsToPesos(costoTop)} CLP) por cada período de 30 días.</span>
            </div>
            <StepList steps={TOP_SALES_STEPS} />
            <a className="wallet-modal-cta" href={profilePath('productos')}>
              <span>Ir a mi catálogo</span>
              <ArrowRight size={15} />
            </a>
          </div>
        )}
      </div>

      <RechargeTokensModal
        isOpen={isRechargeOpen}
        onClose={() => setIsRechargeOpen(false)}
      />
      <TokensHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
      />

      {/* La lluvia toma la pantalla entera por encima del monedero: es un momento propio,
          no un adorno del saldo. Al terminar cede el paso al monedero con el saldo ya
          acreditado. */}
      {lloviendo && (
        <div className="coin-rain-layer">
          <CoinDropAnimation
            active
            onFinish={() => { setLloviendo(false); onCelebracionLista?.(); }}
          />
          <h3>¡Listo!</h3>
          <p>Tus Monedas RepuesTop ya están acreditadas.</p>
        </div>
      )}
    </div>,
    document.body
  );
}
