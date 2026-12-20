import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Box, CarFront, Hand, Layers } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { bodyKindFromCarroceria, estadoLabel, estadoTone } from '../../utils/garage/garage';
import { TONO } from '../../utils/garage/base';
import { encuadre, limitarPitch, modeloDe, normalizarAngulo, parecidoAFoto, pathsPorProfundidad, proyector, VISTAS } from '../../utils/garage/modelo3d';
import { sinMovimiento } from '../vista';
import { ICONO_ZONA } from './iconos';

const GIRO_POR_PX = 0.011;
const GIRO_TECLA = 0.18;
const PROPORCION_FOTO = 515 / 262;
const BOTONES = [['tresCuartos', '3/4', Box], ['lado', 'Lado', CarFront], ['frente', 'Frente', ArrowDownToLine], ['atras', 'Atrás', ArrowUpFromLine], ['arriba', 'Arriba', Layers]];

/** El piso: dos anillos y sus rayos. */
function piso(r) {
  const aristas = [];
  const punto = (a, rr) => [Math.cos(a) * rr, 0, Math.sin(a) * rr];
  for (const rr of [r, r * 0.62]) for (let i = 0; i < 36; i++) aristas.push([punto((i / 36) * Math.PI * 2, rr), punto(((i + 1) / 36) * Math.PI * 2, rr)]);
  for (let i = 0; i < 8; i++) aristas.push([punto((i / 8) * Math.PI * 2, r * 0.62), punto((i / 8) * Math.PI * 2, r)]);
  return aristas;
}

/**
 * El auto en alambre, girable con el mouse, el dedo o las flechas del teclado. Cada zona es un botón con el color de su
 * estado (`rotulos` cambia cómo se leen esos estados). Cerca del ángulo 3/4 se trasluce la foto del auto.
 */
export default function Auto3D({ auto, zonas, zona, onZona, rotulos }) {
  const caja = useRef(null);
  const [tamano, setTamano] = useState(null);
  const [camara, setCamaraEstado] = useState(() => (sinMovimiento() ? VISTAS.tresCuartos : { yaw: -0.5, pitch: 0.18 }));
  const [activa, setActiva] = useState('tresCuartos');
  const [movido, setMovido] = useState(false);
  const [agarrado, setAgarrado] = useState(false);
  const cam = useRef(camara);
  const cuadro = useRef(0);
  const arrastre = useRef(null);
  const foto = resolveMediaUrl(auto.imagenUrl);
  const [fotoRota, setFotoRota] = useState(false);
  const modelo = modeloDe(bodyKindFromCarroceria(auto.carroceria));

  const setCamara = useCallback((c) => { cam.current = c; setCamaraEstado(c); }, []);
  const irA = useCallback((destino, ms = 650) => {
    cancelAnimationFrame(cuadro.current);
    if (sinMovimiento()) { setCamara(destino); return; }
    const desde = cam.current;
    const dYaw = normalizarAngulo(destino.yaw - desde.yaw);
    const inicio = performance.now();
    const paso = (ahora) => {
      const t = Math.min(1, (ahora - inicio) / ms);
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

  const girar = (dYaw, dPitch) => { cancelAnimationFrame(cuadro.current); setActiva(null); setMovido(true); setCamara({ yaw: cam.current.yaw + dYaw, pitch: limitarPitch(cam.current.pitch + dPitch) }); };
  const alBajar = (e) => {
    if (e.button || e.target.closest('button')) return;
    cancelAnimationFrame(cuadro.current);
    arrastre.current = { x: e.clientX, y: e.clientY, cam: cam.current, vx: 0, antes: e.clientX };
    setAgarrado(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const alMover = (e) => {
    const a = arrastre.current;
    if (!a) return;
    a.vx = e.clientX - a.antes;
    a.antes = e.clientX;
    setActiva(null);
    setMovido(true);
    setCamara({ yaw: a.cam.yaw - (e.clientX - a.x) * GIRO_POR_PX, pitch: limitarPitch(a.cam.pitch + (e.pointerType === 'touch' ? 0 : (e.clientY - a.y) * GIRO_POR_PX)) });
  };
  const alSoltar = () => {
    const a = arrastre.current;
    arrastre.current = null;
    setAgarrado(false);
    if (!a || sinMovimiento()) return;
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
    if (e.target !== e.currentTarget) return;
    const giro = { ArrowLeft: [GIRO_TECLA, 0], ArrowRight: [-GIRO_TECLA, 0], ArrowUp: [0, GIRO_TECLA], ArrowDown: [0, -GIRO_TECLA] }[e.key];
    if (giro) { e.preventDefault(); girar(...giro); }
  };

  const suelo = useMemo(() => piso(modelo.radio * 0.95), [modelo]);
  const dibujo = useMemo(() => {
    if (!tamano?.ancho) return null;
    const p = proyector(modelo, camara, tamano.ancho, tamano.alto);
    return { p, piso: pathsPorProfundidad(suelo, p, 1)[0], cuerpo: pathsPorProfundidad(modelo.cuerpo, p, 3), interior: pathsPorProfundidad(modelo.interior, p, 2), caja: encuadre(modelo, p) };
  }, [tamano, modelo, camara, suelo]);
  const seVe = parecidoAFoto(camara);

  return (
    <div className="ga-3d">
      <div ref={caja} className={`ga-3d-escena ${agarrado ? 'is-agarrado' : ''}`} tabIndex={0} role="group" aria-label="El auto por dentro. Gíralo con las flechas del teclado y elige una zona."
        onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} onKeyDown={alTeclear}>
        {dibujo && (
          <>
            {foto && !fotoRota && seVe > 0 && (
              <img className="ga-3d-foto" src={foto} alt="" draggable={false} referrerPolicy="no-referrer" onError={() => setFotoRota(true)}
                style={{ width: dibujo.caja.ancho * 1.08, left: dibujo.caja.x - dibujo.caja.ancho * 0.04, top: dibujo.caja.y + dibujo.caja.alto * 1.05 - (dibujo.caja.ancho * 1.08) / PROPORCION_FOTO, opacity: seVe * 0.55 }} />
            )}
            <svg width={tamano.ancho} height={tamano.alto} aria-hidden="true">
              <path className="es-piso" d={dibujo.piso} />
              {dibujo.cuerpo.map((d, i) => <path key={`b${i}`} className="es-brillo" d={d} strokeOpacity={0.08 + i * 0.06} />)}
              {dibujo.cuerpo.map((d, i) => <path key={`c${i}`} className="es-cuerpo" d={d} strokeOpacity={0.3 + i * 0.32} />)}
              {dibujo.interior.map((d, i) => <path key={`i${i}`} className="es-interior" d={d} strokeOpacity={0.35 + i * 0.4} />)}
            </svg>
            <i className="ga-3d-barrido" aria-hidden="true" />
            {zonas.map((z) => {
              const q = dibujo.p(modelo.zonas[z.zona.id]);
              const Icono = ICONO_ZONA[z.zona.id];
              const elegida = zona === z.zona.id;
              return (
                <button key={z.zona.id} type="button" className={`ga-3d-zona es-${TONO[estadoTone(z.estado)]} ${elegida ? 'is-elegida' : ''}`} aria-pressed={elegida} aria-label={`${z.zona.nombre}: ${rotulos?.[z.estado] || estadoLabel(z.estado)}`}
                  style={{ transform: `translate(${q.x - 24}px, ${q.y - 24}px)`, zIndex: elegida ? 9 : q.z < 0 ? 2 : 4, opacity: q.z < 0 && !elegida ? 0.62 : 1 }} onClick={() => onZona(z.zona.id)}>
                  <i><Icono size={17} aria-hidden="true" /></i><span>{z.zona.nombre}</span>
                </button>
              );
            })}
          </>
        )}
        {!movido && <span className="ga-3d-pista" aria-hidden="true"><Hand size={16} /> Arrastra para girarlo</span>}
      </div>
      <div className="ga-3d-vistas" role="group" aria-label="Ver el auto desde">
        {BOTONES.map(([id, texto, Icono]) => <button key={id} type="button" aria-pressed={activa === id} onClick={() => { setActiva(id); setMovido(true); irA(VISTAS[id]); }}><Icono size={17} aria-hidden="true" /> {texto}</button>)}
      </div>
    </div>
  );
}
