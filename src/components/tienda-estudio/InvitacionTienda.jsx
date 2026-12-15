import React, { useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { FALTANTES, SECCIONES } from '../../utils/estudioTienda';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { ProgressRing } from '../assistant/visibility/VisibilityParts';
import '../../styles/tienda-invitacion.css';

const DURA_SALIDA = 220;
// Las que caben en una fila.
const A_LA_VISTA = 6;

/**
 * Repuestín invita a la tienda a terminar de personalizarse, sobre su portada. Al pasar por una sección cuenta para qué
 * sirve y al tocarla la abre; el botón sigue en la que quedó.
 */
export default function InvitacionTienda({ avance, onAbrir, onCerrar, onNoMostrarMas }) {
  const { estados, faltan, sigue, quedoEn, porcentaje } = avance;
  const [mirando, setMirando] = useState(null);
  const [saliendo, setSaliendo] = useState(false);
  // Primero la que sigue y lo que falta; si sobra espacio, lo que ya está.
  const visibles = [sigue, ...faltan, ...Object.keys(FALTANTES).filter((id) => estados[id] === 'listo')];
  const elegidas = [...new Set(visibles)].slice(0, A_LA_VISTA);
  const secciones = SECCIONES.filter(({ id }) => elegidas.includes(id));
  const nombre = (id) => SECCIONES.find((s) => s.id === id).titulo;
  const sinEmpezar = SECCIONES.filter(({ id, grupo }) => grupo === 'diseno' && FALTANTES[id]).every(({ id }) => estados[id] !== 'listo');

  const titulo = sinEmpezar
    ? '¡Tu tienda merece lucirse!'
    : faltan.length === 1 ? '¡Te falta solo una sección!' : `${porcentaje < 50 ? '¡Buen comienzo!' : '¡Vas muy bien!'} Te faltan ${faltan.length} secciones`;
  const texto = mirando
    ? estados[mirando] === 'listo' ? `«${nombre(mirando)}» ya está lista. Tócala si quieres cambiarla.` : FALTANTES[mirando][0]
    : sinEmpezar
      ? 'Todavía está como recién creada. La dejamos lista juntos, paso a paso, y tus compradores lo van a notar.'
      : `${quedoEn ? 'Quedaste en' : 'Sigue con'} «${nombre(sigue)}». ${FALTANTES[sigue][0]}`;

  const salir = (despues) => {
    setSaliendo(true);
    setTimeout(despues, DURA_SALIDA);
  };
  // La luz de la tarjeta sigue al puntero.
  const alumbrar = (evento) => {
    const caja = evento.currentTarget.getBoundingClientRect();
    evento.currentTarget.style.setProperty('--x', `${evento.clientX - caja.left}px`);
    evento.currentTarget.style.setProperty('--y', `${evento.clientY - caja.top}px`);
  };

  return (
    <section className={`it ${saliendo ? 'is-saliendo' : ''}`} aria-label="Repuestín te invita a personalizar tu tienda" onPointerMove={alumbrar}>
      <span className="it-cara" aria-hidden="true"><RepuestinAvatar size={104} /></span>
      <div className="it-texto">
        <strong>{titulo}</strong>
        <p key={mirando || 'inicio'}>{texto}</p>
      </div>
      <div className="it-secciones" role="group" aria-label="Secciones de tu tienda" onPointerLeave={() => setMirando(null)}>
        {secciones.map(({ id, titulo: etiqueta, Icono, tono }, i) => (
          <button key={id} type="button" className={`is-${estados[id]} ${id === sigue ? 'is-sigue' : ''}`} style={{ '--tono': tono, '--i': i }}
            aria-label={`${etiqueta}: ${estados[id] === 'listo' ? 'lista' : 'por completar'}`}
            onPointerEnter={() => setMirando(id)} onFocus={() => setMirando(id)} onBlur={() => setMirando(null)} onClick={() => onAbrir(id)}>
            <i><Icono size={20} aria-hidden="true" />{estados[id] === 'listo' && <Check className="it-lista" size={13} strokeWidth={3.5} aria-hidden="true" />}</i>
            <small>{etiqueta}</small>
          </button>
        ))}
      </div>
      <div className="it-accion">
        <ProgressRing value={porcentaje} size={64} stroke={7} color="#ffd43b" label="Tienda lista" />
        <div>
          <button type="button" className="it-seguir" onClick={() => onAbrir(sigue)}>
            {sinEmpezar ? 'Empezar ahora' : `Seguir con ${nombre(sigue)}`} <ArrowRight size={18} aria-hidden="true" />
          </button>
          <button type="button" className="it-nunca" onClick={() => salir(onNoMostrarMas)}>No mostrar más</button>
        </div>
      </div>
      <button type="button" className="it-cerrar" onClick={() => salir(onCerrar)} aria-label="Cerrar por ahora" title="Cerrar por ahora"><X size={18} /></button>
    </section>
  );
}
