import React, { useEffect, useState } from 'react';
import { getPlanesPublicosApi } from '../../services/api';
import { montoCLP } from '../../utils/activacionTienda';

/** Planes de taller que hoy se venden. Vacio si no hay o si no se pudieron leer. */
export function usePlanesTaller() {
  const [planes, setPlanes] = useState([]);
  useEffect(() => {
    let activo = true;
    getPlanesPublicosApi()
      .then((data) => {
        const lista = (Array.isArray(data) ? data : []).filter((p) => p.perfil === 'TALLER' && p.disponible);
        if (activo) setPlanes(lista.sort((a, b) => a.mensualidad - b.mensualidad));
      })
      .catch(() => {});
    return () => { activo = false; };
  }, []);
  return planes;
}

// Lo que suma cada plan sobre el anterior, en el orden en que se muestra.
const EXTRAS = [
  (b) => Number(b['servicios.destacados']) > 0 && `${b['servicios.destacados']} destacados`,
  (b) => b['recordatorios.mantencion'] === 'SI' && 'recordatorios',
  (b) => b['portada.destacada'] === 'SI' && 'portada',
  (b) => b['pagina.banner'] === 'SI' && 'banner',
  (b) => b['atencion.prioritaria'] === 'SI' && 'atención prioritaria',
];

function resumen(plan, anterior) {
  const b = plan.beneficios || {};
  const extras = EXTRAS.map((extra) => !extra(anterior?.beneficios || {}) && extra(b)).filter(Boolean);
  return [`${b['servicios.max']} servicios`, `${b['fotos.max']} fotos`, ...(anterior ? extras : ['visitas de tu perfil'])].join(', ');
}

function lanzamiento(planes) {
  const { lanzamiento: oferta, mensualidad, nombre } = planes[0];
  if (!oferta?.monto || !oferta.cupo) return null;
  const plazo = oferta.meses === 1 ? 'el primer mes' : `los primeros ${oferta.meses} meses`;
  const gratis = oferta.monto >= mensualidad ? ` (el ${nombre} sale gratis)` : '';
  return `${montoCLP(oferta.monto)} de descuento ${plazo}${gratis}.`;
}

export function PlanesRegistroTaller({ planes }) {
  if (!planes.length) return null;
  const oferta = lanzamiento(planes);
  return (
    <div className="taller-reg-planes">
      <ul>
        {planes.map((plan, i) => (
          <li key={plan.codigo}>
            <div><strong>{plan.nombre}</strong><span>{montoCLP(plan.mensualidad)} al mes</span></div>
            <small>{resumen(plan, planes[i - 1])}</small>
          </li>
        ))}
      </ul>
      {oferta && <p><strong>Primeros {planes[0].lanzamiento.cupo} talleres:</strong> {oferta}</p>}
    </div>
  );
}
