import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveMediaUrl } from '../../../services/api';
import { bodyKindFromCarroceria, estadoLabel } from '../../../utils/garage/garage';
import { encuadre, limitarPitch, modeloDe, normalizarAngulo, parecidoAFoto, pathsPorProfundidad, proyector, VISTAS } from '../../../utils/garage/modelo3d';
import { vidaUtil } from '../../../utils/garage/piezas';
import { sinMovimiento } from '../../vista';
import { Ico, Txt } from '../ui';
import { iconoPieza } from './repuestosPieza';

const GIRO_POR_PX = 0.011;
const GIRO_TECLA = 0.18;
const PROPORCION_FOTO = 515 / 262;
const RADIO = 54;
const PIEZA = 34;
const BOTONES = [['tresCuartos', '3/4', 'cube-outline'], ['lado', 'Lado', 'car-sport-outline'], ['frente', 'Frente', 'arrow-down-circle-outline'], ['atras', 'Atrás', 'arrow-up-circle-outline'], ['arriba', 'Arriba', 'layers-outline']];

export const colorEstado = (estado) => ({ OK: 'var(--bien)', PRONTO: 'var(--ojo)', TOCA: 'var(--mal)', VENCIDO: 'var(--mal)' }[estado] || 'var(--borde-osc)');

/** El piso: dos anillos y sus rayos. */
function piso(r) {
  const punto = (a, rr) => [Math.cos(a) * rr, 0, Math.sin(a) * rr];
  const vuelta = (i, n) => (i / n) * Math.PI * 2;
  return [
    ...[r, r * 0.62].flatMap((rr) => Array.from({ length: 36 }, (_, i) => [punto(vuelta(i, 36), rr), punto(vuelta(i + 1, 36), rr)])),
    ...Array.from({ length: 8 }, (_, i) => [punto(vuelta(i, 8), r * 0.62), punto(vuelta(i, 8), r)]),
  ];
}

/** Las piezas de la zona elegida en un anillo a su alrededor, abierto hacia donde haya espacio. */
function Anillo({ zona, centro, ancho, alto, elegida, onPieza, fiesta }) {
  const n = zona.mantenciones.length;
  const abajo = centro.y < RADIO + PIEZA;
  const sesgo = centro.x < ancho * 0.25 ? 0.55 : centro.x > ancho * 0.75 ? -0.55 : 0;
  const abanico = Math.min(Math.PI * 1.1, 0.75 * Math.max(0, n - 1));
  return zona.mantenciones.map((m, i) => {
    const angulo = (abajo ? Math.PI / 2 - sesgo : -Math.PI / 2 + sesgo) + (n === 1 ? 0 : -abanico / 2 + (abanico * i) / (n - 1));
    const x = Math.max(PIEZA / 2, Math.min(ancho - PIEZA / 2, centro.x + Math.cos(angulo) * RADIO));
    const y = Math.max(PIEZA / 2, Math.min(alto - PIEZA * 1.6, centro.y + Math.sin(angulo) * RADIO));
    const vida = vidaUtil(m);
    const suya = m.codigo === elegida;
    return (
      <div key={m.codigo} className="af-burbuja" style={{ left: x - 22, top: y - 22, '--c': colorEstado(m.estado), zIndex: suya ? 12 : 11 }}>
        {fiesta?.codigo === m.codigo && <React.Fragment key={fiesta.id}><i className="af-onda" /><em className="af-premio" role="status">{fiesta.texto}</em></React.Fragment>}
        <button type="button" aria-pressed={suya} aria-label={`${m.nombre}: ${vida == null ? 'sin datos' : `${vida}% de vida útil`}`} onClick={() => onPieza(m.codigo)}><i><Ico n={iconoPieza(m)} s={16} /></i></button>
        {suya && <span aria-hidden="true"><b>{m.nombre}</b> <b>{vida == null ? '?' : `${vida}%`}</b></span>}
      </div>
    );
  });
}

/**
 * El auto en alambre, girable con el dedo, el mouse o las flechas. Cada zona es un punto con el color de su estado; la elegida abre sus piezas.
 */
export default function RayosX({ auto, zonas, zona, pieza, vistas, onZona, onPieza, fiesta }) {
  const caja = useRef(null);
  const [tamano, setTamano] = useState(null);
  const [camara, setCamaraEstado] = useState(() => (sinMovimiento() ? VISTAS.tresCuartos : { yaw: -0.35, pitch: 0.18 }));
  const [activa, setActiva] = useState('tresCuartos');
  const [movido, setMovido] = useState(false);
  const [fotoRota, setFotoRota] = useState(false);
  const cam = useRef(camara);
  const cuadro = useRef(0);
  const arrastre = useRef(null);
  const foto = resolveMediaUrl(auto.imagenUrl);
  const modelo = modeloDe(bodyKindFromCarroceria(auto.carroceria));

  const setCamara = useCallback((c) => { cam.current = c; setCamaraEstado(c); }, []);
  const irA = useCallback((destino, ms = 650) => {
    cancelAnimationFrame(cuadro.current);
    if (sinMovimiento()) { setCamara(destino); return; }
    const desde = cam.current;
    const dYaw = normalizarAngulo(destino.yaw - desde.yaw);
    const inicio = performance.now();
    const paso = (ahora) => {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / ms));
      const e = 1 - (1 - t) ** 3;
      setCamara({ yaw: desde.yaw + dYaw * e, pitch: desde.pitch + (destino.pitch - desde.pitch) * e });
      if (t < 1) cuadro.current = requestAnimationFrame(paso);
    };
    cuadro.current = requestAnimationFrame(paso);
  }, [setCamara]);

  useEffect(() => {
    const el = caja.current;
    const medir = () => setTamano({ ancho: Math.round(el.clientWidth), alto: Math.round(el.clientHeight) });
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(el);
    irA(VISTAS.tresCuartos, 1100);
    return () => { ojo.disconnect(); cancelAnimationFrame(cuadro.current); };
  }, [irA]);

  const alBajar = (e) => {
    if (e.button || e.target.closest('button')) return;
    cancelAnimationFrame(cuadro.current);
    arrastre.current = { x: e.clientX, y: e.clientY, cam: cam.current, vx: 0, antes: e.clientX };
  };
  const alMover = (e) => {
    const a = arrastre.current;
    if (!a || Math.abs(e.clientX - a.x) < 6 && !a.gira) return;
    if (!a.gira) { a.gira = true; e.currentTarget.setPointerCapture(e.pointerId); setActiva(null); setMovido(true); }
    a.vx = e.clientX - a.antes;
    a.antes = e.clientX;
    setCamara({ yaw: a.cam.yaw - (e.clientX - a.x) * GIRO_POR_PX, pitch: limitarPitch(a.cam.pitch + (e.clientY - a.y) * GIRO_POR_PX) });
  };
  const alSoltar = () => {
    const a = arrastre.current;
    arrastre.current = null;
    if (!a?.gira || sinMovimiento()) return;
    let v = -a.vx * GIRO_POR_PX;
    const paso = () => {
      v *= 0.92;
      if (Math.abs(v) < 0.0015) return;
      setCamara({ ...cam.current, yaw: cam.current.yaw + v });
      cuadro.current = requestAnimationFrame(paso);
    };
    cuadro.current = requestAnimationFrame(paso);
  };
  const alTeclear = (e) => {
    const giro = e.target === e.currentTarget && { ArrowLeft: [GIRO_TECLA, 0], ArrowRight: [-GIRO_TECLA, 0], ArrowUp: [0, GIRO_TECLA], ArrowDown: [0, -GIRO_TECLA] }[e.key];
    if (!giro) return;
    e.preventDefault();
    cancelAnimationFrame(cuadro.current);
    setActiva(null);
    setMovido(true);
    setCamara({ yaw: cam.current.yaw + giro[0], pitch: limitarPitch(cam.current.pitch + giro[1]) });
  };

  const suelo = useMemo(() => piso(modelo.radio * 0.95), [modelo]);
  const dibujo = useMemo(() => {
    if (!tamano?.ancho) return null;
    const p = proyector(modelo, camara, tamano.ancho, tamano.alto);
    return { p, piso: pathsPorProfundidad(suelo, p, 1)[0], cuerpo: pathsPorProfundidad(modelo.cuerpo, p, 3), interior: pathsPorProfundidad(modelo.interior, p, 2), caja: encuadre(modelo, p) };
  }, [tamano, modelo, camara, suelo]);
  const seVe = parecidoAFoto(camara);
  const elegida = zonas.find((z) => z.zona.id === zona);
  const fotoAncho = (dibujo?.caja.ancho || 0) * 1.08;

  return (
    <div ref={caja} className="af-escena" tabIndex={0} role="group" aria-label="El auto por dentro. Gíralo con las flechas del teclado y elige una zona."
      onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} onKeyDown={alTeclear}>
      {dibujo && (
        <>
          <svg width={tamano.ancho} height={tamano.alto} aria-hidden="true"><path d={dibujo.piso} strokeOpacity=".18" /></svg>
          {foto && !fotoRota && seVe > 0 && <img src={foto} alt="" draggable={false} referrerPolicy="no-referrer" onError={() => setFotoRota(true)} style={{ width: fotoAncho, left: dibujo.caja.x - dibujo.caja.ancho * 0.04, top: dibujo.caja.y + dibujo.caja.alto * 1.05 - fotoAncho / PROPORCION_FOTO, opacity: seVe * 0.55 }} />}
          <svg width={tamano.ancho} height={tamano.alto} aria-hidden="true">
            {dibujo.cuerpo.map((d, i) => <path key={`b${i}`} d={d} strokeWidth="5" strokeOpacity={0.08 + i * 0.06} />)}
            {dibujo.cuerpo.map((d, i) => <path key={`c${i}`} d={d} strokeWidth="1.4" strokeOpacity={0.3 + i * 0.32} />)}
            {dibujo.interior.map((d, i) => <path key={`i${i}`} className="es-interior" d={d} strokeOpacity={0.35 + i * 0.4} />)}
          </svg>
          <i className="af-barrido" style={{ '--alto': `${tamano.alto}px` }} />
          {zonas.map((z) => {
            const q = dibujo.p(modelo.zonas[z.zona.id]);
            const suya = zona === z.zona.id;
            const estado = suya ? 'es-activa' : zona ? 'esta-apagada' : q.z < 0 ? 'esta-atras' : '';
            return (
              <button key={z.zona.id} type="button" className={`af-zona ${estado} ${q.z < 0 ? 'queda-atras' : ''}`} aria-pressed={suya} aria-label={`${z.zona.nombre}: ${estadoLabel(z.estado)}. Ver sus piezas`} onClick={() => onZona(z.zona.id)}
                style={{ left: q.x - 22, top: q.y - 22, zIndex: suya ? 9 : q.z < 0 ? 2 : 4, '--c': colorEstado(z.estado) }}>
                {['TOCA', 'VENCIDO'].includes(z.estado) && <i className="af-pulso" />}<b><Ico n={z.zona.icono} s={16} /></b>{!vistas.includes(z.zona.id) && !suya && <em />}
              </button>
            );
          })}
          {elegida && <Anillo key={zona} zona={elegida} centro={dibujo.p(modelo.zonas[zona])} ancho={tamano.ancho} alto={tamano.alto} elegida={pieza} onPieza={onPieza} fiesta={fiesta} />}
          {!movido && <span className="af-pista" aria-hidden="true"><Ico n="hand-left-outline" s={16} /><Txt v="label">Arrastra para girar</Txt></span>}
          <div className="af-vistas" role="group" aria-label="Ver el auto desde">{BOTONES.map(([id, texto, icono]) => <button key={id} type="button" aria-pressed={activa === id} onClick={() => { setActiva(id); irA(VISTAS[id]); }}><Ico n={icono} s={12} />{texto}</button>)}</div>
        </>
      )}
    </div>
  );
}
