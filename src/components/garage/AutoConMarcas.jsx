import React from 'react';
import { resolveMediaUrl } from '../../services/api';
import { bodyKindFromCarroceria } from '../../utils/garage/garage';
import { posicionZona, ZONAS } from '../../utils/garage/piezas';
import FotoAuto from './FotoAuto';
import { ICONO_ZONA } from './iconos';

/**
 * Dónde está cada zona en las fotos de referencia, en porcentaje de la foto. Todas muestran el auto en el mismo ángulo, así
 * que casi basta un juego de puntos: el sedán es más largo y los furgones tienen el capó más corto.
 */
const EN_FOTO = { MOTOR: [28, 44], REFRIGERACION: [22, 61], ELECTRICO: [44, 43], CABINA: [48, 24], FRENOS: [54, 74], NEUMATICOS: [86, 66] };
const EN_SEDAN = { ...EN_FOTO, FRENOS: [57, 75], NEUMATICOS: [89, 67] };
const EN_FURGON = { ...EN_FOTO, MOTOR: [23, 42], ELECTRICO: [36, 42], CABINA: [38, 22], FRENOS: [49, 76], NEUMATICOS: [83, 68] };

function lugar(auto, zona) {
  const forma = bodyKindFromCarroceria(auto?.carroceria);
  const enSilueta = () => { const p = posicionZona(zona, forma); return [(p.x / 240) * 100, (p.y / 110) * 100]; };
  const [x, y] = !resolveMediaUrl(auto?.imagenUrl) || forma === 'moto' ? enSilueta() : ({ van: EN_FURGON, sedan: EN_SEDAN }[forma] || EN_FOTO)[zona];
  return { left: `${x}%`, top: `${y}%` };
}

/** El auto con un punto que late sobre cada zona trabajada. `marcas`: [{ zona, tono }], con tono 'verde' (cambiada) o 'rojo' (falta). */
export default function AutoConMarcas({ auto, marcas = [], className = '' }) {
  return (
    <span className={`mt-marcas ${className}`}>
      <span className="mt-marcas-auto">
        <FotoAuto auto={auto} alt="" perezosa={false} />
        {marcas.map(({ zona, tono = 'verde' }) => {
          const Icono = ICONO_ZONA[zona];
          return <i key={zona} className={`mt-marca es-${tono}`} style={lugar(auto, zona)} title={ZONAS[zona].nombre}><Icono size={16} aria-hidden="true" /></i>;
        })}
      </span>
    </span>
  );
}
