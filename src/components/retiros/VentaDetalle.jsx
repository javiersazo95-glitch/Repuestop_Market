import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink, ReceiptText } from 'lucide-react';
import { getSellerOrderByNumberApi, getSellerOrdersApi } from '../../services/api';
import { orderDisplayCode, sellerCodeShort } from '../../data/orderIdentity';
import { buildOrderPackages } from '../../utils/orderPackages';
import { profileOrderPath } from '../../routes/paths';
import { Aviso, Cargando, HojaVista } from '../vista';
import { formatCLP, formatDate } from './formato';

/** Una línea del cálculo: qué es y cuánto. */
function Linea({ texto, nota, monto, clase = '' }) {
  return <div className={clase}><dt>{texto}{nota && <small>{nota}</small>}</dt><dd className={monto < 0 ? 'is-menos' : undefined}>{formatCLP(monto)}</dd></div>;
}

/**
 * 14-oct: "Cómo se calcula" con todas las partidas que usa el pago real
 * (RetiroProveedorService.calcularMontoPagarVendedor): venta, reembolso, comisión, Flow y el cargo
 * de Flow por el reembolso. En un cargo (saldo negativo) explica por qué quedó bajo cero.
 */
function CalculoVenta({ order, row }) {
  const n = (value) => Number(value || 0);
  const productos = n(order.subtotal ?? order.total);
  const descuento = n(order.descuento);
  const envio = n(order.costoEnvio);
  const venta = Math.max(0, productos - descuento) + envio;
  const reembolso = n(order.montoReembolsado) || n(row.montoReembolsoMediacion);
  const comision = n(order.comisionVendedor ?? order.commissionSeller);
  const flow = n(order.comisionPasarela ?? order.gatewayFee);
  const cargoFlow = n(order.cargoReembolsoPasarela);
  const neto = order.totalVendedor != null ? n(order.totalVendedor) : venta - comision - flow - reembolso - cargoFlow;
  const valor = n(row.valor);
  const esCargo = valor < 0;
  const posterior = row.tipoCargo === 'REEMBOLSO_POSTERIOR';
  // El cargo es lo pagado de más: neto antes del reembolso − neto después (CargoTiendaService).
  const yaPagado = posterior ? neto - valor : null;

  return (
    <>
      <h4>Cómo se calcula</h4>
      <dl className="vp-cuentas vd-calculo">
        <Linea texto="Productos" monto={productos} />
        {descuento > 0 && <Linea texto="Descuento de la cotización" monto={-descuento} />}
        {envio > 0 && <Linea texto="Despacho" monto={envio} />}
        <Linea texto="Total de la venta" monto={venta} clase="is-parcial" />
        {reembolso > 0 && <Linea texto="Devuelto al comprador" nota="Reembolso resuelto en la mediación" monto={-reembolso} />}
        <Linea texto="Comisión RepuesTop (con IVA)" nota={reembolso > 0 && (comision > 0 ? 'Solo sobre lo que no se devolvió' : 'No se cobra sobre lo devuelto')} monto={-comision} />
        <Linea texto="Comisión de Flow por el pago" nota={reembolso > 0 && 'Flow la cobró al procesar el pago y no la devuelve'} monto={-flow} />
        {cargoFlow > 0 && <Linea texto="Cargo de Flow por el reembolso" nota="$202 + IVA por procesar la devolución" monto={-cargoFlow} />}
        <Linea texto={posterior ? 'Con el reembolso, la venta te deja' : esCargo ? 'Resultado de la venta' : 'Lo que recibes'} monto={neto} clase="is-total" />
      </dl>

      {posterior && (
        <>
          <h4>Por qué se descuenta</h4>
          <dl className="vp-cuentas vd-calculo">
            <Linea texto="Ya se te había pagado por esta venta" monto={yaPagado} />
            <Linea texto="Con el reembolso te corresponde" monto={neto} />
            <Linea texto="Pagado de más: se descuenta de tu próximo retiro" monto={valor} clase="is-total" />
          </dl>
        </>
      )}

      {esCargo && (
        <Aviso tono="ambar" icono={AlertTriangle} titulo="¿Por qué quedó en negativo?">
          {posterior ? (
            <>
              Cuando se resolvió el reembolso, esta venta ya se te había pagado completa. Al devolverle {formatCLP(reembolso)} al
              comprador la venta vale menos, así que lo que se te pagó de más ({formatCLP(-valor)}) se descuenta de tu próximo retiro.
              La comisión de RepuesTop sobre lo devuelto ya se te reintegra en este cálculo.
            </>
          ) : (
            <>
              Se le devolvió {reembolso >= venta ? 'todo' : formatCLP(reembolso)} al comprador, así que la venta no deja ingresos y RepuesTop
              no te cobra comisión por lo devuelto. Pero Flow ya cobró {formatCLP(flow)} al procesar el pago
              {cargoFlow > 0 ? <> y {formatCLP(cargoFlow)} por procesar la devolución</> : null}, y esa plata no se recupera.
              Ese costo lo asume la tienda: por eso queda {formatCLP(valor)}, que se descuenta de tu próximo retiro.
            </>
          )}
        </Aviso>
      )}
    </>
  );
}

const SALE_STATUS_LABEL = {
  PENDIENTE: 'Pendiente de pago', PAGADO: 'Por confirmar', EN_PREPARACION: 'En preparación', ENVIADO: 'Enviado',
  ENTREGADO: 'Entregado', FINALIZADO: 'Finalizado', EN_MEDIACION: 'En mediación', CANCELADO: 'Cancelado',
};

/**
 * "Ver detalle de la venta" desde Retirar dinero (igual que la app): lo justo para que la tienda
 * reconozca a qué venta corresponde cada monto, sin salir de la pantalla. El detalle completo
 * queda a un clic.
 */
export default function VentaDetalle({ sellerId, row, onClose }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const numero = String(row.numeroPedido || '').replace(/\s/g, '');
    const load = /^\d{10}$/.test(numero)
      ? getSellerOrderByNumberApi(sellerId, numero)
      : getSellerOrdersApi(sellerId).then((page) => (Array.isArray(page) ? page : page?.content || [])
        .find((entry) => String(entry.id) === String(row.pedidoId)) || null);
    load
      .then((result) => { if (active) setOrder(result || null); })
      .catch(() => { if (active) setOrder(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [sellerId, row]);

  const items = (order?.items || []).filter((item) => !item.proveedorId || String(item.proveedorId) === String(sellerId));
  const pkg = order ? buildOrderPackages(order)[0] : null;
  const estado = String(order?.estado || order?.status || '').toUpperCase();

  return (
    <HojaVista
      titulo="Detalle de la venta"
      bajada={`Pedido ${order ? orderDisplayCode(order, 'seller') : row.numeroPedido || sellerCodeShort(row.codigoExterno) || '—'}`}
      icono={<span className="vd-icono"><ReceiptText size={22} aria-hidden="true" /></span>}
      onCerrar={onClose}
      pie={(
        <Link className="vp-boton is-suave" onClick={onClose} to={profileOrderPath(order?.numeroPedido || row.numeroPedido?.replace(/\s/g, '') || row.pedidoId)}>
          <ExternalLink size={17} aria-hidden="true" /> Abrir la venta completa
        </Link>
      )}
    >
      <div className={`vd-monto ${Number(row.valor) < 0 ? 'is-rojo' : 'is-verde'}`}>
        <span>{Number(row.valor) < 0 ? 'Cargo a tu próximo retiro' : 'Lo que recibes por esta venta'}</span>
        <strong>{formatCLP(row.valor)}</strong>
      </div>
      {loading ? <Cargando filas={2} texto="Cargando la venta…" /> : order ? (
        <>
          <dl className="vp-datos">
            <div><dt>Fecha de compra</dt><dd>{formatDate(order.createdAt || order.fecha, true)}</dd></div>
            <div><dt>Estado</dt><dd>{SALE_STATUS_LABEL[estado] || estado || '—'}</dd></div>
            <div><dt>Comprador</dt><dd>{[order.compradorNombre || order.buyerName, order.compradorTelefono || order.buyerPhone].filter(Boolean).join(' · ') || '—'}</dd></div>
            {pkg && <div><dt>Entrega</dt><dd>{[pkg.method, pkg.address].filter(Boolean).join(' · ')}</dd></div>}
          </dl>
          <h4>Productos</h4>
          <ul className="vd-productos">
            {items.map((item, index) => {
              const qty = Number(item.cantidad ?? item.quantity ?? 1);
              const price = Number(item.precioUnitario ?? item.precio ?? item.unitPrice ?? 0);
              return (
                <li key={item.id || index}>
                  <span>{qty}×</span>
                  <span>{item.nombre || item.productName || 'Repuesto'}</span>
                  <b>{formatCLP(qty * price)}</b>
                </li>
              );
            })}
          </ul>
          <CalculoVenta order={order} row={row} />
        </>
      ) : (
        <Aviso tono="ambar" icono={AlertTriangle}>No pudimos cargar el detalle. Puedes abrir la venta completa.</Aviso>
      )}
    </HojaVista>
  );
}
