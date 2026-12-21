import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, CalendarCheck, CalendarPlus, CheckCircle2, CheckSquare, Package, Search, ShoppingCart, Square, Undo2, Wrench } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { garagePath, profilePath, ROUTES } from '../../routes/paths';
import { actualizarPieza, obtenerDiagnostico } from '../../services/garageApi';
import { formatCLP } from '../../utils/garage/base';
import { fechaLarga } from '../../utils/garage/fechas';
import { estimadoDiagnostico } from '../../utils/garage/precios-diagnostico';
import { Aviso, BarraVida, Cargando, Confeti, ErrorVista, Estado, Etapas, VistaPerfil } from '../vista';
import { mensajeDe, Placa, plural, useAccion, useGarage, Volver } from './comun';
import { iconoPieza } from './iconos';
import { useAcciones } from './useAcciones';
import { usePreciosDiagnostico } from './usePreciosDiagnostico';
import '../../styles/garage-paridad.css';

const ESTADO = { PENDIENTE: ['ambar', 'Por buscar'], EN_CARRO: ['verde', 'En tu carro'], COMPRADO: ['verde', 'Comprado en RepuesTop'], NO_ENCONTRADO: ['rojo', 'No se encuentra'], LO_TENGO: ['gris', 'Comprado fuera'] };
const PASO = { ABIERTO: 0, PIEZAS_LISTAS: 1, ARREGLO_AGENDADO: 2, CERRADO: 3 };
const frases = (texto) => (texto || '').split(/\n+|(?<=[.;])\s+/).map((f) => f.replace(/^[-•]\s*/, '').trim()).filter(Boolean);

/** El valor promedio de la pieza en RepuesTop para el auto: lo mismo que en el celular. */
function Promedio({ precio, cantidad }) {
  if (precio === undefined) return <span className="ga-promedio" role="status"><small>Calculando el precio…</small></span>;
  if (!precio) return <span className="ga-promedio"><small>Sin precio publicado</small></span>;
  return <span className="ga-promedio"><strong>{formatCLP(precio.promedio)}</strong><small>{cantidad > 1 ? 'c/u, valor promedio' : precio.avisos === 1 ? 'Valor promedio · 1 aviso' : `Valor promedio · ${precio.avisos} avisos`}</small></span>;
}

function Pieza({ pieza: p, precio, ocupado, abierto, elegible, elegida, onElegir, onCambiar, onIr, acciones }) {
  const [tono, palabra] = ESTADO[p.estado];
  const Icono = p.mantencionCodigo ? iconoPieza(p.mantencionCodigo) : Package;
  const porComprar = p.estado === 'PENDIENTE' || p.estado === 'NO_ENCONTRADO';
  const datos = { repuesto: p.nombre, subcategoriaId: p.subcategoriaId, categoriaId: p.categoriaId, piezaId: p.id };
  return (
    <li className={`ga-pedido is-${tono}`}>
      {elegible ? <button type="button" className="ga-elegir" role="checkbox" aria-checked={elegida} aria-label={`Elegir ${p.nombre}`} onClick={onElegir}>{elegida ? <CheckSquare size={22} aria-hidden="true" /> : <Square size={22} aria-hidden="true" />}</button> : <i><Icono size={22} aria-hidden="true" /></i>}
      <div><strong>{p.nombre}</strong><small>{[plural(p.cantidad, 'unidad', 'unidades'), p.nota].filter(Boolean).join(' · ')}</small></div>
      <Promedio precio={precio} cantidad={p.cantidad} />
      <Estado tono={tono}>{palabra}</Estado>
      {abierto && (
        <div className="ga-botones">
          {porComprar && (p.estado === 'PENDIENTE' ? <button type="button" className="vp-boton" onClick={() => acciones({ tipo: 'buscar', ...datos })}><Search size={18} aria-hidden="true" /> Buscar</button> : <button type="button" className="vp-boton" onClick={() => acciones({ tipo: 'asistente', ...datos, descripcion: p.nota || '' })}><Bot size={18} aria-hidden="true" /> Que lo busque Repuestín</button>)}
          {p.estado === 'PENDIENTE' && <button type="button" className="vp-enlace" disabled={ocupado} onClick={() => onCambiar(p, 'NO_ENCONTRADO')}>No lo encuentro</button>}
          {porComprar && <button type="button" className="vp-enlace" disabled={ocupado} onClick={() => onCambiar(p, 'LO_TENGO')}>Lo compré fuera</button>}
          {p.estado === 'EN_CARRO' && <button type="button" className="vp-boton is-suave" onClick={() => onIr(ROUTES.cart)}><ShoppingCart size={18} aria-hidden="true" /> Ir al carro</button>}
          {p.estado === 'COMPRADO' && <button type="button" className="vp-enlace" onClick={() => onIr(profilePath('compras'))}>Ver la compra</button>}
          {['LO_TENGO', 'NO_ENCONTRADO'].includes(p.estado) && <button type="button" className="vp-enlace" disabled={ocupado} onClick={() => onCambiar(p, 'REABRIR')}><Undo2 size={17} aria-hidden="true" /> Deshacer</button>}
        </div>
      )}
    </li>
  );
}

/** Lo que encontró el taller y los repuestos que pidió, hasta agendar el trabajo. `id` es el del diagnóstico. */
export default function Diagnostico({ id: deRuta }) {
  const { id: parametro } = useParams();
  const id = Number(deRuta ?? parametro);
  const ir = useNavigate();
  const cache = useQueryClient();
  const { role } = useAuth();
  const clave = ['garage', 'diagnostico', id];
  const { data: d, error, isPending, refetch } = useQuery({ queryKey: clave, queryFn: () => obtenerDiagnostico(id), staleTime: 0 });
  const { data: autos } = useGarage();
  const mio = autos?.find((a) => a.patente === d?.patente);
  const { ejecutar, capas } = useAcciones(d ? { ...d, id: mio?.id, kmActual: mio?.kmActual ?? null } : null);
  const cambio = useAccion();
  const [fiesta, setFiesta] = useState(null);
  const [elegidas, setElegidas] = useState([]);
  const cambiar = (p, accion) => cambio.correr(async () => {
    const nuevo = await actualizarPieza(id, p.id, accion);
    cache.setQueryData(clave, nuevo);
    cache.invalidateQueries({ queryKey: ['garage', 'diagnosticos'] });
    if (accion !== 'REABRIR' && nuevo.total > 0 && nuevo.listos === nuevo.total) setFiesta(Date.now());
    setElegidas((x) => x.filter((pid) => pid !== p.id));
  });
  useEffect(() => { if (!fiesta) return undefined; const t = setTimeout(() => setFiesta(null), 3500); return () => clearTimeout(t); }, [fiesta]);

  const abierto = d && d.esCliente && d.estado !== 'CERRADO';
  const grupos = d ? Object.entries(Object.groupBy ? Object.groupBy(d.items, (p) => p.categoriaNombre || 'Otros repuestos') : d.items.reduce((g, p) => { const c = p.categoriaNombre || 'Otros repuestos'; (g[c] ||= []).push(p); return g; }, {})).sort(([a], [b]) => (a === 'Otros repuestos') - (b === 'Otros repuestos')) : [];
  const faltan = d ? d.total - d.listos : 0;
  const precios = usePreciosDiagnostico(d);
  const porComprar = d ? d.items.filter((p) => p.estado === 'PENDIENTE' || p.estado === 'NO_ENCONTRADO') : [];
  const marcadas = porComprar.filter((p) => elegidas.includes(p.id));
  const estimado = d ? estimadoDiagnostico(d.items, precios, d.estado === 'CERRADO') : null;
  // Varias piezas: se parte por la primera y el catálogo deja cambiar a las demás (como en el celular).
  const buscar = (lista) => ejecutar({ tipo: 'buscar', diagnosticoId: d.id, piezas: lista.map((p) => p.id), repuesto: lista[0].nombre, subcategoriaId: lista[0].subcategoriaId, categoriaId: lista[0].categoriaId, piezaId: lista[0].id });
  const alternar = (pid) => setElegidas((x) => (x.includes(pid) ? x.filter((y) => y !== pid) : [...x, pid]));
  const puedeAgendar = abierto && role === 'BUYER' && d.estado !== 'ARREGLO_AGENDADO';
  const agendar = () => ejecutar({ tipo: 'agendar', diagnosisId: d.id ?? Number(id), tallerId: d.tallerId, notas: `Trabajo del diagnóstico del ${fechaLarga(d.fecha?.slice(0, 10))}: ${d.items.map((p) => p.nombre).join(', ') || d.diagnostico}`.slice(0, 480) });
  const consejo = !d ? undefined : d.estado === 'CERRADO' ? { texto: 'Trabajo terminado. Quedó guardado y verificado en el historial de tu auto.' } : d.estado === 'ARREGLO_AGENDADO' ? { texto: 'Ya tienes hora. Lleva los repuestos y pide que te devuelvan los antiguos.' }
    : faltan > 0 ? { texto: `Te ${faltan === 1 ? 'falta un repuesto' : `faltan ${faltan} repuestos`}. Toca «Buscar» y te muestro solo los que le sirven a tu auto.` } : { texto: 'Ya tienes todo. Ahora pide hora para que hagan el trabajo.', ...(puedeAgendar ? { boton: 'Pedir hora', alTocar: agendar } : {}) };
  return (
    <VistaPerfil vista="garage_diagnostico" perfil="buyer" icono={Wrench} titulo="Lo que encontró el taller" bajada={d ? `${d.tallerNombre || 'El taller'} · ${fechaLarga(d.fecha?.slice(0, 10))}` : 'Cargando el diagnóstico…'} className="ga" consejo={consejo}>
      <Volver a={mio ? garagePath(mio.id) : profilePath('garage')}>{mio ? 'Volver a mi auto' : 'Mi Garage'}</Volver>
      {isPending ? <Cargando /> : !d ? <ErrorVista titulo="No pudimos abrir el diagnóstico" onReintentar={refetch}>{mensajeDe(error)}</ErrorVista> : (
        <>
          <Etapas actual={Math.min(PASO[d.estado], 3)} listo={d.estado === 'CERRADO'} pasos={['Consigue los repuestos', 'Pide hora', 'Llévalo al taller', 'Trabajo hecho']} />
          <section className="vp-caja ga-diagnostico">
            <header><h3>{d.vehiculo}</h3>{d.patente && <Placa patente={d.patente} />}</header>
            <div><h4>Qué tiene</h4><ul className="ga-puntos-texto">{frases(d.diagnostico).map((f) => <li key={f}>{f}</li>)}</ul></div>
            {d.observaciones && <div><h4>Qué recomienda</h4><ul className="ga-puntos-texto">{frases(d.observaciones).map((f) => <li key={f}>{f}</li>)}</ul></div>}
          </section>
          {d.total > 0 && (
            <section className="vp-caja">
              <header><h3>Repuestos que pidió</h3><strong>{d.listos} de {d.total} listos</strong></header>
              <BarraVida valor={Math.round((d.listos / d.total) * 100)} etiqueta={`${d.listos} de ${d.total} repuestos listos`} />
              {cambio.error && <Aviso tono="rojo">{cambio.error}</Aviso>}
              {grupos.map(([nombre, piezas]) => <div key={nombre} className="ga-pedidos"><h4>{nombre}</h4><ul>{piezas.map((p) => <Pieza key={p.id} pieza={p} precio={precios[p.id]} abierto={abierto} elegible={abierto && porComprar.length > 1 && porComprar.includes(p)} elegida={elegidas.includes(p.id)} onElegir={() => alternar(p.id)} ocupado={cambio.ocupado} onCambiar={cambiar} onIr={ir} acciones={(accion) => ejecutar({ ...accion, diagnosticoId: d.id })} />)}</ul></div>)}
              {estimado.cuentan.length > 0 && (
                <footer className="ga-estimado">
                  <div><strong>Estimado de lo que falta</strong><b>{estimado.calculando ? 'Calculando…' : estimado.total != null ? formatCLP(estimado.total) : 'Sin precios'}</b></div>
                  <p className="ga-apoyo">Promedio de las publicaciones de RepuesTop para tu auto; el precio final depende de la que elijas.{!estimado.calculando && estimado.sinPrecio > 0 && ` No incluye ${estimado.sinPrecio === 1 ? '1 repuesto' : `${estimado.sinPrecio} repuestos`} sin precio publicado.`}</p>
                  {abierto && porComprar.length > 1 && <button type="button" className="vp-boton" onClick={() => buscar(marcadas.length ? marcadas : porComprar)}><Search size={18} aria-hidden="true" /> {marcadas.length ? (marcadas.length === 1 ? 'Buscar el elegido' : `Buscar los ${marcadas.length} elegidos`) : `Buscar todo el pack (${porComprar.length})`}</button>}
                </footer>
              )}
            </section>
          )}
          <section className={`ga-cierre ${d.estado === 'CERRADO' ? 'is-listo' : ''}`}>
            {d.estado === 'CERRADO' ? <><CheckCircle2 size={30} aria-hidden="true" /><div><h3>El taller ya registró el trabajo</h3><p>Lo encuentras en el historial de tu auto.</p></div>{mio && <button type="button" className="vp-boton" onClick={() => ir(garagePath(mio.id, 'historial'))}>Ver el historial</button>}</>
              : d.citaArregloId ? <><CalendarCheck size={30} aria-hidden="true" /><div><h3>Tu hora está pedida</h3><p>Revisa el día y conversa con el taller en la cita.</p></div><button type="button" className="vp-boton" onClick={() => ir(`${profilePath('mi_taller')}?cita=${d.citaArregloId}`)}>Ver mi cita</button></>
                : <><CalendarPlus size={30} aria-hidden="true" /><div><h3>{faltan ? 'Cuando tengas los repuestos, pide hora' : 'Todo listo para el trabajo'}</h3><p>{faltan ? 'También puedes reservar ahora y conseguirlos antes de ir.' : `${d.tallerNombre || 'El taller'} ya sabe lo que hay que hacer.`}</p></div>{puedeAgendar && <button type="button" className={`vp-boton ${faltan ? 'is-suave' : ''}`} onClick={agendar}>Pedir hora</button>}</>}
          </section>
          <Confeti clave={fiesta} />
          {capas}
        </>
      )}
    </VistaPerfil>
  );
}
