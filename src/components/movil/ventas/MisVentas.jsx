import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../../routes/paths';
import PublicarVehiculo from '../../ventas/PublicarVehiculo';
import { PantallaApp } from '../ui';
import BandejaVentas from './BandejaVentas';
import PantallaChat from './Chats';

/** «Chats y ofertas» (`app/comunidad/venta-chats.tsx`), en `/perfil/mis_ventas`. Suma mis avisos y los autos guardados, que la web tiene aquí. */
export default function MisVentas() {
  const [params, setParams] = useSearchParams();
  const [publicar, setPublicar] = useState(null); // { ventaId } para editar, {} para publicar
  const chat = Number(params.get('chat'));
  if (chat) return <PantallaChat key={chat} id={chat} onVolver={() => setParams((p) => { p.delete('chat'); return p; }, { replace: true })} />;
  return (
    <PantallaApp titulo="Chats y ofertas" volver={ROUTES.vehicles}>
      <BandejaVentas onPublicar={() => setPublicar({})} onEditar={(ventaId) => setPublicar({ ventaId })} />
      {publicar && <PublicarVehiculo {...publicar} onCerrar={() => setPublicar(null)} />}
    </PantallaApp>
  );
}
