import React from 'react';
import { Loader2, MessageCircle, Store } from 'lucide-react';
import { Aviso, Ficha, HojaVista } from '../vista';

/** Con varias tiendas en la compra, el chat es con una: se elige mirando lo que se le compró. */
export default function ElegirTiendaChat({ tiendas, abriendo, error, onElegir, onCerrar }) {
  return (
    <HojaVista titulo="¿Con qué tienda quieres hablar?" bajada="Elígela por el repuesto que le compraste." fijo={Boolean(abriendo)} onCerrar={onCerrar}>
      {error && <Aviso tono="rojo">{error}</Aviso>}
      <div className="vp-lista">
        {tiendas.map((tienda) => (
          <Ficha key={tienda.id} foto={tienda.logo || undefined} icono={Store} titulo={tienda.name}
            datos={tienda.items.map((item) => `${item.nombre || item.productName || item.name || 'Repuesto'} × ${Number(item.cantidad || item.quantity || 1)}`)}
            acciones={<button type="button" className="vp-boton" disabled={Boolean(abriendo)} onClick={() => onElegir(tienda.id)}>
              {abriendo === tienda.id ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <MessageCircle size={17} aria-hidden="true" />} {abriendo === tienda.id ? 'Abriendo…' : 'Hablar con esta tienda'}
            </button>} />
        ))}
      </div>
    </HojaVista>
  );
}
