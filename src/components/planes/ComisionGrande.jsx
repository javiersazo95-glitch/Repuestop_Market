import React from 'react';
import '../../styles/candado-plan.css';

/** La comisión de un plan de tienda, siempre a la vista: es lo que más cambia lo que gana por cada venta. Sin el dato del servidor no se muestra; 0 es «0 %». */
export default function ComisionGrande({ porcentaje, chica = false, detalle = 'Solo pagas cuando vendes.' }) {
  if (porcentaje == null) return null;
  return (
    <p className={`cg ${chica ? 'es-chica' : ''}`}>
      <strong>{Number(porcentaje).toLocaleString('es-CL')} %</strong>
      <span><b>de comisión + IVA por venta</b>{!chica && detalle && <small>{detalle}</small>}</span>
    </p>
  );
}
