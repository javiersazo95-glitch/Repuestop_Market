import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gauge, Plus, Wrench } from 'lucide-react';
import { useAutomotora } from '../../hooks/useAutomotora';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { garagePath, profilePath, ROUTES } from '../../routes/paths';
import { actualizarGarageVehiculo, agregarAlGarage, marcarMantencion, quitarDelGarage, registrarKilometraje } from '../../services/garageApi';
import { formatKm, hoyISO, vehiculoTitulo } from '../../utils/garage/garage';
import { MAX_VEHICULOS_GARAGE } from '../../utils/garage/limites';
import { isValidPlate, normalizePlate, sanitizePlateInput } from '../../utils/vehicleLookup';
import ConfirmDialog from '../ConfirmDialog';
import Contador from '../planes/Contador';
import { Aviso, HojaVista } from '../vista';
import { conPuntos, Opciones, soloDigitos, useAccion, useRefrescar } from './comun';

/** Fecha de «hace N meses» sin pasarse al mes siguiente. */
export function fechaHaceMeses(meses, ahora = new Date()) {
  if (meses <= 0) return hoyISO(ahora);
  const d = new Date(ahora.getFullYear(), ahora.getMonth() - meses, 1);
  d.setDate(Math.min(ahora.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return hoyISO(d);
}

const Pie = ({ texto, ocupado, onCerrar, form, deshabilitado }) => (
  <>
    <button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Cancelar</button>
    <button type="submit" form={form} className="vp-boton" disabled={ocupado || deshabilitado}>{ocupado ? 'Guardando…' : texto}</button>
  </>
);

/** El campo de la patente, escrito como una placa. */
export function CampoPatente({ valor, onCambiar, error, autoFocus, etiqueta = 'Patente' }) {
  return (
    <label className="vp-campo ga-campo-patente">
      <span>{etiqueta}</span>
      <span className="ga-placa-campo"><i aria-hidden="true">CHILE</i><input value={valor} onChange={(e) => onCambiar(sanitizePlateInput(e.target.value))} placeholder="ABCD12" autoCapitalize="characters" autoComplete="off" spellCheck="false" maxLength={8} aria-invalid={Boolean(error)} data-autofocus={autoFocus || undefined} /></span>
      {error ? <small className="is-mal" role="alert">{error}</small> : <small>Sin puntos ni guiones, como sale en el auto.</small>}
    </label>
  );
}

export const AVISO_PATENTE = 'Esa patente no es válida. Ejemplos: ABCD12 o AB1234.';

/** Agregar un auto con su patente. Arriba, cuántos lugares quedan; antes de guardarlo, la ventana con lo que quedará. */
export function HojaAgregar({ patenteInicial = '', cuantos = 0, onCerrar }) {
  const ir = useNavigate();
  const { conCupo } = usePermisosCuenta();
  const { esAutomotora } = useAutomotora();
  const cupo = esAutomotora ? 'flota.max' : 'vehiculos.max';
  const refrescar = useRefrescar();
  const [patente, setPatente] = useState(patenteInicial);
  const { ocupado, error, correr, setError } = useAccion();
  const lleno = cuantos >= MAX_VEHICULOS_GARAGE;
  const enviar = (e) => {
    e.preventDefault();
    const limpia = normalizePlate(patente);
    if (!isValidPlate(limpia)) { setError(AVISO_PATENTE); return; }
    const guardar = () => correr(async () => {
      const auto = await agregarAlGarage(limpia);
      refrescar(auto.id);
      ir(garagePath(auto.id, 'bienvenida'));
    });
    conCupo(cupo, { titulo: esAutomotora ? '¿Agregar este vehículo?' : '¿Agregar este auto?', boton: esAutomotora ? 'Agregar a mi flota' : 'Agregar al Garage', seguir: guardar });
  };
  return (
    <HojaVista titulo="Agregar un auto" bajada="Con la patente completamos casi todo." fijo={ocupado} onCerrar={onCerrar}
      pie={!lleno && <Pie form="ga-agregar" texto="Agregar a mi Garage" ocupado={ocupado} onCerrar={onCerrar} />}>
      {lleno ? <Aviso tono="ambar" titulo={`Tu Garage está lleno (${MAX_VEHICULOS_GARAGE} autos)`}>Quita uno que ya no tengas para agregar otro.</Aviso> : (
        <form id="ga-agregar" className="ga-agregar" onSubmit={enviar}>
          <img src="/garage/agregar-auto.webp" alt="" />
          <Contador clave={cupo} />
          <CampoPatente valor={patente} onCambiar={(v) => { setPatente(v); setError(''); }} error={error} />
          <p className="ga-nota"><Plus size={18} aria-hidden="true" /> Traemos la marca, el modelo, el año, la versión y, si está, el kilometraje de la revisión técnica. Nadie ve tu patente sin tu permiso.</p>
          <p className="ga-nota"><Wrench size={18} aria-hidden="true" /> ¿Lo compraste usado a alguien de RepuesTop? <button type="button" className="vp-enlace" onClick={() => ir(ROUTES.garageReceive)}>Recíbelo con su historial</button></p>
        </form>
      )}
    </HojaVista>
  );
}

/** Anotar el kilometraje de hoy. */
export function HojaKm({ vehiculo, onCerrar, onListo }) {
  const refrescar = useRefrescar();
  const [km, setKm] = useState('');
  const { ocupado, error, correr, setError } = useAccion();
  const numero = Number(soloDigitos(km));
  const enviar = (e) => {
    e.preventDefault();
    if (!numero) { setError('Escribe el número que marca el tablero.'); return; }
    correr(async () => { await registrarKilometraje(vehiculo.id, numero); await refrescar(vehiculo.id); onListo?.(); onCerrar(); });
  };
  return (
    <HojaVista titulo="¿Cuántos kilómetros tiene hoy?" bajada="El número que marca el tablero." fijo={ocupado} onCerrar={onCerrar} pie={<Pie form="ga-km" texto="Guardar kilometraje" ocupado={ocupado} onCerrar={onCerrar} />}>
      <form id="ga-km" className="ga-km" onSubmit={enviar}>
        <label className="vp-campo"><span>Kilometraje</span>
          <span className="ga-odometro"><Gauge size={26} aria-hidden="true" /><input inputMode="numeric" value={km} onChange={(e) => { setKm(conPuntos(e.target.value)); setError(''); }} placeholder={vehiculo.kmActual ? Math.round(vehiculo.kmActual).toLocaleString('es-CL') : '45.000'} aria-invalid={Boolean(error)} /><b>km</b></span>
          {error ? <small className="is-mal" role="alert">{error}</small> : <small>{vehiculo.kmUltimaLectura != null ? `Lo último anotado fue ${formatKm(vehiculo.kmUltimaLectura)}.` : 'Con esto calculamos qué le toca y cuándo.'} Basta una vez al mes.</small>}
        </label>
      </form>
    </HojaVista>
  );
}

const CUANDO = [['Hoy', 0], ['Hace 1 mes', 1], ['Hace 3 meses', 3], ['Hace 6 meses', 6], ['Hace 1 año', 12], ['Hace 2 años', 24]].map(([label, valor]) => ({ label, valor }));

/** «Lo cambié»: cuándo se hizo una mantención, el km si lo recuerda y cada cuánto quiere hacerla. */
export function HojaCambie({ id, pieza, onCerrar, onListo }) {
  const refrescar = useRefrescar();
  const [meses, setMeses] = useState(0);
  const [km, setKm] = useState('');
  const [cada, setCada] = useState({ km: pieza.intervaloKm ? conPuntos(pieza.intervaloKm) : '', meses: pieza.intervaloMeses ? String(pieza.intervaloMeses) : '' });
  const { ocupado, error, correr } = useAccion();
  const guardar = (cambio) => correr(async () => { const detalle = await marcarMantencion(id, pieza.codigo, cambio); refrescar(id, detalle); onListo?.(pieza, detalle); onCerrar(); });
  const enviar = (e) => {
    e.preventDefault();
    const nuevoKm = Number(soloDigitos(cada.km));
    const nuevosMeses = Number(soloDigitos(cada.meses));
    guardar({
      ultimaFecha: fechaHaceMeses(meses),
      ...(soloDigitos(km) ? { ultimoKm: Number(soloDigitos(km)) } : {}),
      ...(nuevoKm && nuevoKm !== pieza.intervaloKm ? { intervaloKm: nuevoKm } : {}),
      ...(nuevosMeses && nuevosMeses !== pieza.intervaloMeses ? { intervaloMeses: nuevosMeses } : {}),
    });
  };
  return (
    <HojaVista titulo="¿Cuándo se cambió?" bajada={pieza.nombre} fijo={ocupado} onCerrar={onCerrar} pie={<Pie form="ga-cambie" texto="Guardar el cambio" ocupado={ocupado} onCerrar={onCerrar} />}>
      <form id="ga-cambie" className="ga-formulario" onSubmit={enviar}>
        <Opciones titulo="Cuándo se cambió" opciones={CUANDO} valor={meses} onCambiar={setMeses} columnas="tres" />
        <label className="vp-campo"><span>Kilometraje del cambio (si lo recuerdas)</span><input inputMode="numeric" value={km} onChange={(e) => setKm(conPuntos(e.target.value))} placeholder="Si no, lo estimamos" /></label>
        <details className="ga-mas">
          <summary>Cambiar cada cuánto te avisamos</summary>
          <div className="vp-campos">
            <label className="vp-campo"><span>Cada cuántos kilómetros</span><input inputMode="numeric" value={cada.km} onChange={(e) => setCada({ ...cada, km: conPuntos(e.target.value) })} /></label>
            <label className="vp-campo"><span>Cada cuántos meses</span><input inputMode="numeric" maxLength={3} value={cada.meses} onChange={(e) => setCada({ ...cada, meses: soloDigitos(e.target.value) })} /></label>
          </div>
          {pieza.intervaloPropio && <button type="button" className="vp-enlace" disabled={ocupado} onClick={() => guardar({ restablecerIntervalos: true })}>Volver a lo recomendado</button>}
        </details>
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </form>
    </HojaVista>
  );
}

/** El nombre del auto, cuánto anda al mes y quitarlo. */
export function HojaEditar({ vehiculo, onCerrar }) {
  const ir = useNavigate();
  const { esAutomotora } = useAutomotora();
  const refrescar = useRefrescar();
  const [alias, setAlias] = useState(vehiculo.alias || '');
  const [ritmo, setRitmo] = useState(conPuntos(vehiculo.kmMensualEstimado));
  const [quitando, setQuitando] = useState(false);
  const { ocupado, error, correr } = useAccion();
  const enviar = (e) => {
    e.preventDefault();
    correr(async () => {
      await actualizarGarageVehiculo(vehiculo.id, { alias: alias.trim() || null, ...(soloDigitos(ritmo) ? { kmMensualEstimado: Number(soloDigitos(ritmo)) } : {}) });
      await refrescar(vehiculo.id);
      onCerrar();
    });
  };
  const quitar = () => correr(async () => { await quitarDelGarage(vehiculo.id); ir(profilePath(esAutomotora ? 'flota' : 'garage')); setTimeout(() => refrescar(vehiculo.id), 60); });
  return (
    <HojaVista titulo="Editar mi auto" bajada={`${vehiculoTitulo({ ...vehiculo, alias: null })} · ${vehiculo.patente}`} fijo={ocupado} onCerrar={onCerrar} pie={<Pie form="ga-editar" texto="Guardar" ocupado={ocupado} onCerrar={onCerrar} />}>
      <form id="ga-editar" className="ga-formulario" onSubmit={enviar}>
        <label className="vp-campo"><span>¿Cómo le dices?</span><input value={alias} maxLength={60} onChange={(e) => setAlias(e.target.value)} placeholder={vehiculoTitulo({ ...vehiculo, alias: null })} /><small>Solo lo ves tú y con quien lo compartas.</small></label>
        <label className="vp-campo"><span>¿Cuánto anda al mes?</span><input inputMode="numeric" value={ritmo} onChange={(e) => setRitmo(conPuntos(e.target.value))} /><small>En kilómetros. Con eso estimamos cuándo le toca cada cosa.</small></label>
        {error && !quitando && <Aviso tono="rojo">{error}</Aviso>}
        <button type="button" className="vp-enlace is-peligro" onClick={() => setQuitando(true)}>Quitar este auto de mi Garage</button>
      </form>
      <ConfirmDialog isOpen={quitando} title={`¿Quitar tu ${vehiculoTitulo(vehiculo)}?`} message="Deja de aparecer en tu Garage y ya no te avisaremos de sus mantenciones. Si lo vendiste, mejor entrégalo: el comprador recibe su historial." confirmLabel="Sí, quitarlo" cancelLabel="Conservarlo" isBusy={ocupado} error={quitando ? error : ''} onConfirm={quitar} onCancel={() => setQuitando(false)} />
    </HojaVista>
  );
}
