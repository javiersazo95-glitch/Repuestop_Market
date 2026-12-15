import React, { useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';
import { useMarketplace } from '../context/MarketplaceContext';
import { NO_RETURN_CART_MESSAGE, isNoReturnProduct } from '../utils/noReturnProducts';

/** Agregar al carro desde la tienda. Los eléctricos no tienen devolución: se confirma antes, igual que en la ficha. */
export function useAgregarRepuesto() {
  const { addToCart } = useMarketplace();
  const [porConfirmar, setPorConfirmar] = useState(null);
  return {
    agregar: (producto) => (isNoReturnProduct(producto) ? setPorConfirmar(producto) : addToCart(producto)),
    dialogo: (
      <ConfirmDialog
        isOpen={Boolean(porConfirmar)}
        tone="warning"
        title="Producto sin devolución"
        message={NO_RETURN_CART_MESSAGE}
        confirmLabel="Entiendo, añadir al carro"
        cancelLabel="Cancelar"
        onCancel={() => setPorConfirmar(null)}
        onConfirm={() => { addToCart(porConfirmar); setPorConfirmar(null); }}
      />
    ),
  };
}
