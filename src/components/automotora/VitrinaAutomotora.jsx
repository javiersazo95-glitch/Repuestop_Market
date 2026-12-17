import React from 'react';
import { CalendarClock, CarFront, CheckCheck, Plus, Tag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { profilePath } from '../../routes/paths';
import { kmTexto } from '../../utils/ventas';
import FotoAuto from '../garage/FotoAuto';
import { BarraBuscar, Cargando, CifraViva, Contadores, Elegir, ErrorVista, Estado, FiltroOpciones, SinResultados, Vacio } from '../vista';
import TarjetaVehiculo from '../ventas/TarjetaVehiculo';
import { mayuscula } from '../ventas/comun';
import useFlotaPublica, { useFlotaDe } from './useFlotaPublica';
import '../../styles/automotora.css';
import '../../styles/ventas.css';

const ORDENES = [['RECIENTES', 'Más nuevos'], ['MENOR', 'Menor precio'], ['MAYOR', 'Mayor precio'], ['KM', 'Menos kilómetros'], ['ANIO', 'Año más nuevo']].map(([id, texto]) => ({ id, texto }));

/** La flota de una automotora como la ve cualquiera en su perfil: lo que vende, lo que viene y lo que ya vendió. */
export default function VitrinaAutomotora({ perfil, usuarioId, esMio }) {
  const navigate = useNavigate();
  const { data, isPending, isError, refetch } = useFlotaDe(usuarioId);
  const { autos, estado, elegirEstado, busqueda, setBusqueda, orden, setOrden, filtros, poner, quitarFiltros, activos, cuantos, opciones, limpiar } = useFlotaPublica(data);
  const nombre = perfil?.automotora?.nombreFantasia || 'Esta automotora';
  if (isPending) return <Cargando texto="Cargando sus autos…" />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!data.length) {
    return <Vacio icono={CarFront} titulo={esMio ? 'Tu vitrina está vacía' : 'Aún no tiene autos'} accion={esMio && <button type="button" className="vp-boton" onClick={() => navigate(profilePath('flota'))}><Plus size={18} aria-hidden="true" /> Agregar un auto</button>}>{esMio ? 'Los autos de tu flota se muestran aquí a los compradores.' : `${nombre} todavía no muestra autos. Vuelve pronto.`}</Vacio>;
  }

  return (
    <div className="au-vitrina">
      <Contadores activo={estado} onElegir={elegirEstado} items={[
        { id: 'PUBLICADO', valor: <CifraViva valor={cuantos('PUBLICADO')} />, texto: 'a la venta', icono: Tag, tono: 'verde' },
        cuantos('SIN_PUBLICAR') > 0 && { id: 'SIN_PUBLICAR', valor: <CifraViva valor={cuantos('SIN_PUBLICAR')} />, texto: 'por llegar', icono: CalendarClock, tono: 'azul' },
        cuantos('VENDIDO') > 0 && { id: 'VENDIDO', valor: <CifraViva valor={cuantos('VENDIDO')} />, texto: cuantos('VENDIDO') === 1 ? 'ya vendido' : 'ya vendidos', icono: CheckCheck, tono: 'gris' },
      ]} />
      {data.length > 3 && (
        <BarraBuscar valor={busqueda} onCambio={setBusqueda} placeholder="Busca en sus autos" activos={activos} onLimpiar={quitarFiltros}
          filtros={<><FiltroOpciones titulo="Combustible" opciones={opciones('combustible')} elegidas={filtros.combustible} onElegir={poner('combustible')} /><FiltroOpciones titulo="Caja" opciones={opciones('transmision')} elegidas={filtros.transmision} onElegir={poner('transmision')} /><FiltroOpciones titulo="Ofertas" opciones={[{ id: true, texto: 'Solo los que reciben ofertas' }]} elegidas={filtros.ofertas} onElegir={poner('ofertas')} /></>}>
          <Elegir etiqueta="Orden" valor={orden} opciones={ORDENES} onCambio={setOrden} />
        </BarraBuscar>
      )}
      {!autos.length ? <SinResultados que="autos así" onLimpiar={limpiar} /> : (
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
