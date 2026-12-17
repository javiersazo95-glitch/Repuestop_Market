import React, { useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CircleDashed, PartyPopper } from 'lucide-react';
import { garagePath } from '../../routes/paths';
import { crearRegistro, guardarDeclaracion, marcarMantencion, registrarKilometraje } from '../../services/garageApi';
import { cambiosDelHistorial, datosAutocompletados, historialDisponible, marcarHistorialCompleto, OPCIONES_TIEMPO } from '../../utils/garage/bienvenida';
import { DECLARACION_VACIA, hayDeclaracion } from '../../utils/garage/declaracion';
import { vehiculoTitulo } from '../../utils/garage/garage';
import { ORDEN_ZONAS, piezaDe, ZONAS } from '../../utils/garage/piezas';
import { useAutomotora } from '../../hooks/useAutomotora';
import { Aviso, Confeti } from '../vista';
import { AutoNoEsta, conPuntos, MarcoAuto, Opciones, soloDigitos, useAccion, useRefrescar } from './comun';
import { Preguntas } from './Declaracion';
import { fechaHaceMeses } from './Hojas';
import { ICONO_ZONA, iconoPieza } from './iconos';
import FotoAuto from './FotoAuto';

/** Lo que se pregunta al estacionar un auto y cómo se guarda todo al final. */
export function useBienvenida(id, { mantenciones }) {
  const ir = useNavigate();
  const refrescar = useRefrescar();
  const [km, setKm] = useState('');
  const [respuestas, setRespuestas] = useState({});
  const [declaracion, setDeclaracion] = useState(DECLARACION_VACIA);
  const { ocupado, error, correr, setError } = useAccion();
  const filas = useMemo(() => historialDisponible(mantenciones), [mantenciones]);
  // Si un paso posterior falla y se reintenta, los arreglos ya guardados no se repiten.
  const arreglosGuardados = useRef(new WeakSet());

  /** `arreglos`: los que se anotaron además de las mantenciones (`ArregloNuevo`). */
  const terminar = (arreglos = []) => correr(async () => {
    if (soloDigitos(km)) await registrarKilometraje(id, Number(soloDigitos(km)));
    for (const { codigo, meses } of cambiosDelHistorial(respuestas, filas)) await marcarMantencion(id, codigo, { ultimaFecha: fechaHaceMeses(meses) });
    for (const a of arreglos) {
      if (arreglosGuardados.current.has(a)) continue;
      await crearRegistro(id, { tipo: 'REPARACION', titulo: a.titulo, detalle: a.detalle || null, costo: a.costo, fecha: fechaHaceMeses(a.meses) });
      arreglosGuardados.current.add(a);
    }
    if (hayDeclaracion(declaracion)) await guardarDeclaracion(id, declaracion);
    await marcarHistorialCompleto(id);
    await refrescar(id);
    ir(garagePath(id), { replace: true });
  });
  return { km, setKm, respuestas, setRespuestas, declaracion, setDeclaracion, filas, contestadas: filas.filter((f) => respuestas[f.clave]).length, terminar, ocupado, error, setError };
}

function Pasos({ id, detalle }) {
  const ir = useNavigate();
  const { vehiculo } = detalle;
  const [paso, setPaso] = useState(0);
  const { km, setKm, respuestas, setRespuestas, declaracion, setDeclaracion, filas, contestadas, terminar, ocupado, error } = useBienvenida(id, detalle);
  const zonas = ORDEN_ZONAS.map((z) => ({ z, filas: filas.filter((f) => piezaDe(f.clave).zona === z) })).filter((g) => g.filas.length);
  const datos = datosAutocompletados(vehiculo);
  const PASOS = ['Tu auto', 'Kilometraje', 'Sus piezas', 'Su historia'];

  const seguir = () => { if (paso === PASOS.length - 1) terminar(); else { setPaso(paso + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); } };

  return (
    <div className="ga-bienvenida">
      <ol className="ga-camino" aria-label={`Paso ${paso + 1} de ${PASOS.length}`}>{PASOS.map((p, i) => <li key={p} className={i < paso ? 'is-hecho' : i === paso ? 'is-actual' : ''} aria-current={i === paso ? 'step' : undefined}><i>{i < paso ? <Check size={15} aria-hidden="true" /> : i + 1}</i>{p}</li>)}</ol>
      <section className="vp-caja ga-paso" key={paso}>
        {paso === 0 && (
          <>
            <Confeti clave="bienvenida" />
            <div className="ga-recien"><FotoAuto auto={vehiculo} cubrir={false} alt={vehiculoTitulo(vehiculo)} perezosa={false} /><span><PartyPopper size={18} aria-hidden="true" /> Ya está en tu Garage</span></div>
            <h3>Esto lo completamos con la patente</h3>
            <dl className="ga-detectados">{datos.map((d, i) => <div key={d.etiqueta} style={{ '--i': i }} className={d.valor ? '' : 'sin-valor'}>{d.valor ? <Check size={18} aria-hidden="true" /> : <CircleDashed size={18} aria-hidden="true" />}<dt>{d.etiqueta}</dt><dd>{d.valor || 'No lo encontramos'}</dd></div>)}</dl>
          </>
        )}
        {paso === 1 && (
          <>
            <h3>¿Cuántos kilómetros marca el tablero?</h3>
            <label className="vp-campo"><span className="vp-solo-lector">Kilometraje</span><span className="ga-odometro"><input inputMode="numeric" value={km} onChange={(e) => setKm(conPuntos(e.target.value))} placeholder={vehiculo.kmActual ? Math.round(vehiculo.kmActual).toLocaleString('es-CL') : '45.000'} /><b>km</b></span>
              <small>{vehiculo.kmActual != null ? 'Ya tenemos uno de su revisión técnica. Si cambió, escríbelo.' : 'Con esto calculamos cuándo le toca cada cosa.'}</small></label>
          </>
        )}
        {paso === 2 && (
          <>
            <header className="vp-subtitulo"><h3>¿Hace cuánto le cambiaron esto?</h3><small>{contestadas} de {filas.length}</small></header>
            <p className="ga-apoyo">Responde lo que sepas. Si no te acuerdas, salta esa pieza.</p>
            {zonas.map(({ z, filas: suyas }) => {
              const Zona = ICONO_ZONA[z];
              return (
                <details key={z} className="ga-zona-preguntas" open={z === zonas[0].z}>
                  <summary><Zona size={20} aria-hidden="true" /> {ZONAS[z].nombre}<em>{suyas.filter((f) => respuestas[f.clave]).length}/{suyas.length}</em></summary>
                  {suyas.map((f) => { const Icono = iconoPieza(f.clave); return <div key={f.clave} className="ga-zona-pregunta"><p><Icono size={19} aria-hidden="true" /><strong>{f.titulo}</strong><small>{f.detalle}</small></p><Opciones titulo={f.titulo} opciones={OPCIONES_TIEMPO.map((o) => ({ label: o.label, valor: o.value }))} valor={respuestas[f.clave]} onCambiar={(v) => setRespuestas({ ...respuestas, [f.clave]: v })} /></div>; })}
                </details>
              );
            })}
          </>
        )}
        {paso === 3 && (
          <>
            <h3>Cuéntanos su historia <small className="ga-apoyo">(si quieres)</small></h3>
            <p className="ga-apoyo">Un auto con historia clara vale más. Puedes cambiarlo cuando quieras.</p>
            <Preguntas valor={declaracion} onCambiar={setDeclaracion} />
          </>
        )}
        {error && <Aviso tono="rojo">{error}</Aviso>}
        <footer className="ga-paso-pie">
          {paso > 0 ? <button type="button" className="vp-boton is-suave" onClick={() => setPaso(paso - 1)} disabled={ocupado}><ArrowLeft size={18} aria-hidden="true" /> Atrás</button> : <button type="button" className="vp-enlace" onClick={() => ir(garagePath(id))}>Lo hago después</button>}
          <button type="button" className="vp-boton" onClick={seguir} disabled={ocupado}>{ocupado ? 'Guardando…' : paso === PASOS.length - 1 ? 'Entrar a mi Garage' : 'Seguir'} {!ocupado && <ArrowRight size={18} aria-hidden="true" />}</button>
        </footer>
      </section>
    </div>
  );
}

export default function Bienvenida({ id }) {
  const { esAutomotora } = useAutomotora();
  if (!id) return <AutoNoEsta />;
  if (esAutomotora) return <Navigate to={garagePath(id)} replace />;
  return (
    <MarcoAuto id={id} vista="bienvenida" icono={PartyPopper} titulo="Conozcamos tu auto" bajada="Cuatro pasos cortos. Después nosotros nos acordamos de todo."
      consejo={({ vehiculo }) => ({ texto: `¡Qué buen ${vehiculoTitulo(vehiculo)}! Cuéntame un par de cosas y te aviso antes de que algo falle.` })}>
      {(detalle) => <Pasos id={id} detalle={detalle} />}
    </MarcoAuto>
  );
}
