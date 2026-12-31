import React from 'react';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { usePlanesPublicos } from '../../hooks/usePlanesPublicos';
import { montoCLP } from '../../utils/activacionTienda';
import { loQueSuma } from '../../utils/planesPerfil';

/** Los planes de taller, con los que hoy se venden (`enVenta`). Vacío si no hay o si no se pudieron leer. */
export function usePlanesTaller() {
  const perfil = usePerfilPlanes('talleres');
  const { planes } = usePlanesPublicos('TALLER');
  return { perfil, enVenta: perfil.planes.filter((p) => !p.pronto && planes.some((s) => s.codigo === p.codigo)), publicos: planes };
}

function lanzamiento(planes) {
  const pagado = planes.find((p) => p.mensualidad > 0);
  const { lanzamiento: oferta, mensualidad } = pagado || {};
  if (!oferta?.monto || !oferta.cupo) return null;
  const plazo = oferta.meses === 1 ? 'el primer mes' : `los primeros ${oferta.meses} meses`;
  return { cupo: oferta.cupo, texto: oferta.monto >= mensualidad && oferta.meses === 1 ? 'el primer mes de tu plan sale gratis.' : `${montoCLP(oferta.monto)} de descuento ${plazo}.` };
}

export function PlanesRegistroTaller() {
  const { perfil, enVenta, publicos } = usePlanesTaller();
  if (!enVenta.length) return null;
  const oferta = lanzamiento(publicos);
  return (
    <div className="taller-reg-planes">
      <ul>
        {enVenta.map((plan) => (
          <li key={plan.codigo}>
            <div><strong>{plan.nombre}</strong><span>{plan.precio ? `${montoCLP(plan.precio)} al mes` : 'Sin mensualidad'}</span></div>
            <small>{loQueSuma(perfil, plan.codigo).join(', ')}</small>
          </li>
        ))}
      </ul>
      {oferta && <p><strong>Primeros {oferta.cupo} talleres:</strong> {oferta.texto}</p>}
    </div>
  );
}
