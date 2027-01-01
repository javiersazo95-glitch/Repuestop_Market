import React, { lazy, Suspense, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Car, CheckCheck, ChevronRight, Gauge, Pencil, Search, Sparkles } from 'lucide-react';
import { useAnchoMinimo } from '../../hooks/useAnchoMinimo';
import { useAdmiteBienvenida } from '../../hooks/usePlanGarage';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { garagePath, profilePath } from '../../routes/paths';
import { obtenerTasacion } from '../../services/garageApi';
import { AYUDA_FUNCIONES, AYUDA_SALUD } from '../../utils/garage/ayudas';
import { formatCLP } from '../../utils/garage/base';
import { historialCompleto } from '../../utils/garage/bienvenida';
import { ordenarPorUrgencia, saludDePiezas, vehiculoTitulo } from '../../utils/garage/garage';
import { colorPorVida, zonasDelVehiculo } from '../../utils/garage/piezas';
import { misiones, saludoRepuestin } from '../../utils/garage/repuestin';
import { Anillo, Aviso, Cargando, CifraViva, Confeti, HojaVista, useInclinar, VistaPerfil } from '../vista';
import Candado from '../planes/Candado';
import TarjetaPlanes from '../planes/TarjetaPlanes';
import { AutoNoEsta, Ayuda, K, Placa, useAuto, Volver } from './comun';
import { AvisoAutoEnPausa } from './AutosEnPausa';
import FotoAuto from './FotoAuto';
import Gestiones, { useGestiones } from './Gestiones';
import { HojaCambie, HojaEditar, HojaKm } from './Hojas';
import { iconoPieza } from './iconos';
import { FilaPieza } from './Pieza';
import AutoEnTaller, { consejoEnTaller, useAutosEnTaller } from './AutoEnTaller';
import TrabajoNuevo, { consejoDelTrabajo, useTrabajosNuevos } from './TrabajoNuevo';
import { useAccesos } from './useAccesos';
import { useAcciones, usePermisos } from './useAcciones';

const Auto3D = lazy(() => import('./Auto3D'));

/** Los valores de referencia del auto, como en el celular: venta promedio, tasación fiscal y en automotora (solo los que hay). */
const valoresDe = (t) => [['Venta promedio', t?.precioVenta, 'Entre particulares'], [t?.anioFiscal ? `Tasación fiscal ${t.anioFiscal}` : 'Tasación fiscal', t?.tasacionFiscal, 'SII: base del permiso de circulación'], ['En automotora', t?.precioAutomotora, 'Lo que pagarían en parte de pago']].filter(([, monto]) => monto != null);

function HojaValores({ valores, onCerrar }) {
  return (
    <HojaVista titulo="Cuánto vale tu auto" bajada="Valores de referencia: pueden variar según el estado y el kilometraje." onCerrar={onCerrar}>
      <ul className="ga-referencias">{valores.map(([titulo, monto, detalle]) => <li key={titulo}><span><strong>{titulo}</strong><small>{detalle}</small></span><b>{formatCLP(monto)}</b></li>)}</ul>
    </HojaVista>
  );
}

/** En escritorio el auto se gira aquí mismo y cada zona abre su pieza; en pantallas chicas va su foto. */
function Portada({ vehiculo, mantenciones, salud, tasacion, onKm, onEditar, onZona, onValores }) {
  const inclinar = useInclinar(3);
  const escritorio = useAnchoMinimo(1100);
  const t = tasacion;
  const valores = valoresDe(t);
  const valor = usePermisosCuenta().conCandado('valor.estimado', onValores);
  return (
    <section className="ga-ficha">
      {escritorio
        ? <Suspense fallback={<div className="ga-3d" />}><Auto3D auto={vehiculo} zonas={zonasDelVehiculo(mantenciones)} onZona={onZona} /></Suspense>
        : <Link to={garagePath(vehiculo.id, 'inspeccion')} className="ga-ficha-foto" {...inclinar} aria-label="Verlo en 3D"><FotoAuto auto={vehiculo} alt="" perezosa={false} /><span><Sparkles size={17} aria-hidden="true" /> Verlo en 3D</span></Link>}
      <div className="ga-ficha-datos">
        <header><Placa patente={vehiculo.patente} grande /><button type="button" className="vp-enlace" onClick={onEditar}><Pencil size={17} aria-hidden="true" /> Editar</button></header>
        <h3>{vehiculoTitulo({ ...vehiculo, alias: null })} {vehiculo.anio}</h3>
        <p>{[vehiculo.version, vehiculo.combustible, vehiculo.color].filter(Boolean).join(' · ')}</p>
        <div className="ga-tablero">
          <div><Anillo valor={salud} color={colorPorVida(salud)} tamano={92} etiqueta={salud == null ? 'Salud: falta información' : `Salud ${salud} de 100`} /><span><small className="ga-titulo-ayuda">Salud <Ayuda seccion="misiones" titulo="Salud y misiones de tu auto" parrafos={AYUDA_SALUD} /></small><strong>{salud == null ? 'Falta información' : salud >= 70 ? 'Está bien' : salud >= 40 ? 'Necesita cariño' : 'Necesita taller'}</strong></span></div>
          <button type="button" onClick={onKm}><Gauge size={28} aria-hidden="true" /><span><small>Kilometraje</small><strong>{vehiculo.kmActual == null ? 'Anótalo' : <><CifraViva valor={Math.round(vehiculo.kmActual)} /> km</>}</strong><em>Actualizar</em></span></button>
        </div>
        {valor.candado ? <button type="button" className="ga-referencia ga-valor" onClick={valor.onClick}><span>Valor de tu auto</span><Candado clave="valor.estimado" /></button>
          : valores.length > 0 && <button type="button" className="ga-referencia ga-valor" onClick={valor.onClick}><span>{t?.precioVenta ? <>Hoy vale entre <strong>{formatCLP(t.precioVentaMin ?? t.precioVenta)} y {formatCLP(t.precioVentaMax ?? t.precioVenta)}</strong></> : <>{valores[0][0]}: <strong>{formatCLP(valores[0][1])}</strong></>}</span><em>Ver detalle <ChevronRight size={16} aria-hidden="true" /></em></button>}
      </div>
    </section>
  );
}

export default function FichaAuto({ id }) {
  const { data, error, isPending, refetch } = useAuto(id);
  const permisos = usePermisos();
  const { esAutomotora } = permisos;
  const [hoja, setHoja] = useState(null);
  const [fiesta, setFiesta] = useState(null);
  const admiteBienvenida = useAdmiteBienvenida(id);
  const vehiculo = data?.vehiculo;
  const mantenciones = data?.mantenciones || [];
  const { ejecutar, capas } = useAcciones(vehiculo);
  const tasacion = useQuery({ queryKey: K.de(id, 'tasacion'), queryFn: () => obtenerTasacion(id), enabled: Boolean(vehiculo) });
  const contado = useQuery({ queryKey: K.de(id, 'contado'), queryFn: () => historialCompleto(id) });
  const gestiones = useGestiones(vehiculo?.patente, Boolean(vehiculo) && permisos.comprador);
  const { trabajos, ver: verTrabajo } = useTrabajosNuevos(vehiculo ? [vehiculo] : null, permisos.comprador);
  const enTaller = useAutosEnTaller(vehiculo ? [vehiculo] : null, permisos.comprador && !esAutomotora);
  const lista = profilePath(esAutomotora ? 'flota' : 'garage');

  const sinDato = mantenciones.length > 0 && mantenciones.every((m) => m.estado === 'SIN_DATO');
  const salud = vehiculo?.saludPuntaje ?? saludDePiezas(mantenciones);
  const tareas = esAutomotora ? [] : misiones(mantenciones, 4);
  const grupos = useAccesos(id);

  // Un auto recién agregado, sin ningún dato, pasa primero por la bienvenida (como en el celular).
  if (vehiculo && !esAutomotora && sinDato && contado.data === false && admiteBienvenida) return <Navigate to={garagePath(id, 'bienvenida')} replace />;

  return (
    <VistaPerfil vista="garage_ficha" perfil="buyer" icono={Car} titulo={vehiculo ? vehiculoTitulo(vehiculo) : 'Mi auto'} bajada={vehiculo ? (esAutomotora ? 'Todo lo de este auto de tu flota.' : 'Todo lo de tu auto en un solo lugar.') : 'Abriendo tu auto…'} className="ga"
      consejo={vehiculo && (esAutomotora ? { texto: 'Deja sus papeles y su historial al día antes de publicarlo: es lo que más pregunta quien compra.' } : enTaller.length ? consejoEnTaller(enTaller[0]) : trabajos.length ? consejoDelTrabajo(trabajos[0]) : { texto: saludoRepuestin(vehiculo, mantenciones), ...(tareas[0] ? { boton: 'Mostrarme', alTocar: () => ejecutar({ tipo: 'inspeccionar', codigo: tareas[0].codigo }) } : {}) })}>
      <Volver a={lista}>{esAutomotora ? 'Mi flota' : 'Mi Garage'}</Volver>
      {isPending ? <Cargando /> : !vehiculo ? <AutoNoEsta error={error} onReintentar={refetch} /> : (
        <>
          <AvisoAutoEnPausa id={id} />
          <Portada vehiculo={vehiculo} mantenciones={mantenciones} onZona={(zona) => ejecutar({ tipo: 'inspeccionar', zona })} salud={salud} tasacion={tasacion.data} onKm={() => setHoja('km')} onEditar={() => setHoja('editar')} onValores={() => setHoja('valores')} />
          <AutoEnTaller items={enTaller} />
          <TrabajoNuevo trabajos={trabajos} onVer={verTrabajo} />
          {sinDato && contado.isError && !esAutomotora && <Aviso tono="azul" icono={Sparkles} titulo="Aún no conocemos tu auto" accion={<Link className="vp-boton" to={garagePath(id, 'bienvenida')}>Contarle a Repuestín <ArrowRight size={18} aria-hidden="true" /></Link>}>Cuatro pasos cortos y empezamos a avisarte qué le toca.</Aviso>}
          {gestiones.length > 0 && <section className="ga-grupo"><h3>Lo que está andando</h3><Gestiones items={gestiones} /></section>}
          {tareas.length > 0 && (
            <section className="ga-grupo">
              <header><h3>Qué hacer ahora</h3><Link className="vp-enlace" to={garagePath(id, 'mantencion')}>Ver todas las piezas</Link></header>
              <ol className="ga-misiones">{tareas.map((m) => {
                const pieza = mantenciones.find((x) => x.codigo === m.codigo);
                const Icono = iconoPieza(m.codigo);
                return <li key={m.codigo} className={`es-${m.tipo}`}><i><Icono size={23} aria-hidden="true" /></i><div><strong>{m.titulo}</strong><span>{m.detalle}</span></div><em>{m.premio}</em>
                  <div className="ga-botones">{m.tipo !== 'dato' && permisos.buscar && <button type="button" className="vp-boton is-suave" onClick={() => ejecutar({ tipo: 'inspeccionar', codigo: m.codigo })}><Search size={17} aria-hidden="true" /> Resolverlo</button>}<button type="button" className={`vp-boton ${m.tipo === 'dato' ? '' : 'is-verde'}`} onClick={() => setHoja(pieza)}><CheckCheck size={17} aria-hidden="true" /> {m.tipo === 'dato' ? 'Contar' : 'Ya lo hice'}</button></div></li>;
              })}</ol>
            </section>
          )}
          {!esAutomotora && <TarjetaPlanes />}
          {grupos.map(([titulo, funciones]) => (
            <section key={titulo} className="ga-grupo ga-accesos"><h3 className="ga-titulo-ayuda">{titulo}{titulo === grupos[0][0] && <Ayuda seccion="funciones" titulo="Funciones del Garage" parrafos={AYUDA_FUNCIONES} />}</h3><div className="ga-funciones">{funciones.map((f) => <button key={f.imagen} type="button" className={f.aviso ? 'is-aviso' : ''} onClick={() => ejecutar(f.accion)}><img src={`/garage/funciones/${f.imagen}.png`} alt="" loading="lazy" /><strong>{f.titulo}</strong><span>{f.detalle}</span></button>)}</div></section>
          ))}
          {!esAutomotora && <section className="ga-grupo"><h3>Cómo van sus piezas</h3><div className="ga-piezas es-corta">{ordenarPorUrgencia(mantenciones).slice(0, 6).map((m) => <FilaPieza key={m.codigo} pieza={m} onElegir={() => ejecutar({ tipo: 'inspeccionar', codigo: m.codigo })} />)}</div></section>}
          {hoja === 'km' && <HojaKm vehiculo={vehiculo} onCerrar={() => setHoja(null)} onListo={() => setFiesta(Date.now())} />}
          {hoja === 'valores' && <HojaValores valores={valoresDe(tasacion.data)} onCerrar={() => setHoja(null)} />}
          {hoja === 'editar' && <HojaEditar vehiculo={vehiculo} onCerrar={() => setHoja(null)} />}
          {hoja?.codigo && <HojaCambie id={id} pieza={hoja} onCerrar={() => setHoja(null)} onListo={() => setFiesta(Date.now())} />}
          <Confeti clave={fiesta} />
          {capas}
        </>
      )}
    </VistaPerfil>
  );
}
