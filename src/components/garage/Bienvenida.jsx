import React, { useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CircleDashed, PartyPopper, Plus, Wrench, X } from 'lucide-react';
import { garagePath } from '../../routes/paths';
import { crearRegistro, guardarDeclaracion, marcarMantencion, registrarKilometraje } from '../../services/garageApi';
import { formatCLP } from '../../utils/garage/base';
import { cambiosDelHistorial, datosAutocompletados, faltantesHistorial, historialDisponible, marcarHistorialCompleto, OPCIONES_TIEMPO } from '../../utils/garage/bienvenida';
import { ARREGLOS_COMUNES, DECLARACION_VACIA, hayDeclaracion, OPCIONES_HACE, validarArreglo } from '../../utils/garage/declaracion';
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

/** Un arreglo hecho fuera de las mantenciones (embrague, caja, pintura…): opcional, queda en el historial al terminar. */
function FormArreglo({ onAgregar }) {
  const VACIO = { titulo: '', meses: '', costo: '', detalle: '' };
  const [d, setD] = useState(VACIO);
  const [falta, setFalta] = useState('');
  const poner = (cambio) => { setD({ ...d, ...cambio }); setFalta(''); };
  const agregar = () => {
    const problema = validarArreglo(d);
    if (problema) { setFalta(problema); return; }
    onAgregar({ titulo: d.titulo.trim(), meses: Number(d.meses), costo: Number(soloDigitos(d.costo)) || null, detalle: d.detalle.trim() });
    setD(VACIO);
  };
  return (
    <div className="ga-formulario ga-arreglo-nuevo">
      <div className="ga-chips" role="group" aria-label="Arreglos frecuentes">{ARREGLOS_COMUNES.map((x) => <button key={x.titulo} type="button" className="vp-chip" aria-pressed={d.titulo === x.titulo} onClick={() => poner({ titulo: d.titulo === x.titulo ? '' : x.titulo })}>{x.titulo}</button>)}</div>
      <label className="vp-campo"><span>¿Qué se arregló?</span><input value={d.titulo} maxLength={120} placeholder="Ej. embrague, caja de cambios, radiador" onChange={(e) => poner({ titulo: e.target.value })} /></label>
      <div><p className="ga-rotulo">¿Hace cuánto?</p><Opciones titulo="Hace cuánto" columnas="tres" opciones={OPCIONES_HACE.map((o) => ({ label: o.label, valor: o.value }))} valor={d.meses} onCambiar={(v) => poner({ meses: v })} /></div>
      <label className="vp-campo"><span>Costo (opcional)</span><input inputMode="numeric" value={d.costo && `$${d.costo}`} maxLength={13} placeholder="$" onChange={(e) => poner({ costo: conPuntos(e.target.value) })} /></label>
      <label className="vp-campo"><span>Dónde y qué se hizo (opcional)</span><textarea rows={2} value={d.detalle} maxLength={500} placeholder="Ej. taller Los Aromos, kit de embrague completo" onChange={(e) => poner({ detalle: e.target.value })} /></label>
      {falta && <p className="ga-falta" role="alert">{falta}</p>}
      <button type="button" className="vp-boton is-suave" onClick={agregar}><Plus size={18} aria-hidden="true" /> Guardar arreglo</button>
    </div>
  );
}

function Pasos({ id, detalle }) {
  const { vehiculo } = detalle;
  const [paso, setPaso] = useState(0);
  const { km, setKm, respuestas, setRespuestas, declaracion, setDeclaracion, filas, contestadas, terminar, ocupado, error, setError } = useBienvenida(id, detalle);
  const [arreglos, setArreglos] = useState([]);
  const [nuevoArreglo, setNuevoArreglo] = useState(false);
  // Tras tocar «Seguir» con algo sin contestar, lo que falta se marca en rojo.
  const [intento, setIntento] = useState(false);
  const zonas = ORDEN_ZONAS.map((z) => ({ z, filas: filas.filter((f) => piezaDe(f.clave).zona === z) })).filter((g) => g.filas.length);
  const datos = datosAutocompletados(vehiculo);
  const pideKm = vehiculo.kmActual == null;
  const PASOS = ['Tu auto', 'Kilometraje', 'Sus piezas', 'Su historia'];
  // Como en el celular: el kilometraje (si la patente no lo trajo) y cada pieza son obligatorios; vale «No me acuerdo».
  const faltanAhora = paso === 1 ? faltantesHistorial([], respuestas, pideKm, km) : paso === 2 ? faltantesHistorial(filas, respuestas, false, km) : [];

  const seguir = () => {
    if (faltanAhora.length) { setIntento(true); setError(`Para seguir completa: ${faltanAhora.join(', ')}.`); return; }
    setIntento(false);
    setError('');
    if (paso === PASOS.length - 1) terminar(arreglos); else { setPaso(paso + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };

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
            <label className={`vp-campo ${intento && faltanAhora.length ? 'ga-le-falta' : ''}`}><span className="vp-solo-lector">Kilometraje{pideKm ? ' (obligatorio)' : ''}</span><span className="ga-odometro"><input inputMode="numeric" value={km} aria-invalid={intento && faltanAhora.length > 0} onChange={(e) => setKm(conPuntos(e.target.value))} placeholder={vehiculo.kmActual ? Math.round(vehiculo.kmActual).toLocaleString('es-CL') : '45.000'} /><b>km</b></span>
              <small>{vehiculo.kmActual != null ? 'Ya tenemos uno de su revisión técnica. Si cambió, escríbelo.' : 'Obligatorio: con él calculamos cuándo le toca cada cosa, como frenos y neumáticos.'}</small></label>
          </>
        )}
        {paso === 2 && (
          <>
            <header className="vp-subtitulo"><h3>¿Hace cuánto le cambiaron esto?</h3><small>{contestadas} de {filas.length}</small></header>
            <p className="ga-apoyo">Obligatorio: elige hace cuánto cambiaste cada pieza. Si no lo sabes, elige «No me acuerdo».</p>
            {zonas.map(({ z, filas: suyas }) => {
              const Zona = ICONO_ZONA[z];
              const faltanZona = suyas.filter((f) => !respuestas[f.clave]).length;
              return (
                <details key={z} className={`ga-zona-preguntas ${intento && faltanZona ? 'ga-le-falta' : ''}`} open={z === zonas[0].z || (intento && faltanZona > 0) || undefined}>
                  <summary><Zona size={20} aria-hidden="true" /> {ZONAS[z].nombre}<em>{suyas.length - faltanZona}/{suyas.length}</em></summary>
                  {suyas.map((f) => { const Icono = iconoPieza(f.clave); const falta = intento && !respuestas[f.clave]; return <div key={f.clave} className={`ga-zona-pregunta ${falta ? 'ga-le-falta' : ''}`}><p><Icono size={19} aria-hidden="true" /><strong>{f.titulo}</strong><small>{falta ? 'Falta contestar' : f.detalle}</small></p><Opciones titulo={f.titulo} opciones={OPCIONES_TIEMPO.map((o) => ({ label: o.label, valor: o.value }))} valor={respuestas[f.clave]} mal={falta} onCambiar={(v) => setRespuestas({ ...respuestas, [f.clave]: v })} /></div>; })}
                </details>
              );
            })}
          </>
        )}
        {paso === 3 && (
          <>
            <h3>Arreglos que le has hecho <small className="ga-apoyo">(si quieres)</small></h3>
            <p className="ga-apoyo">Reparaciones fuera de las mantenciones (embrague, caja, motor, pintura…). Quedan en tu historial y Repuestín las considera para avisarte lo que viene.</p>
            {arreglos.length > 0 && <ul className="ga-arreglos-nuevos">{arreglos.map((a, i) => <li key={`${a.titulo}-${i}`}><Wrench size={20} aria-hidden="true" /><span><strong>{a.titulo}</strong><small>{[`Hace ${OPCIONES_HACE.find((o) => o.value === String(a.meses))?.label ?? ''}`, a.costo && formatCLP(a.costo), a.detalle].filter(Boolean).join(' · ')}</small></span><button type="button" className="ga-quitar" aria-label={`Quitar ${a.titulo}`} onClick={() => setArreglos(arreglos.filter((x) => x !== a))}><X size={18} aria-hidden="true" /></button></li>)}</ul>}
            {nuevoArreglo ? <FormArreglo onAgregar={(a) => { setArreglos([...arreglos, a]); setNuevoArreglo(false); }} /> : <button type="button" className="vp-boton is-suave ga-agregar-arreglo" onClick={() => setNuevoArreglo(true)}><Plus size={18} aria-hidden="true" /> {arreglos.length ? 'Agregar otro arreglo' : 'Agregar arreglo'}</button>}
            <h3>Cuéntanos su historia <small className="ga-apoyo">(si quieres)</small></h3>
            <p className="ga-apoyo">Un auto con historia clara vale más. Puedes cambiarlo cuando quieras.</p>
            <Preguntas valor={declaracion} onCambiar={setDeclaracion} />
          </>
        )}
        {error && <Aviso tono="rojo">{error}</Aviso>}
        <footer className="ga-paso-pie">
          {paso > 0 ? <button type="button" className="vp-boton is-suave" onClick={() => { setPaso(paso - 1); setIntento(false); setError(''); }} disabled={ocupado}><ArrowLeft size={18} aria-hidden="true" /> Atrás</button> : <span />}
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
    <MarcoAuto id={id} vista="bienvenida" icono={PartyPopper} titulo="Conozcamos tu auto" bajada="Cuatro pasos cortos y obligatorios. Después nosotros nos acordamos de todo."
      consejo={({ vehiculo }) => ({ texto: `¡Qué buen ${vehiculoTitulo(vehiculo)}! Cuéntame un par de cosas y te aviso antes de que algo falle.` })}>
      {(detalle) => <Pasos id={id} detalle={detalle} />}
    </MarcoAuto>
  );
}
