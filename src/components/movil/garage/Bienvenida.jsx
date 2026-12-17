import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAutomotora } from '../../../hooks/useAutomotora';
import { garagePath } from '../../../routes/paths';
import { formatCLP } from '../../../utils/garage/base';
import { datosAutocompletados, faltantesHistorial, OPCIONES_TIEMPO } from '../../../utils/garage/bienvenida';
import { OPCIONES_HACE, PREGUNTAS_DECLARACION, respondidas } from '../../../utils/garage/declaracion';
import { vehiculoTitulo } from '../../../utils/garage/garage';
import { useBienvenida } from '../../garage/Bienvenida';
import { conPuntos, soloDigitos } from '../../garage/comun';
import { Boton, Ico, Txt } from '../ui';
import { FormArreglo, FormDeclaracion } from './BienvenidaFormularios';
import { BoxAuto, PantallaAuto, Selector } from './piezasLlave';

const Seccion = ({ icono, titulo, cuenta, listo, children }) => <header className="al-seccion"><Ico n={icono} s={32} c="var(--p)" /><div><Txt v="h3" as="h2" w={800}>{titulo}</Txt><Txt v="label" w={500} c="muted" as="p">{children}</Txt></div>{cuenta && <Txt v="caption" w={800} className={`al-cuenta ${listo ? 'esta-lista' : ''}`}>{cuenta}</Txt>}</header>;

function Formulario({ id, detalle }) {
  const { vehiculo } = detalle;
  const { km, setKm, respuestas, setRespuestas, declaracion, setDeclaracion, filas, contestadas, terminar, ocupado, error, setError } = useBienvenida(id, detalle);
  const [arreglos, setArreglos] = useState([]);
  // Tras tocar el botón con algo sin contestar, lo que falta se marca en rojo.
  const [intento, setIntento] = useState(false);
  const datos = datosAutocompletados(vehiculo);
  const pideKm = vehiculo.kmActual == null;
  const faltan = faltantesHistorial(filas, respuestas, pideKm, km);
  const contadas = respondidas(declaracion);
  const entrar = () => {
    if (!faltan.length) { terminar(arreglos); return; }
    setIntento(true);
    setError(`Para entrar a tu Garage completa: ${faltan.join(', ')}.`);
  };
  return (
    <>
      <BoxAuto auto={vehiculo}><Txt v="label" c="inverse" className="al-estacionado"><Ico n="checkmark-circle" s={16} c="var(--bien)" /> ESTACIONADO</Txt></BoxAuto>
      <Txt v="h2" w={800} centro className="al-marino">{`¡Tu ${vehiculoTitulo(vehiculo)} ya está en el box!`}</Txt>
      <section className="al-autocompletado">
        <header><Ico n="sparkles" s={20} c="var(--p)" /><Txt v="strong" w={700} as="h3">Lo completamos con la patente</Txt><Txt v="strong" w={700} c="success">{`${datos.filter((d) => d.valor).length}/${datos.length}`}</Txt></header>
        <dl>{datos.map((d, i) => <div key={d.etiqueta} style={{ '--i': i }}><Ico n={d.valor ? 'checkmark-circle' : 'ellipse-outline'} s={20} c={d.valor ? 'var(--bien)' : 'var(--gris-luz)'} /><Txt v="caption" c="muted" as="dt">{d.etiqueta}</Txt><Txt v="caption" w={d.valor ? 700 : 400} c={d.valor ? undefined : 'subtle'} l={1} as="dd">{d.valor ?? 'No lo encontramos'}</Txt></div>)}</dl>
      </section>
      <section className="al-saluda"><img src="/garage/repuestin-saluda.webp" alt="Repuestín te saluda" /><hr /><div><Txt v="h3" as="h3" w={800} className="al-marino">Repues<b>Tín</b></Txt><Txt v="caption" as="p">Para mantener tu vehículo en óptimas condiciones, indícanos hace cuánto tiempo realizaste el último cambio o mantención de cada componente.</Txt></div></section>

      <Seccion icono="m:calendar-check-outline" titulo="Historial de mantenciones y recambios" cuenta={`${contestadas}/${filas.length}`} listo={contestadas === filas.length}>Obligatorio: elige hace cuánto cambiaste cada ítem. Si no lo sabes, elige «No me acuerdo».</Seccion>
      {pideKm && <div className={`al-fila es-km ${intento && !Number(soloDigitos(km)) ? 'le-falta' : ''}`}><i><Ico n="m:speedometer" s={24} /></i><div><span><Txt v="caption" w={700}>Kilometraje actual</Txt><Txt v="overline" w={500} c="muted">Obligatorio. Con él calculo frenos y neumáticos.</Txt></span><input inputMode="numeric" aria-label="Kilometraje del tablero" placeholder="Ej. 54200" maxLength={9} value={km} onChange={(e) => setKm(conPuntos(e.target.value))} /></div></div>}
      <ul className="al-filas">{filas.map((f) => { const falta = intento && !respuestas[f.clave]; return <li key={f.clave} className={`al-fila ${falta ? 'le-falta' : ''}`}><i><Ico n={`m:${f.icono}`} s={24} /></i><div><span><Txt v="caption" w={700}>{f.titulo}</Txt><Txt v="overline" w={500} c="muted">{f.detalle}</Txt></span><Selector etiqueta={f.titulo} opciones={OPCIONES_TIEMPO} valor={respuestas[f.clave] ?? ''} mal={falta} onCambiar={(v) => setRespuestas({ ...respuestas, [f.clave]: v })} /></div></li>; })}</ul>

      <Seccion icono="m:wrench-clock" titulo="Arreglos que le has hecho" cuenta={arreglos.length > 0 && String(arreglos.length)}>Opcional: reparaciones fuera de las mantenciones (embrague, caja, motor, pintura…). Quedan en tu historial y Repuestín las considera para avisarte lo que viene.</Seccion>
      {arreglos.map((a, i) => <div key={`${a.titulo}-${i}`} className="al-arreglo"><i><Ico n="m:wrench-outline" s={24} /></i><span><Txt v="caption" w={700} l={1}>{a.titulo}</Txt><Txt v="overline" w={500} c="muted" l={2}>{[`Hace ${OPCIONES_HACE.find((o) => o.value === String(a.meses))?.label ?? ''}`, a.costo && formatCLP(a.costo), a.detalle].filter(Boolean).join(' · ')}</Txt></span><button type="button" className="al-icono" aria-label={`Quitar ${a.titulo}`} onClick={() => setArreglos(arreglos.filter((x) => x !== a))}><Ico n="close" s={20} c="var(--gris)" /></button></div>)}
      <div className="al-form"><FormArreglo texto={arreglos.length ? 'Agregar otro arreglo' : 'Agregar arreglo'} onAgregar={(a) => setArreglos([...arreglos, a])} /></div>

      <Seccion icono="m:star-circle-outline" titulo="Lo que sabes de tu vehículo" cuenta={`${contadas}/${PREGUNTAS_DECLARACION.length}`} listo={contadas === PREGUNTAS_DECLARACION.length}>Opcional: completa la historia de tu vehículo. Repuestín la usa para orientarte en los próximos arreglos y queda lista para tu informe, por si algún día lo necesitas. Tú decides quién ve tu Garage.</Seccion>
      <FormDeclaracion valor={declaracion} onCambiar={setDeclaracion} />
      {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
      <Boton ancho alto="lg" tipo={faltan.length ? 'tonal' : 'primario'} iconoFin="arrow-forward" cargando={ocupado} className="al-entrar" onClick={entrar}>{faltan.length ? `Completa ${faltan.length} ${faltan.length === 1 ? 'campo' : 'campos'} para entrar` : 'Actualizar mi plan preventivo'}</Boton>
    </>
  );
}

/** Lo primero tras agregar un auto: lo que trajo la patente y lo que el dueño sabe de él (`app/garage/bienvenida.tsx`). */
export default function Bienvenida({ id }) {
  const { esAutomotora } = useAutomotora();
  if (id && esAutomotora) return <Navigate to={garagePath(id)} replace />;
  return <PantallaAuto id={id} titulo="¡Bienvenido a tu Garage!" volver={id ? garagePath(id) : undefined}>{(detalle) => <Formulario id={id} detalle={detalle} />}</PantallaAuto>;
}
