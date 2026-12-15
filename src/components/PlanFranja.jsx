/**
 * Franja de «Mi plan» con datos fijos (estado, días sin mensualidad, cobro, tarjeta). No usa círculos ni
 * pasos para que no parezcan opciones seleccionables.
 */
export default function PlanFranja({ datos }) {
  const visibles = datos.filter(Boolean);
  return (
    <dl className="at-plan-caja at-plan-franja" style={{ '--datos': visibles.length }}>
      {visibles.map(({ etiqueta, valor, detalle, esContador }) => (
        <div key={etiqueta}>
          <dt>{etiqueta}</dt>
          <dd role={esContador ? 'timer' : undefined}>{valor}</dd>
          {detalle && <dd className="at-franja-detalle">{detalle}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function PlanEstado({ tono = 'bien', children }) {
  return <span className={`at-franja-estado ${tono}`}>{children}</span>;
}
