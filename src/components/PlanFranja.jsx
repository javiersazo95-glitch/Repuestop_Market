/**
 * Franja de «Mi plan» con tres datos fijos: estado, tiempo sin mensualidad y primera mensualidad.
 * No usa círculos ni pasos para que no parezcan opciones seleccionables.
 */
export default function PlanFranja({ estado, tono = 'bien', etiqueta = 'Sin mensualidad', valor, esContador = false, monto, detalle }) {
  return (
    <dl className="at-plan-caja at-plan-franja">
      <div>
        <dt>Estado</dt>
        <dd><span className={`at-franja-estado ${tono}`}>{estado}</span></dd>
      </div>
      <div>
        <dt>{etiqueta}</dt>
        <dd role={esContador ? 'timer' : undefined}>{valor}</dd>
      </div>
      <div>
        <dt>Primera mensualidad</dt>
        <dd>{monto}</dd>
        <dd className="at-franja-detalle">{detalle}</dd>
      </div>
    </dl>
  );
}
