import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Car, CheckCheck, Gauge, Pencil, Search, Sparkles } from 'lucide-react';
import { garagePath, profilePath } from '../../routes/paths';
import { obtenerComprasPiezas, obtenerDocumentos, obtenerTasacion } from '../../services/garageApi';
import { formatCLP } from '../../utils/garage/base';
import { historialCompleto } from '../../utils/garage/bienvenida';
import { packsDeCompras } from '../../utils/garage/desgaste';
import { esUrgente, ordenarPorUrgencia, saludDePiezas, vehiculoTitulo } from '../../utils/garage/garage';
import { colorPorVida } from '../../utils/garage/piezas';
import { misiones, saludoRepuestin } from '../../utils/garage/repuestin';
import { Anillo, Aviso, Cargando, CifraViva, Confeti, useInclinar, VistaPerfil } from '../vista';
import { AutoNoEsta, K, Placa, plural, useAuto, Volver } from './comun';
import FotoAuto from './FotoAuto';
import Gestiones, { useGestiones } from './Gestiones';
import { HojaCambie, HojaEditar, HojaKm } from './Hojas';
import { iconoPieza } from './iconos';
import { FilaPieza } from './Pieza';
import { useAcciones, usePermisos } from './useAcciones';

function Portada({ vehiculo, salud, tasacion, onKm, onEditar }) {
  const inclinar = useInclinar(3);
  const t = tasacion;
  return (
    <section className="ga-ficha">
      <Link to={garagePath(vehiculo.id, 'inspeccion')} className="ga-ficha-foto" {...inclinar} aria-label="Verlo en 3D"><FotoAuto auto={vehiculo} alt="" perezosa={false} /><span><Sparkles size={17} aria-hidden="true" /> Verlo en 3D</span></Link>
      <div className="ga-ficha-datos">
        <header><Placa patente={vehiculo.patente} grande /><button type="button" className="vp-enlace" onClick={onEditar}><Pencil size={17} aria-hidden="true" /> Editar</button></header>
        <h3>{vehiculoTitulo({ ...vehiculo, alias: null })} {vehiculo.anio}</h3>
        <p>{[vehiculo.version, vehiculo.combustible, vehiculo.color].filter(Boolean).join(' · ')}</p>
        <div className="ga-tablero">
          <div><Anillo valor={salud} color={colorPorVida(salud)} tamano={92} etiqueta={salud == null ? 'Salud: falta información' : `Salud ${salud} de 100`} /><span><small>Salud</small><strong>{salud == null ? 'Falta información' : salud >= 70 ? 'Está bien' : salud >= 40 ? 'Necesita cariño' : 'Necesita taller'}</strong></span></div>
          <button type="button" onClick={onKm}><Gauge size={28} aria-hidden="true" /><span><small>Kilometraje</small><strong>{vehiculo.kmActual == null ? 'Anótalo' : <><CifraViva valor={Math.round(vehiculo.kmActual)} /> km</>}</strong><em>Actualizar</em></span></button>
        </div>
        {t?.precioVenta && <p className="ga-referencia">Hoy vale entre <strong>{formatCLP(t.precioVentaMin ?? t.precioVenta)} y {formatCLP(t.precioVentaMax ?? t.precioVenta)}</strong></p>}
        {!t?.precioVenta && t?.tasacionFiscal && <p className="ga-referencia">Tasación fiscal {t.anioFiscal}: <strong>{formatCLP(t.tasacionFiscal)}</strong></p>}
      </div>
    </section>
  );
}

const F = (imagen, titulo, detalle, accion, aviso) => ({ imagen, titulo, detalle, accion, aviso });

export default function FichaAuto({ id }) {
  const { data, error, isPending, refetch } = useAuto(id);
  const permisos = usePermisos();
  const { esAutomotora } = permisos;
  const [hoja, setHoja] = useState(null);
  const [fiesta, setFiesta] = useState(null);
  const vehiculo = data?.vehiculo;
  const mantenciones = data?.mantenciones || [];
  const { ejecutar, capas } = useAcciones(vehiculo);
  const tasacion = useQuery({ queryKey: K.de(id, 'tasacion'), queryFn: () => obtenerTasacion(id), enabled: Boolean(vehiculo) });
  const documentos = useQuery({ queryKey: K.de(id, 'documentos'), queryFn: () => obtenerDocumentos(id), enabled: Boolean(vehiculo) });
  const compras = useQuery({ queryKey: K.de(id, 'compras'), queryFn: () => obtenerComprasPiezas(id), enabled: Boolean(vehiculo) && permisos.compras });
  const contado = useQuery({ queryKey: K.de(id, 'contado'), queryFn: () => historialCompleto(id) });
  const gestiones = useGestiones(vehiculo?.patente, Boolean(vehiculo) && permisos.comprador);
  const lista = profilePath(esAutomotora ? 'flota' : 'garage');

  const urgentes = mantenciones.filter(esUrgente).length;
  const sinDato = mantenciones.length > 0 && mantenciones.every((m) => m.estado === 'SIN_DATO');
  const salud = vehiculo?.saludPuntaje ?? saludDePiezas(mantenciones);
  const vencidos = (documentos.data || []).filter((d) => d.estado === 'VENCIDO').length;
  const pronto = (documentos.data || []).filter((d) => d.estado === 'PRONTO').length;
  const packs = packsDeCompras(compras.data || []).length;
  const tareas = esAutomotora ? [] : misiones(mantenciones, 4);
  const grupos = [
    ['Cuidarlo', [
      F('inspeccion', 'Inspeccionar en 3D', urgentes ? plural(urgentes, 'pieza urgente', 'piezas urgentes') : 'Gíralo y mira cada pieza', { tipo: 'inspeccionar' }, urgentes > 0),
      !esAutomotora && F('repuestin', 'Hablar con Repuestín', 'Cuéntale qué le pasa', { tipo: 'repuestin' }),
      F('historial', 'Historial', 'Arreglos y mantenciones', { tipo: 'historial' }),
      permisos.falla && F('falla', 'Contar una falla', 'Los talleres te orientan', { tipo: 'falla' }),
      permisos.agendar && F('agendamientos', 'Pedir hora', 'Elige un taller', { tipo: 'talleres' }),
    ]],
    !esAutomotora && ['Repuestos', [
      F('buscar', 'Buscar repuestos', 'Solo los que le sirven', { tipo: 'buscar' }),
      permisos.encargar && F('encargar', 'Encargar uno', 'Las tiendas te ofrecen', { tipo: 'encargar' }),
      permisos.compras && F('compras', 'Sus compras', packs ? plural(packs, 'compra', 'compras') : 'En qué van tus pedidos', { tipo: 'compras' }),
    ]],
    ['Papeles y venta', [
      F('documentos', 'Papeles', vencidos ? plural(vencidos, 'vencido', 'vencidos') : pronto ? plural(pronto, 'por vencer', 'por vencer') : 'Revisión, permiso y SOAP', { tipo: 'documentos' }, vencidos > 0),
      F('llave', 'Llave digital', vehiculo?.modoLlave === 'ABIERTO' ? 'A la vista de todos' : 'Cerrada: solo tú', { tipo: 'llave' }),
      F('vender', 'Vender o entregar', 'Publícalo o pásalo al comprador', { tipo: 'vender' }),
      !esAutomotora && F('viaje', 'Planificar un viaje', 'Solo en la app', { tipo: 'viaje' }),
    ]],
  ].filter(Boolean);

  return (
    <VistaPerfil vista="garage_ficha" perfil="buyer" icono={Car} titulo={vehiculo ? vehiculoTitulo(vehiculo) : 'Mi auto'} bajada={vehiculo ? (esAutomotora ? 'Todo lo de este auto de tu flota.' : 'Todo lo de tu auto en un solo lugar.') : 'Abriendo tu auto…'} className="ga"
      consejo={vehiculo && (esAutomotora ? { texto: 'Deja sus papeles y su historial al día antes de publicarlo: es lo que más pregunta quien compra.' } : { texto: saludoRepuestin(vehiculo, mantenciones), ...(tareas[0] ? { boton: 'Mostrarme', alTocar: () => ejecutar({ tipo: 'inspeccionar', codigo: tareas[0].codigo }) } : {}) })}>
      <Volver a={lista}>{esAutomotora ? 'Mi flota' : 'Mi Garage'}</Volver>
      {isPending ? <Cargando /> : !vehiculo ? <AutoNoEsta error={error} onReintentar={refetch} /> : (
        <>
          <Portada vehiculo={vehiculo} salud={salud} tasacion={tasacion.data} onKm={() => setHoja('km')} onEditar={() => setHoja('editar')} />
          {sinDato && !contado.data && !esAutomotora && <Aviso tono="azul" icono={Sparkles} titulo="Aún no conocemos tu auto" accion={<Link className="vp-boton" to={garagePath(id, 'bienvenida')}>Contarle a Repuestín <ArrowRight size={18} aria-hidden="true" /></Link>}>Cuatro pasos cortos y empezamos a avisarte qué le toca.</Aviso>}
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
          {grupos.map(([titulo, funciones]) => (
            <section key={titulo} className="ga-grupo"><h3>{titulo}</h3><div className="ga-funciones">{funciones.filter(Boolean).map((f) => <button key={f.imagen} type="button" className={f.aviso ? 'is-aviso' : ''} onClick={() => ejecutar(f.accion)}><img src={`/garage/funciones/${f.imagen}.png`} alt="" loading="lazy" /><strong>{f.titulo}</strong><span>{f.detalle}</span></button>)}</div></section>
          ))}
          {!esAutomotora && <section className="ga-grupo"><h3>Cómo van sus piezas</h3><div className="ga-piezas es-corta">{ordenarPorUrgencia(mantenciones).slice(0, 6).map((m) => <FilaPieza key={m.codigo} pieza={m} onElegir={() => ejecutar({ tipo: 'inspeccionar', codigo: m.codigo })} />)}</div></section>}
          {hoja === 'km' && <HojaKm vehiculo={vehiculo} onCerrar={() => setHoja(null)} onListo={() => setFiesta(Date.now())} />}
          {hoja === 'editar' && <HojaEditar vehiculo={vehiculo} onCerrar={() => setHoja(null)} />}
          {hoja?.codigo && <HojaCambie id={id} pieza={hoja} onCerrar={() => setHoja(null)} onListo={() => setFiesta(Date.now())} />}
          <Confeti clave={fiesta} />
          {capas}
        </>
      )}
    </VistaPerfil>
  );
}
