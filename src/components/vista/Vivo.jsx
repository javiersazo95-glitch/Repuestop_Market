import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '../../styles/vivo.css';

export const sinMovimiento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Una cifra que sube hasta su valor al aparecer. `formato` la escribe ("1.200", "$8,5 M"). */
export function CifraViva({ valor, formato = (n) => n.toLocaleString('es-CL') }) {
  const meta = Number(valor) || 0;
  const [n, setN] = useState(() => (sinMovimiento() ? meta : 0));
  const desde = useRef(n);
  useEffect(() => {
    if (sinMovimiento()) { setN(meta); return undefined; }
    const inicio = performance.now();
    const base = desde.current;
    let cuadro;
    const paso = (ahora) => {
      const t = Math.min(1, (ahora - inicio) / 700);
      const actual = Math.round(base + (meta - base) * (1 - (1 - t) ** 3));
      desde.current = actual;
      setN(actual);
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [meta]);
  return <span aria-label={formato(meta)}><span aria-hidden="true">{formato(n)}</span></span>;
}

/** Anillo de 0 a 100 que se llena (la salud de un auto, el avance de algo). Sin valor, gris y con «?». */
export function Anillo({ valor, color = '#12945a', tamano = 84, texto, etiqueta }) {
  const radio = 42;
  const largo = 2 * Math.PI * radio;
  const parte = valor == null ? 0 : Math.max(0, Math.min(100, valor)) / 100;
  return (
    <span className="vivo-anillo" style={{ width: tamano, height: tamano, '--c': color }} role="img" aria-label={etiqueta || (valor == null ? 'Sin datos' : `${valor} de 100`)}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={radio} />
        <circle className="es-valor" cx="50" cy="50" r={radio} strokeDasharray={`${largo * parte} ${largo}`} style={{ '--largo': largo }} />
      </svg>
      <b>{valor == null ? '?' : valor}</b>
      {texto && <small>{texto}</small>}
    </span>
  );
}

/** Barra que se llena. `valor` de 0 a 100; sin valor, rayada. */
export function BarraVida({ valor, color = '#12945a', etiqueta }) {
  const sinDato = valor == null;
  return (
    <span className={`vivo-barra ${sinDato ? 'sin-dato' : ''}`} role="img" aria-label={etiqueta || (sinDato ? 'Sin datos' : `Le queda ${valor}% de vida`)}>
      {!sinDato && <i style={{ width: `${Math.max(3, Math.min(100, valor))}%`, background: color }} />}
    </span>
  );
}

const COLORES = ['#ffd43b', '#0F4EC2', '#d6161d', '#12945a', '#8f1d35', '#2f9bff'];

/** Una celebración corta y sobria. Se quita sola; sin movimiento no se muestra. Cambia `clave` para repetirla. */
export function Confeti({ clave }) {
  const [vivo, setVivo] = useState(false);
  useEffect(() => {
    if (!clave || sinMovimiento()) return undefined;
    setVivo(true);
    const fin = setTimeout(() => setVivo(false), 2200);
    return () => clearTimeout(fin);
  }, [clave]);
  if (!vivo) return null;
  return createPortal(
    <div className="vivo-confeti" aria-hidden="true" key={clave}>
      {Array.from({ length: 44 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: COLORES[i % COLORES.length], '--caida': `${1.3 + ((i * 13) % 8) / 10}s`, '--giro': `${(i % 2 ? 1 : -1) * (260 + (i * 29) % 320)}deg`, '--lado': `${((i * 17) % 90) - 45}px`, animationDelay: `${((i * 7) % 5) / 12}s` }} />
      ))}
    </div>,
    document.body,
  );
}

/** Inclina la tarjeta hacia el cursor. Se usa como `<div {...useInclinar()}>`; en táctil o sin movimiento no hace nada. */
export function useInclinar(grados = 4) {
  return {
    onPointerMove: (event) => {
      if (event.pointerType !== 'mouse' || sinMovimiento()) return;
      const caja = event.currentTarget.getBoundingClientRect();
      const x = (event.clientX - caja.left) / caja.width - 0.5;
      const y = (event.clientY - caja.top) / caja.height - 0.5;
      event.currentTarget.style.transform = `perspective(900px) rotateX(${-y * grados}deg) rotateY(${x * grados}deg) translateY(-3px)`;
    },
    onPointerLeave: (event) => { event.currentTarget.style.transform = ''; },
  };
}
