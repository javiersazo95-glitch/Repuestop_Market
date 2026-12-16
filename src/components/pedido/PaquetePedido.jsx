import React from 'react';
import { Car, CheckCircle2, Copy, MapPin, Package, User } from 'lucide-react';
import ShippingIcon from '../ShippingIcon';
import VehicleSheet from '../VehicleSheet';

/** Un paquete del pedido (tienda, forma de entrega y destino): cómo llega, a dónde y para qué auto son sus repuestos. */
export default function PaquetePedido({ paquete, nombre, esTienda = false, conTienda = false, recibe = '', copiado = false, onCopiar }) {
  const conVehiculo = new Set(paquete.vehicles.flatMap((vehiculo) => vehiculo.products));
  const universales = paquete.products.filter((producto) => !conVehiculo.has(producto));
  const retiro = paquete.kind === 'pickup';
  return (
    <div className="vped-paquete">
      {(nombre || conTienda) && <strong className="vped-paquete-nombre">{[nombre, conTienda && paquete.storeName].filter(Boolean).join(' · ')}</strong>}
      <ul>
        <li><ShippingIcon kind={paquete.kind} size={18} /><span><b>{paquete.method}</b></span></li>
        <li>
          <MapPin size={18} aria-hidden="true" />
          <span>
            {!retiro
              ? paquete.address || 'Dirección no registrada'
              : esTienda
                ? 'El comprador lo retira en tu local'
                : `Lo retiras en ${paquete.pickupAddress || 'la tienda'}${paquete.pickupHours ? ` · ${paquete.pickupHours}` : ''}`}
          </span>
          {!retiro && paquete.address && onCopiar && (
            <button type="button" className="vp-enlace" onClick={onCopiar}>
              {copiado ? <CheckCircle2 size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copiado ? 'Copiada' : 'Copiar'}
            </button>
          )}
        </li>
        {recibe && !retiro && <li><User size={18} aria-hidden="true" /><span>Recibe {recibe}</span></li>}
        {paquete.vehicles.map((vehiculo, i) => (
          <li key={`${vehiculo.plate}-${vehiculo.label}-${i}`}>
            <Car size={18} aria-hidden="true" />
            <span>
              <b>{esTienda && vehiculo.sheet ? 'Auto del comprador' : [vehiculo.plate, vehiculo.label].filter(Boolean).join(' · ')}</b>
              {/* La tienda ve la ficha completa del auto, la misma de la cotización. */}
              {esTienda && vehiculo.sheet && <VehicleSheet vehicle={vehiculo.sheet} />}
              <small>Para este auto: {vehiculo.products.join(' · ')}</small>
            </span>
          </li>
        ))}
        {universales.length > 0 && (
          <li><Package size={18} aria-hidden="true" /><span>{paquete.vehicles.length > 0 ? 'Le sirven a cualquier auto: ' : ''}{universales.join(' · ')}</span></li>
        )}
      </ul>
    </div>
  );
}
