import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, CarFront, CheckCheck, Plus, Tag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { profilePath } from '../../routes/paths';
import { flotaDeAutomotora } from '../../services/ventasApi';
import { kmTexto } from '../../utils/ventas';
import FotoAuto from '../garage/FotoAuto';
import { BarraBuscar, Cargando, CifraViva, Contadores, Elegir, ErrorVista, Estado, FiltroOpciones, SinResultados, Vacio } from '../vista';
import TarjetaVehiculo from '../ventas/TarjetaVehiculo';
import { mayuscula } from '../ventas/comun';
import '../../styles/automotora.css';
import '../../styles/ventas.css';

const ORDENES = [['RECIENTES', 'Más nuevos'], ['MENOR', 'Menor precio'], ['MAYOR', 'Mayor precio'], ['KM', 'Menos kilómetros'], ['ANIO', 'Año más nuevo']].map(([id, texto]) => ({ id, texto }));
const PESO = { PUBLICADO: 0, SIN_PUBLICAR: 1, VENDIDO: 2 };
const normal = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const SIN_FILTROS = { combustible: '', transmision: '', ofertas: false };
const COMPARAR = {
  RECIENTES: (a, b) => (b.aviso?.creadoEn ?? '').localeCompare(a.aviso?.creadoEn ?? ''),
  MENOR: (a, b) => (a.aviso?.precio ?? Infinity) - (b.aviso?.precio ?? Infinity) || 0,
  MAYOR: (a, b) => (b.aviso?.precio ?? -1) - (a.aviso?.precio ?? -1),
  KM: (a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) || 0,
  ANIO: (a, b) => (b.anio ?? 0) - (a.anio ?? 0),
};

/** La flota de una automotora como la ve cualquiera en su perfil: lo que vende, lo que viene y lo que ya vendió. */
export default function VitrinaAutomotora({ perfil, usuarioId, esMio }) {
  const navigate = useNavigate();
  const [estado, setEstado] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState('RECIENTES');
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['automotora', 'vitrina', Number(usuarioId)], queryFn: () => flotaDeAutomotora(Number(usuarioId)) });
  const nombre = perfil?.automotora?.nombreFantasia || 'Esta automotora';
  if (isPending) return <Cargando texto="Cargando sus autos…" />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!data.length) {
    return <Vacio icono={CarFront} titulo={esMio ? 'Tu vitrina está vacía' : 'Aún no tiene autos'} accion={esMio && <button type="button" className="vp-boton" onClick={() => navigate(profilePath('flota'))}><Plus size={18} aria-hidden="true" /> Agregar un auto</button>}>{esMio ? 'Los autos de tu flota se muestran aquí a los compradores.' : `${nombre} todavía no muestra autos. Vuelve pronto.`}</Vacio>;
  }
  const cuantos = (e) => data.filter((a) => a.estado === e).length;
  const opciones = (campo) => [...new Set(data.map((a) => a[campo]).filter(Boolean).map((x) => mayuscula(x.toLowerCase())))].sort().map((x) => ({ id: x, texto: x }));
  const q = normal(busqueda.trim());
  const autos = data.filter((a) => (!estado || a.estado === estado) && (!q || normal([a.titulo, a.anio, a.combustible, a.transmision, a.color, a.carroceria].join(' ')).includes(q))
    && (!filtros.combustible || normal(a.combustible) === normal(filtros.combustible)) && (!filtros.transmision || normal(a.transmision) === normal(filtros.transmision)) && (!filtros.ofertas || a.aviso?.modalidad === 'OFERTAS'))
    .sort((a, b) => PESO[a.estado] - PESO[b.estado] || COMPARAR[orden](a, b));
  const poner = (campo) => (valor) => setFiltros((f) => ({ ...f, [campo]: f[campo] === valor ? SIN_FILTROS[campo] : valor }));
  const activos = [filtros.combustible, filtros.transmision, filtros.ofertas].filter(Boolean).length;

  return (
    <div className="au-vitrina">
      <Contadores activo={estado} onElegir={(id) => setEstado(estado === id ? '' : id)} items={[
        { id: 'PUBLICADO', valor: <CifraViva valor={cuantos('PUBLICADO')} />, texto: 'a la venta', icono: Tag, tono: 'verde' },
        cuantos('SIN_PUBLICAR') > 0 && { id: 'SIN_PUBLICAR', valor: <CifraViva valor={cuantos('SIN_PUBLICAR')} />, texto: 'por llegar', icono: CalendarClock, tono: 'azul' },
        cuantos('VENDIDO') > 0 && { id: 'VENDIDO', valor: <CifraViva valor={cuantos('VENDIDO')} />, texto: cuantos('VENDIDO') === 1 ? 'ya vendido' : 'ya vendidos', icono: CheckCheck, tono: 'gris' },
      ]} />
      {data.length > 3 && (
        <BarraBuscar valor={busqueda} onCambio={setBusqueda} placeholder="Busca en sus autos" activos={activos} onLimpiar={() => setFiltros(SIN_FILTROS)}
          filtros={<><FiltroOpciones titulo="Combustible" opciones={opciones('combustible')} elegidas={filtros.combustible} onElegir={poner('combustible')} /><FiltroOpciones titulo="Caja" opciones={opciones('transmision')} elegidas={filtros.transmision} onElegir={poner('transmision')} /><FiltroOpciones titulo="Ofertas" opciones={[{ id: true, texto: 'Solo los que reciben ofertas' }]} elegidas={filtros.ofertas} onElegir={poner('ofertas')} /></>}>
          <Elegir etiqueta="Orden" valor={orden} opciones={ORDENES} onCambio={setOrden} />
        </BarraBuscar>
      )}
      {!autos.length ? <SinResultados que="autos así" onLimpiar={() => { setBusqueda(''); setFiltros(SIN_FILTROS); setEstado(''); }} /> : (
        <div className="ve-grilla">
          {autos.map((a, i) => (a.aviso ? <TarjetaVehiculo key={a.aviso.id} venta={a.aviso} conEstado={a.estado !== 'PUBLICADO'} orden={i} /> : (
            <article key={`${a.titulo}-${i}`} className="ve-tarjeta is-pronto" style={{ '--i': Math.min(i, 11) }}>
              <div className="ve-tarjeta-foto"><FotoAuto auto={a} /></div>
              <div className="ve-tarjeta-cuerpo"><h3>{a.titulo}</h3><ul className="ve-datos">{[a.anio, kmTexto(a.km), mayuscula(a.combustible)].filter(Boolean).map((x) => <li key={x}>{x}</li>)}</ul><div className="ve-sellos"><Estado tono="azul" icono={CalendarClock}>Pronto a la venta</Estado></div></div>
            </article>
          )))}
        </div>
      )}
    </div>
  );
}
