import React from 'react';
import { Gauge, TriangleAlert } from 'lucide-react';
import { KM_ANUAL_REFERENCIA, kmPorAnio } from '../../utils/garage/compra';
import { fechaCorta } from '../../utils/garage/documentacion';
import { formatKm } from '../../utils/garage/garage';
import { bajadasKm, correccionesKm, fuenteKm, graficoKm, LEYENDA_KM, MARGEN, puntosUnicos, textoBajada, X_KM } from '../../utils/garage/km-grafico';

const ANCHO = 640;
const ALTO = 220;

/** La línea del kilometraje: punto lleno = verificado por un tercero; una bajada va en rojo. El mismo dibujo del informe. */
function Grafico({ lecturas }) {
  const { puntos, lineas, anios } = graficoKm(lecturas, ANCHO, ALTO);
  const ultimo = puntos[puntos.length - 1];
  const resumen = `Gráfico del kilometraje: ${puntos.length} lecturas, de ${formatKm(puntos[0].lectura.km)} a ${formatKm(ultimo.lectura.km)}.`;
  return (
    <figure className="ga-km-grafico">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={resumen}>
        {lineas.map((l) => <g key={l.texto}><line x1={MARGEN.izq} x2={ANCHO - MARGEN.der} y1={l.y} y2={l.y} className="es-guia" /><text x={X_KM} y={l.y + 4} textAnchor="end">{l.texto}</text></g>)}
        {anios.map((a) => <g key={`${a.x}-${a.texto}`}>{a.corte != null && <line x1={a.corte} x2={a.corte} y1={MARGEN.arriba} y2={ALTO - MARGEN.abajo} className="es-guia es-corte" />}{a.texto && <text x={a.x} y={ALTO - 6} textAnchor="middle">{a.texto}</text>}</g>)}
        {puntos.slice(1).map((p, i) => <line key={`l${i}`} x1={puntos[i].x} y1={puntos[i].y} x2={p.x} y2={p.y} className={`es-tramo ${p.bajo ? 'es-bajo' : ''}`} />)}
        {puntos.map((p) => <circle key={`${p.lectura.fecha}-${p.lectura.km}`} cx={p.x} cy={p.y} r="5" className={`es-punto ${p.bajo ? 'es-bajo' : ''} ${p.verificado ? 'es-lleno' : ''}`}><title>{`${fechaCorta(p.lectura.fecha)}: ${formatKm(p.lectura.km)} (${fuenteKm(p.lectura.fuente)})`}</title></circle>)}
        <text x={ultimo.x} y={ultimo.y - 11} textAnchor={puntos.length > 1 && ultimo.x > ANCHO / 2 + 40 ? 'end' : 'middle'} className="es-ultimo">{formatKm(ultimo.lectura.km)}</text>
      </svg>
      <figcaption><span><i className="es-lleno" aria-hidden="true" /> {LEYENDA_KM.verificado}</span><span><i aria-hidden="true" /> {LEYENDA_KM.propio}</span></figcaption>
    </figure>
  );
}

/** Historial del kilometraje de un auto ajeno: gráfico (o tabla con una lectura), uso al año, correcciones y bajadas sospechosas. */
export default function Kilometraje({ ficha }) {
  const lecturas = ficha.compra?.lecturasKm ?? [];
  const anual = kmPorAnio(ficha);
  const bajadas = bajadasKm(lecturas);
  return (
    <section className="vp-caja ga-km">
      <header><h3><Gauge size={20} aria-hidden="true" /> Historial de kilometraje</h3></header>
      {puntosUnicos(lecturas).length > 1 ? <Grafico lecturas={lecturas} />
        : lecturas.length ? <ul className="ga-km-lecturas">{lecturas.slice(-8).map((l) => <li key={`${l.fecha}-${l.km}`}><span>{fechaCorta(l.fecha)}</span><strong>{formatKm(l.km)}</strong><small>{fuenteKm(l.fuente)}</small></li>)}</ul>
          : <p className="ga-apoyo">Aún no hay lecturas del odómetro registradas.</p>}
      {anual != null && <p className="ga-apoyo">Recorre unos <strong>{formatKm(anual)}</strong> al año (un auto promedio, {formatKm(KM_ANUAL_REFERENCIA)}).</p>}
      {correccionesKm(ficha.registros).map((c) => <p key={c} className="ga-apoyo">{c}</p>)}
      {bajadas.map((b) => <p key={`${b.desde.fecha}-${b.hasta.fecha}`} className="ga-km-alerta" role="note"><TriangleAlert size={18} aria-hidden="true" /><span><strong>{textoBajada(b)}:</strong> posible error o adulteración. Pide una explicación.</span></p>)}
    </section>
  );
}
