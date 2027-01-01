import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { PERMISOS_CUENTA, useContador } from '../../hooks/usePermisosCuenta';
import { abrirCandado, alPedirCupo } from '../../utils/permisosTienda';
import { HojaVista } from '../vista';
import Contador from './Contador';

/**
 * Antes de usar algo que el plan cuenta: cuánto queda y cuánto quedará. Vive en la raíz; se abre con `conCupo`. El número se
 * vuelve a leer al abrirla, por si se usó en otro equipo.
 */
export default function VentanaCupo() {
  const cache = useQueryClient();
  const [pedido, setPedido] = useState(null);
  useEffect(() => alPedirCupo((p) => { setPedido(p); cache.invalidateQueries({ queryKey: PERMISOS_CUENTA }); }), [cache]);
  return pedido && <Hoja pedido={pedido} onCerrar={() => setPedido(null)} />;
}

function Hoja({ pedido, onCerrar }) {
  const cupo = useContador(pedido.clave);
  const lleno = Boolean(cupo?.lleno);
  const seguir = () => {
    onCerrar();
    if (lleno) abrirCandado(pedido.clave, `${cupo.texto}.`);
    else pedido.seguir();
  };
  return (
    <HojaVista titulo={pedido.titulo} className="cup-hoja" onCerrar={onCerrar}>
      <Contador clave={pedido.clave} />
      {cupo && !lleno && cupo.quedan > 0 && <p>Usarás 1. {cupo.quedan === 1 ? 'Es lo último que te queda.' : `Después te quedarán ${cupo.quedan - 1}.`}</p>}
      {pedido.nota && !lleno && <p className="op-nota">{pedido.nota}</p>}
      <button type="button" className="vp-boton op-elegir" onClick={seguir}>{lleno ? 'Ver planes con más' : pedido.boton}</button>
      <button type="button" className="vp-enlace" onClick={onCerrar}>Ahora no</button>
    </HojaVista>
  );
}
