import React from 'react';
import { montoCLP } from '../../utils/activacionTienda';
import RepuestinDice from './RepuestinDice';

/** Una opción por plan a la venta, según su tope: «Hasta 5.000», «Hasta 20.000», «Más de 20.000». */
function opcionesDe(planes, campo) {
  const enVenta = planes.filter((p) => p.disponible);
  return enVenta.map((plan, i) => {
    const tope = Number(plan.beneficios?.[campo]);
    const anterior = Number(enVenta[i - 1]?.beneficios?.[campo]);
    const texto = i > 0 && i === enVenta.length - 1 && anterior
      ? `Más de ${anterior.toLocaleString('es-CL')}`
      : tope ? `Hasta ${tope.toLocaleString('es-CL')}` : null;
    return texto && { codigo: plan.codigo, texto };
  }).filter(Boolean);
}

/** Cupón de la rebaja de lanzamiento, con lo que informa el servidor. */
function Cupon({ lanzamiento, quienes }) {
  const { descuento, meses, cupo } = lanzamiento;
  return (
    <p className="pl-cupon">
      <small>Lanzamiento</small>
      <strong>{montoCLP(descuento)} menos</strong>
      <b>{meses > 1 ? `cada mes, durante ${meses} meses` : 'en tu primer mes'}</b>
      {cupo > 0 && <span>{quienes(cupo)}</span>}
    </p>
  );
}

/** Repuestín ayuda a elegir: pregunta cuánto quiere publicar y comenta el plan que se está mirando. */
export default function PlanesAsesor({ planes, vista, texto, elegido, lanzamiento, onElegir }) {
  const opciones = opcionesDe(planes, vista.tope);
  return (
    <div className={`pl-asesor ${lanzamiento ? 'con-cupon' : ''}`}>
      <RepuestinDice texto={texto} size={116} anuncia>
        {opciones.length > 1 && (
          <div className="pl-opciones" role="group" aria-label={`Cuántos ${vista.unidad} quieres publicar`}>
            {opciones.map((o) => (
              <button key={o.codigo} type="button" aria-pressed={o.codigo === elegido} onClick={() => onElegir(o.codigo)}>{o.texto}</button>
            ))}
          </div>
        )}
      </RepuestinDice>
      {lanzamiento && <Cupon lanzamiento={lanzamiento} quienes={vista.quienes} />}
    </div>
  );
}
