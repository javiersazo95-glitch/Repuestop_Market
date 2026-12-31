import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Banknote, Bell, CalendarDays, Camera, CarFront, CircleCheck, Clock, FileSpreadsheet, FileText, Fuel, Headphones, Landmark, Lock, LockOpen, Mail, MapPin, MessageCircle, MessageCircleMore,
  Package, Pencil, Phone, Search, Star, Store, Tag, User, Wrench,
} from 'lucide-react';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { escenaDe, LIENZO, MOMENTO_QUIETO, VUELTA_MS } from '../../utils/escenasPermisos';
import { REPUESTIN_IMAGE } from '../assistant/AssistantBits';
import { sinMovimiento } from '../vista';
import '../../styles/candado-plan.css';

const COLOR = {
  blanco: '#fff', azul: '#0F4EC2', azulSuave: '#e4edff', verde: '#0e7a4b', verdeSuave: '#e0f6ea', amarillo: '#ffc629',
  amarilloSuave: '#fff6d6', tinta: '#0b1736', gris: '#52617a', linea: '#d5deeb', rojo: '#c8141b', marino: '#06307A',
};
const ICONO = {
  caja: Package, check: CircleCheck, estrella: Star, candado: Lock, abierto: LockOpen, auto: CarFront, banco: Landmark, dinero: Banknote,
  excel: FileSpreadsheet, audifonos: Headphones, persona: User, tienda: Store, lapiz: Pencil, foto: Camera, etiqueta: Tag,
  chat: MessageCircleMore, buscar: Search, reloj: Clock, telefono: Phone, whatsapp: MessageCircle, correo: Mail, calendario: CalendarDays,
  llave: Wrench, documento: FileText, campana: Bell, bencina: Fuel, lugar: MapPin,
};
const REPUESTIN = [{ transform: 'translateY(0) rotate(-3deg)' }, { transform: 'translateY(-5px) rotate(3deg)' }];

/** Los momentos de una pieza como cuadros de animación del navegador. */
const cuadrosDe = ({ en, o, dx, dy, s, ancho }) => en.map((offset, i) => ({
  offset,
  opacity: o ? o[i] : 1,
  transform: `translate(${dx ? dx[i] : 0}px, ${dy ? dy[i] : 0}px) scale(${s ? s[i] : 1}) scaleX(${ancho ? ancho[i] : 1})`,
}));

function Pieza({ pieza: p }) {
  const Icono = ICONO[p.icono];
  const estilo = {
    left: p.x, top: p.y, width: p.w, height: p.h, borderRadius: p.radio ?? 0, color: COLOR[p.color ?? 'tinta'],
    background: p.fondo && COLOR[p.fondo], border: p.borde && `1px solid ${COLOR[p.borde]}`,
    transformOrigin: p.mueve?.ancho && 'left center',
  };
  return (
    <span className="ap-pieza" style={estilo} data-mueve={p.mueve ? '' : undefined}>
      {Icono ? <Icono size={p.fondo ? p.w * 0.58 : p.w} fill={p.icono === 'estrella' ? 'currentColor' : 'none'} />
        : p.texto && <b className={p.izquierda ? 'va-izquierda' : ''} style={{ fontSize: p.tam ?? 11, lineHeight: `${(p.tam ?? 11) + 4}px`, textDecoration: p.tachado && 'line-through' }}>{p.texto}</b>}
    </span>
  );
}

/**
 * Repuestín mostrando qué hace una función del plan, en una vuelta que se repite. Se detiene cuando no está a la vista y con
 * «reducir movimiento» queda en la escena ya contada.
 */
export default function AnimacionPermiso({ animacion }) {
  const marcoRef = useRef(null);
  const [escala, setEscala] = useState(1);
  const { planes } = usePerfilPlanes('tiendas');
  const comisiones = planes.map((p) => p.comision).filter((c) => c != null).join();
  const escena = escenaDe(animacion, comisiones ? comisiones.split(',').map(Number) : []);
  const hay = Boolean(escena);

  useLayoutEffect(() => {
    const marco = marcoRef.current;
    if (!marco) return undefined;
    const medir = () => setEscala(Math.min((marco.clientWidth - 16) / LIENZO.ancho, 1.5));
    medir();
    const mide = new ResizeObserver(medir);
    mide.observe(marco);
    return () => mide.disconnect();
  }, [hay]);

  useEffect(() => {
    const marco = marcoRef.current;
    if (!marco || !marco.animate) return undefined;
    const quieto = sinMovimiento();
    const moviles = escenaDe(animacion, comisiones ? comisiones.split(',').map(Number) : []).piezas.filter((p) => p.mueve);
    const todas = [...marco.querySelectorAll('[data-mueve]')].map((el, i) => el.animate(cuadrosDe(moviles[i].mueve), { duration: VUELTA_MS, iterations: Infinity }));
    if (quieto) {
      todas.forEach((a) => { a.pause(); a.currentTime = VUELTA_MS * MOMENTO_QUIETO; });
      return () => todas.forEach((a) => a.cancel());
    }
    todas.push(marco.querySelector('.ap-repuestin').animate(REPUESTIN, { duration: 900, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
    const mira = new IntersectionObserver(([{ isIntersecting }]) => todas.forEach((a) => (isIntersecting ? a.play() : a.pause())));
    mira.observe(marco);
    return () => { mira.disconnect(); todas.forEach((a) => a.cancel()); };
  }, [animacion, comisiones, hay]);

  if (!hay) return null;
  return (
    <div className="ap" ref={marcoRef} style={{ height: LIENZO.alto * escala + 16 }} role="img" aria-label={escena.cuenta}>
      <div className="ap-lienzo" style={{ width: LIENZO.ancho, height: LIENZO.alto, transform: `scale(${escala})` }} aria-hidden="true">
        {escena.piezas.map((p, i) => <Pieza key={`${animacion}-${i}`} pieza={p} />)}
        <img className="ap-repuestin" src={REPUESTIN_IMAGE} alt="" width="72" height="72" />
      </div>
    </div>
  );
}
