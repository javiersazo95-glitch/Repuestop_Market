import React, { useState } from 'react';
import { AlertCircle, CalendarClock, Check, ChevronDown, CircleSlash, Flag, ListChecks, Loader2, Plus, RotateCcw, X } from 'lucide-react';
import {
  agregarPaso, estadoDelAvance, horaDeAvance, marcarPaso, notaDeFase, omitirFase, quitarPaso, reabrirFase, terminarFase, TOPE_AVANCE,
} from '../../utils/avanceTrabajo';
import { Anillo, Aviso } from '../vista';
import { iconoFase } from './iconosFases';
import { cuandoEs } from './TarjetaTrabajo';
import '../../styles/avance-trabajo.css';

const GUARDADO = {
  nuevo: [null, 'Aún sin empezar: tu cliente lo verá al marcar el primer paso'],
  pendiente: [Loader2, 'Guardando…'],
  guardando: [Loader2, 'Guardando…'],
  guardado: [Check, 'Guardado · tu cliente lo ve en su Garage'],
  error: [AlertCircle, 'No se guardó'],
};

function Fase({ fase, numero, actual, abierta, onAbrir, cambiar, avance, dueno, soloLectura, puedeMarcar, ahora }) {
  const [nuevo, setNuevo] = useState('');
  const Icono = iconoFase(fase.id);
  const hechos = fase.pasos.filter((p) => p.hecho).length;
  const meta = fase.omitida ? 'No aplica a este auto' : fase.completada ? `Lista · ${horaDeAvance(fase.completadaEn, ahora) || 'recién'}` : actual && puedeMarcar ? `En curso · ${hechos} de ${fase.pasos.length} pasos` : `${fase.pasos.length} ${fase.pasos.length === 1 ? 'paso' : 'pasos'}`;
  const agregar = (event) => {
    event.preventDefault();
    const siguiente = agregarPaso(avance, fase.id, nuevo);
    if (siguiente) { cambiar(siguiente); setNuevo(''); }
  };
  const id = `av-fase-${fase.id}`;
  return (
    <li className={`av-fase ${fase.completada ? 'is-hecha' : ''} ${actual ? 'is-actual' : ''} ${fase.omitida ? 'is-omitida' : ''}`}>
      <button type="button" className="av-fase-cabeza" aria-expanded={abierta} aria-controls={id} onClick={onAbrir}>
        <i aria-hidden="true">{fase.completada ? <Check size={20} strokeWidth={3} /> : fase.omitida ? <CircleSlash size={19} /> : <Icono size={20} />}</i>
        <span><small>Fase {numero}</small><strong>{fase.nombre}</strong><em>{meta}</em></span>
        <ChevronDown size={20} className="av-fase-flecha" aria-hidden="true" />
      </button>
      {abierta && (
        <div className="av-fase-cuerpo" id={id}>
          {!fase.omitida && (
            <ul className="av-pasos">
              {fase.pasos.map((p, i) => (
                <li key={p.texto}>
                  <label className={`av-paso ${p.hecho ? 'is-hecho' : ''}`}>
                    <input type="checkbox" checked={p.hecho} disabled={soloLectura || !puedeMarcar} onChange={(e) => cambiar(marcarPaso(avance, fase.id, i, e.target.checked))} />
                    <i aria-hidden="true">{p.hecho && <Check size={15} strokeWidth={3.5} />}</i>
                    <span>{p.texto}</span>
                    {p.hecho && p.hechoEn && <small>{horaDeAvance(p.hechoEn, ahora)}</small>}
                  </label>
                  {p.propio && !soloLectura && <button type="button" className="av-quitar" onClick={() => cambiar(quitarPaso(avance, fase.id, i))} aria-label={`Quitar el paso «${p.texto}»`}><X size={16} aria-hidden="true" /></button>}
                </li>
              ))}
            </ul>
          )}
          {!fase.omitida && !soloLectura && fase.pasos.length < TOPE_AVANCE.pasos && (
            <form className="av-agregar" onSubmit={agregar}>
              <input value={nuevo} onChange={(e) => setNuevo(e.target.value)} maxLength={TOPE_AVANCE.paso} placeholder="Agrega un paso, por ejemplo «Cambié el filtro de aire»" aria-label={`Agregar un paso a ${fase.nombre}`} />
              <button type="submit" className="vp-boton is-suave" disabled={!nuevo.trim()}><Plus size={17} aria-hidden="true" /> Agregar</button>
            </form>
          )}
          {!fase.omitida && (soloLectura ? fase.nota && <p className="av-linea-nota">{fase.nota}</p> : (
            <label className="av-nota">
              <span>Nota para {dueno} <small>Opcional · la lee en su Garage</small></span>
              <textarea rows={2} value={fase.nota} maxLength={TOPE_AVANCE.nota} onChange={(e) => cambiar(notaDeFase(avance, fase.id, e.target.value))} placeholder="Ej: Las pastillas estaban gastadas hasta el metal." />
            </label>
          ))}
          {!soloLectura && (
            <div className="av-fase-acciones">
              {puedeMarcar && !fase.omitida && !fase.completada && <button type="button" className="vp-boton is-verde" onClick={() => cambiar(terminarFase(avance, fase.id))}><Check size={17} aria-hidden="true" /> Fase lista</button>}
              {fase.completada && <button type="button" className="vp-boton is-suave" onClick={() => cambiar(reabrirFase(avance, fase.id))}><RotateCcw size={17} aria-hidden="true" /> Volver a abrirla</button>}
              <button type="button" className="vp-enlace" onClick={() => cambiar(omitirFase(avance, fase.id, !fase.omitida))}>{fase.omitida ? 'Sí aplica a este auto' : 'Esta fase no aplica'}</button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * La checklist del trabajo por fases en la mesa de trabajo: el taller marca cada paso a medida que avanza y su cliente lo
 * sigue en el Garage. `soloLectura`: el trabajo ya se cerró.
 */
export default function SeccionFases({ cita, auto, avance, estado, error, cambiar, reintentar, soloLectura, puedeMarcar = true, al, ahora }) {
  const { total, hechas, actual, indice, listo, porcentaje, empezado } = estadoDelAvance(avance);
  const [abierta, setAbierta] = useState(() => actual?.id || null);
  const dueno = cita.customerName?.split(' ')[0] || 'tu cliente';
  const alCambiar = (nuevo) => {
    if (!nuevo) return;
    const antes = estadoDelAvance(avance).actual?.id;
    const despues = estadoDelAvance(nuevo).actual?.id;
    if (antes && despues !== antes && abierta === antes) setAbierta(despues || null);
    cambiar(nuevo);
  };
  const [IconoGuardado, guardado] = GUARDADO[estado] || GUARDADO.guardado;
  // Sin nada marcado, el cliente todavía no ve el avance: se dice tal cual.
  const textoGuardado = estado === 'guardado' && !empezado ? 'Guardado · tu cliente lo verá cuando marques el primer paso' : guardado;
  return (
    <section className="av" aria-label="Fases del trabajo">
      <div className="vp-caja av-resumen">
        <Anillo valor={porcentaje} tamano={74} color={listo ? '#12945a' : '#0F4EC2'} etiqueta={`Avance del trabajo: ${porcentaje}%`} />
        <div>
          <h3>{listo ? 'Todas las fases están listas' : !puedeMarcar ? 'Prepara el trabajo' : `Fase ${indice + 1} de ${total}: ${actual?.nombre || ''}`}</h3>
          <p>{hechas} de {total} fases listas · el {auto.nombre} de {dueno}</p>
          {!soloLectura && (estado !== 'nuevo' || puedeMarcar) && (
            <p className={`av-guardado is-${estado}`} role="status">
              {IconoGuardado && <IconoGuardado size={15} className={estado === 'guardando' || estado === 'pendiente' ? 'spin-icon' : ''} aria-hidden="true" />}<span>{textoGuardado}</span>
              {estado === 'error' && <button type="button" className="vp-enlace" onClick={reintentar}>Reintentar</button>}
            </p>
          )}
        </div>
      </div>
      {estado === 'error' && error && <Aviso tono="rojo">{error}</Aviso>}
      {!puedeMarcar && !soloLectura && (
        <Aviso icono={CalendarClock} titulo={`Podrás marcar las fases cuando llegue el auto: ${cuandoEs(cita, ahora).toLowerCase()}`}>
          Mientras, deja lista la checklist: agrega tus pasos o marca las fases que no aplican. {dueno} empieza a ver el avance cuando marques el primer paso.
        </Aviso>
      )}
      {estado === 'nuevo' && puedeMarcar && !soloLectura && (
        <Aviso icono={ListChecks} titulo="Prepara el trabajo">
          Estas son las fases que te proponemos para este auto. Quita las que no aplican, suma tus propios pasos y márcalos a medida que avanzas: {dueno} verá en qué va su auto desde su Garage.
        </Aviso>
      )}
      <ol className="av-fases">
        {avance.fases.map((f, i) => (
          <Fase key={f.id} fase={f} numero={i + 1} actual={actual?.id === f.id} abierta={abierta === f.id} onAbrir={() => setAbierta(abierta === f.id ? null : f.id)}
            cambiar={alCambiar} avance={avance} dueno={dueno} soloLectura={soloLectura} puedeMarcar={puedeMarcar} ahora={ahora} />
        ))}
      </ol>
      {listo && !soloLectura && (
        <Aviso tono="verde" icono={Flag} titulo={`El ${auto.nombre} está listo`} accion={<button type="button" className="vp-boton" onClick={() => al.ir('cerrar')}>Cerrar el trabajo</button>}>
          Le avisamos a {dueno} que puede retirarlo. Cierra el trabajo para que quede en su historial.
        </Aviso>
      )}
    </section>
  );
}
