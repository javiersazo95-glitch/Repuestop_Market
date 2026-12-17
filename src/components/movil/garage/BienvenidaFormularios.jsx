import React, { useState } from 'react';
import { ARREGLOS_COMUNES, MAX_MODIFICACIONES, MAX_NOTAS, OPCIONES_HACE, PREGUNTAS_DECLARACION, validarArreglo } from '../../../utils/garage/declaracion';
import { soloDigitos } from '../../garage/comun';
import { Boton, Campo, Ico, Txt } from '../ui';

/* Iconos que llegan desde las utilidades, para el generador de `iconosApp.js`: 'm:account-multiple-outline' 'm:air-filter' 'm:car-battery' 'm:car-brake-alert' 'm:car-brake-fluid-level' 'm:car-clutch' 'm:car-emergency' 'm:car-key' 'm:car-shift-pattern' 'm:car-wrench' 'm:coolant-temperature' 'm:disc' 'm:engine-off-outline' 'm:engine-outline' 'm:fan' 'm:filter-outline' 'm:flash-outline' 'm:garage-variant' 'm:key-outline' 'm:lightning-bolt-outline' 'm:oil' 'm:radiator' 'm:receipt-text-outline' 'm:shield-check-outline' 'm:smoke' 'm:snowflake' 'm:spray' 'm:steering' 'm:storefront-outline' 'm:tire' 'm:tune-variant' 'm:water-pump' 'm:wrench-outline' */

/** Cómo se ve la respuesta elegida según lo que dice del cuidado del auto. */
const ELEGIDA = { bien: ['success', 'checkmark-circle'], ojo: ['warning', 'alert-circle'], neutro: ['primary', 'checkmark-circle'] };

/** Un arreglo hecho al auto: qué fue (con los más comunes a un toque), hace cuánto y, si quiere, cuánto costó y dónde (`FormArreglo`). */
export function FormArreglo({ onAgregar, texto }) {
  const VACIO = { titulo: '', meses: '', costo: '', detalle: '' };
  const [a, setA] = useState(VACIO);
  const [error, setError] = useState('');
  const [comunes, setComunes] = useState(false);
  const poner = (campo) => (e) => setA({ ...a, [campo]: e.target.value });
  const comun = ARREGLOS_COMUNES.find((x) => x.titulo === a.titulo);
  const agregar = (e) => {
    e.preventDefault();
    const problema = validarArreglo(a);
    setError(problema || '');
    if (problema) return;
    onAgregar({ titulo: a.titulo.trim(), meses: Number(a.meses), costo: Number(a.costo) || null, detalle: a.detalle.trim() });
    setA(VACIO);
  };
  return (
    <form className="al-arreglo-form" onSubmit={agregar}>
      <button type="button" className="al-comunes" aria-expanded={comunes} onClick={() => setComunes((v) => !v)}><i className={comun ? `es-${comun.color}` : ''}><Ico n={comun ? `m:${comun.icono}` : 'm:toolbox-outline'} s={20} /></i><span><Txt v="caption" w={700}>{comun ? comun.titulo : 'Arreglos frecuentes'}</Txt><Txt v="label" w={500} c="muted">{comun ? 'Toca para cambiarlo' : 'Elige uno o escríbelo abajo'}</Txt></span><Ico n={comunes ? 'chevron-up' : 'chevron-down'} s={20} c="var(--p)" /></button>
      {comunes && <div className="al-mosaicos" role="group" aria-label="Arreglos frecuentes">{ARREGLOS_COMUNES.map((x) => <button key={x.titulo} type="button" className={`es-${x.color}`} aria-pressed={x.titulo === a.titulo} onClick={() => { const sel = x.titulo === a.titulo; setA({ ...a, titulo: sel ? '' : x.titulo }); if (!sel) setComunes(false); }}><i><Ico n={`m:${x.icono}`} s={16} /></i><Txt v="label" l={2}>{x.titulo}</Txt></button>)}</div>}
      <Campo etiqueta="¿Qué se arregló?"><input value={a.titulo} onChange={poner('titulo')} maxLength={120} placeholder="Ej. embrague, caja de cambios, radiador" /></Campo>
      <div className="al-mitades">
        <Campo etiqueta="¿Hace cuánto?"><select value={a.meses} onChange={poner('meses')}><option value="" disabled>Elegir</option>{OPCIONES_HACE.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Campo>
        <Campo etiqueta="Costo" opcional><input inputMode="numeric" placeholder="$" maxLength={13} value={a.costo && `$${Number(a.costo).toLocaleString('es-CL')}`} onChange={(e) => setA({ ...a, costo: soloDigitos(e.target.value) })} /></Campo>
      </div>
      <Campo etiqueta="Dónde y qué se hizo" opcional><textarea value={a.detalle} onChange={poner('detalle')} maxLength={500} rows={2} placeholder="Ej. taller Los Aromos, kit de embrague completo" /></Campo>
      {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
      <Boton type="submit" tipo="tonal" ancho icono="add">{texto}</Boton>
    </form>
  );
}

/** Las preguntas de la historia del auto, como desplegables: al elegir se cierra y se abre la siguiente sin contestar (`DeclaracionFormulario`). */
export function FormDeclaracion({ valor, onCambiar }) {
  const [abierta, setAbierta] = useState(null);
  const elegir = (p, opcion) => {
    const nuevo = { ...valor, [p.campo]: valor[p.campo] === opcion ? null : opcion };
    onCambiar(nuevo);
    if (nuevo[p.campo] == null) return;
    setAbierta(PREGUNTAS_DECLARACION.slice(PREGUNTAS_DECLARACION.indexOf(p) + 1).find((x) => nuevo[x.campo] == null)?.campo ?? null);
  };
  return (
    <>
      <ul className="al-preguntas">
        {PREGUNTAS_DECLARACION.map((p) => {
          const opcion = p.opciones.find((o) => o.valor === valor[p.campo]);
          const es = abierta === p.campo;
          return (
            <li key={p.campo} className={`es-${p.color} ${es ? 'esta-abierta' : ''}`}>
              <button type="button" aria-expanded={es} onClick={() => setAbierta(es ? null : p.campo)}><i><Ico n={`m:${p.icono}`} s={20} /></i><span><Txt v="caption" w={700} l={2}>{p.titulo}</Txt>{opcion ? <Txt v="label" c={ELEGIDA[opcion.tono][0]} className="al-respuesta"><Ico n={ELEGIDA[opcion.tono][1]} s={16} /> {opcion.label}</Txt> : <Txt v="label" w={500} c="subtle">Toca para responder</Txt>}</span><Ico n={es ? 'chevron-up' : 'chevron-down'} s={20} /></button>
              {es && <div role="group" aria-label={p.titulo}>{p.opciones.map((o) => { const sel = o === opcion; return <button key={o.valor} type="button" aria-pressed={sel} className={sel ? `al-elegida es-${o.tono}` : ''} onClick={() => elegir(p, o.valor)}><Ico n={sel ? ELEGIDA[o.tono][1] : 'ellipse-outline'} s={20} /><Txt v="caption" w={sel ? 700 : 500}>{o.label}</Txt></button>; })}</div>}
            </li>
          );
        })}
      </ul>
      <Campo etiqueta="Modificaciones" opcional><textarea rows={2} value={valor.modificaciones || ''} maxLength={MAX_MODIFICACIONES} onChange={(e) => onCambiar({ ...valor, modificaciones: e.target.value || null })} placeholder="Ej. llantas aro 17, láminas de seguridad, gancho de arrastre" /></Campo>
      <Campo etiqueta="Algo más que quieras dejar anotado" opcional><textarea rows={2} value={valor.notas || ''} maxLength={MAX_NOTAS} onChange={(e) => onCambiar({ ...valor, notas: e.target.value || null })} placeholder="Ej. cambié el embrague en la agencia y tengo la factura" /></Campo>
    </>
  );
}
