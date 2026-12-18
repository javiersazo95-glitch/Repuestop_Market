import React from 'react';
import { Percent, Landmark, CreditCard, RotateCcw } from 'lucide-react';
import { HojaVista } from './vista';
import '../styles/vista-pedidos.css';

import { founderOfferLabel, standardRateLabel } from '../utils/pricing';
import { useRemoteData } from '../remoteConfig/hooks';

function formatCLP(value) {
  return `$${Math.round(Number(value || 0)).toLocaleString('es-CL')}`;
}

const IVA = 0.19;

/**
 * Popup del ícono "i" junto a "Neto a recibir": desglosa, como un estado de cuenta, la venta,
 * cada cobro que se descuenta y el neto. La comisión llega con IVA incluido (`commissionSeller`),
 * así que acá se separa en neto + IVA para que el vendedor vea las dos líneas por separado.
 *
 * `netAmount` es el neto que manda el backend (`totalVendedor`): se muestra tal cual en vez de
 * recalcularlo, porque es el monto que efectivamente se liquida.
 */
export default function SellerChargesBreakdownModal({
  orderCode,
  subtotal = 0,
  shippingFee = 0,
  discount = 0,
  commissionBase = 0,
  commissionRate = 7,
  commissionWithIva = 0,
  paymentProcessingFee = 0,
  refundAmount = 0,
  refundCharge = 0,
  fullyRefunded = false,
  netAmount = 0,
  onClose,
}) {
  useRemoteData(); // repinta los textos cuando llegan las tasas vigentes
  const saleTotal = Math.max(0, subtotal + shippingFee - discount);
  const commissionNet = Math.round(commissionWithIva / (1 + IVA));
  const commissionIva = commissionWithIva - commissionNet;
  const rateLabel = Number.isInteger(commissionRate) ? commissionRate : Number(commissionRate).toFixed(1);

  const charges = [
    {
      key: 'comision',
      icon: Percent,
      label: 'Tarifa de RepuesTop',
      detail: `${rateLabel}% sobre ${formatCLP(commissionBase)}`,
      amount: commissionNet,
    },
    {
      key: 'iva',
      icon: Landmark,
      label: 'IVA de la tarifa',
      detail: '19% sobre la tarifa',
      amount: commissionIva,
    },
    {
      key: 'pasarela',
      icon: CreditCard,
      label: 'Costo del pago con tarjeta',
      detail: 'Lo que cobra la empresa que recibió el pago',
      amount: paymentProcessingFee,
    },
    {
      key: 'reembolso',
      icon: RotateCcw,
      label: 'Devolución al comprador',
      detail: 'Por productos cancelados o mediación',
      amount: refundAmount,
    },
    // O65 (pruebas de lanzamiento, 25-sep): Flow cobra un cargo fijo por cada reembolso de un
    // veredicto y no lo devuelve; lo asume la tienda (O28). Viene del backend.
    {
      key: 'cargo-reembolso',
      icon: CreditCard,
      label: 'Cargo de Flow por la devolución',
      detail: 'Costo fijo de la pasarela por devolver el pago',
      amount: refundCharge,
    },
  ].filter((charge) => charge.amount > 0);

  const totalCharges = charges.reduce((sum, charge) => sum + charge.amount, 0);
  // O65: en una venta devuelta entera lo que importa es lo que la tienda asume de verdad (sin
  // comision de RepuesTop; solo el costo de la pasarela, si lo hubo), no el reembolso en si.
  const assumedCost = commissionWithIva + paymentProcessingFee + refundCharge;

  const linea = (nombre, monto, resta, clase = '') => <div className={clase}><dt>{nombre}</dt><dd>{resta ? '−' : ''}{formatCLP(monto)}</dd></div>;

  return (
    <HojaVista titulo="Cuánto recibes y por qué" bajada={orderCode ? `Venta ${orderCode}` : undefined} onCerrar={onClose} pie={<button type="button" className="vp-boton" onClick={onClose}>Entendido</button>}>
      <h4>Lo que pagó el comprador</h4>
      <dl className="vp-cuentas">
        {linea('Productos', subtotal)}
        {shippingFee > 0 && linea('Envío', shippingFee)}
        {discount > 0 && linea('Descuento', discount, true)}
        {linea('Total de la venta', saleTotal, false, 'is-total')}
      </dl>
      <h4>Lo que se descuenta</h4>
      {charges.length === 0 ? <p>Este pedido no tiene cobros.</p> : (
        <ul className="vped-cobro-lista">
          {charges.map(({ key, icon: Icono, label, detail, amount }) => (
            <li key={key}><i><Icono size={18} aria-hidden="true" /></i><span><strong>{label}</strong><small>{detail}</small></span><b>−{formatCLP(amount)}</b></li>
          ))}
        </ul>
      )}
      <dl className="vp-cuentas">
        {charges.length > 1 && linea('Total descontado', totalCharges, true)}
        {linea('Recibes', netAmount, false, 'is-total')}
      </dl>
      {fullyRefunded && (
        <p>
          {assumedCost > 0
            ? `Venta devuelta: RepuesTop no cobra comisión y tu tienda asume solo el costo del pago (${formatCLP(assumedCost)}).`
            : 'Venta devuelta: no hay descuentos para tu tienda.'}
        </p>
      )}
      <details className="vped-pasos">
        <summary>Cómo se calcula la tarifa</summary>
        <p>
          Tu tarifa de servicio de RepuesTop es {standardRateLabel()} + IVA sobre cada venta, según tu plan, sin tramos ni tope.
          Las Tiendas Fundadoras tienen una marcha blanca con tarifa 0% desde su aprobación ({founderOfferLabel()} si postularon desde el 11 de noviembre de 2026; 2 meses si postularon antes)
          (solo pagan Flow); después rige el {standardRateLabel()} + IVA.
        </p>
      </details>
    </HojaVista>
  );
}
