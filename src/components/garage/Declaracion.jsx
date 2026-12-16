import React, { useState } from 'react';
import { guardarDeclaracion } from '../../services/garageApi';
import { DECLARACION_VACIA, filasDeclaracion, MAX_MODIFICACIONES, MAX_NOTAS, PREGUNTAS_DECLARACION, respondidas } from '../../utils/garage/declaracion';
import { Aviso, HojaVista } from '../vista';
import { Opciones, useAccion, useRefrescar } from './comun';
import { ICONO_DECLARADO } from './iconos';

const TONO = { bien: 'verde', ojo: 'ambar', neutro: 'gris' };

export function Preguntas({ valor, onCambiar }) {
  return (
    <div className="ga-preguntas">
      {PREGUNTAS_DECLARACION.map((p) => {
        const Icono = ICONO_DECLARADO[p.campo];
        return <div key={p.campo}><p><Icono size={20} aria-hidden="true" /><strong>{p.titulo}</strong></p><Opciones titulo={p.titulo} opciones={p.opciones} valor={valor[p.campo]} onCambiar={(v) => onCambiar({ ...valor, [p.campo]: valor[p.campo] === v ? null : v })} /></div>;
      })}
      <label className="vp-campo"><span>¿Le cambiaste algo al auto?</span><input value={valor.modificaciones || ''} maxLength={MAX_MODIFICACIONES} placeholder="Llantas, radio, suspensión…" onChange={(e) => onCambiar({ ...valor, modificaciones: e.target.value || null })} /></label>
      <label className="vp-campo"><span>Algo más que quieras contar</span><textarea value={valor.notas || ''} maxLength={MAX_NOTAS} onChange={(e) => onCambiar({ ...valor, notas: e.target.value || null })} /></label>
    </div>
  );
}

/** Lo contestado, con su color: ayuda a quien piensa comprarlo. */
export function LoDeclarado({ declaracion }) {
  const filas = filasDeclaracion(declaracion);
  return (
    <>
      <ul className="ga-declarado">{filas.map((f) => { const Icono = ICONO_DECLARADO[f.campo]; return <li key={f.campo} className={`is-${TONO[f.tono]}`}><i><Icono size={18} aria-hidden="true" /></i><span><small>{f.rotulo}</small><strong>{f.valor}</strong></span></li>; })}</ul>
      {declaracion?.notas && <p className="ga-apoyo">«{declaracion.notas}»</p>}
    </>
  );
}

export function HojaDeclaracion({ id, declaracion, onCerrar }) {
  const refrescar = useRefrescar();
  const [valor, setValor] = useState({ ...DECLARACION_VACIA, ...declaracion });
  const { ocupado, error, correr } = useAccion();
  return (
    <HojaVista ancha titulo="La historia de tu auto" bajada={`${respondidas(valor)} de ${PREGUNTAS_DECLARACION.length} respuestas. Todo es opcional.`} fijo={ocupado} onCerrar={onCerrar}
      pie={<><button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Cancelar</button><button type="button" className="vp-boton" disabled={ocupado} onClick={() => correr(async () => { await guardarDeclaracion(id, valor); await refrescar(id); onCerrar(); })}>{ocupado ? 'Guardando…' : 'Guardar'}</button></>}>
      {error && <Aviso tono="rojo">{error}</Aviso>}
      <Preguntas valor={valor} onCambiar={setValor} />
    </HojaVista>
  );
}
