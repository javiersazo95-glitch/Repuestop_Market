import React, { useEffect, useId, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { BadgePercent, Building2, CalendarDays, Car, CarFront, Check, ChevronDown, CircleDollarSign, Cog, Fuel, Gauge, LifeBuoy, Loader2, MapPin, Palette, Search, Tag, Tags, UserRound, UsersRound } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAnchoMinimo } from '../../hooks/useAnchoMinimo';
import { useAutomotora } from '../../hooks/useAutomotora';
import { profilePath } from '../../routes/paths';
import { chatsDeVentaPendientes, listarVentas, opcionesVentas } from '../../services/ventasApi';
import { ATAJOS_KM, ATAJOS_PRECIO, FILTRO_VACIO, alternar, contarFiltros, kmTexto, numeroDeCampo, parametrosDeFiltro } from '../../utils/ventas';
import { millones } from '../../utils/ventaValor';
import { BarraBuscar, Cargando, CifraViva, Elegir, ErrorVista, FiltroOpciones, SinResultados, Vacio, VistaPerfil } from '../vista';
import PublicarVehiculo from './PublicarVehiculo';
import TarjetaVehiculo from './TarjetaVehiculo';
import { conPuntos, plural, soloDigitos, useGeografia } from './comun';
import useTieneGarage from '../../hooks/useTieneGarage';

const ORDENES = [['recientes', 'Más nuevos'], ['precio_asc', 'Menor precio'], ['precio_desc', 'Mayor precio'], ['km_asc', 'Menos kilómetros'], ['anio_desc', 'Año más nuevo']].map(([id, texto]) => ({ id, texto }));
const VENDEDORES = [
  { id: 'TODOS', texto: 'Todos', icono: UsersRound, detalle: 'De personas y automotoras' },
  { id: 'PARTICULAR', texto: 'Personas', icono: UserRound, detalle: 'Trato directo con su dueño' },
  { id: 'AUTOMOTORA', texto: 'Automotoras', icono: Building2, detalle: 'Empresas verificadas' },
];

/** Campo de número que avisa al salir o con Enter, para no buscar en cada tecla. */
function Numero({ etiqueta, valor, onCambio, ejemplo, puntos }) {
  const [texto, setTexto] = useState(valor ?? '');
  useEffect(() => { setTexto(valor ?? ''); }, [valor]);
  const avisar = () => { const n = numeroDeCampo(String(texto)); if (n !== valor) onCambio(n); };
  return (
    <label className="vp-campo">{etiqueta}<input inputMode="numeric" placeholder={ejemplo} value={puntos ? conPuntos(String(texto)) : texto} onChange={(e) => setTexto(soloDigitos(e.target.value, puntos ? 10 : 4))} onBlur={avisar} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); avisar(); } }} /></label>
  );
}

const CON_BUSCADOR = 8;
const sinTildes = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Opciones de un filtro, una por línea. Cuando son muchas trae su propio buscador y se desplaza por dentro. */
function Lista({ que, opciones = [], elegidas, onElegir }) {
  const [busca, setBusca] = useState('');
  const puesta = (id) => (Array.isArray(elegidas) ? elegidas.includes(id) : elegidas === id);
  const visibles = opciones.filter((o) => sinTildes(o.etiqueta).includes(sinTildes(busca.trim())));
  if (!opciones.length) return <p className="ve-filtro-nada">Aún no hay autos con este dato.</p>;
  return (
    <>
      {opciones.length > CON_BUSCADOR && <label className="ve-filtro-buscar"><Search size={16} aria-hidden="true" /><input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={`Buscar ${que}`} aria-label={`Buscar ${que}`} /></label>}
      <div className="ve-filtro-lista" role="group" aria-label={`Elegir ${que}`}>
        {visibles.map(({ valor, etiqueta, cantidad }) => <button key={valor} type="button" aria-pressed={puesta(valor)} onClick={() => onElegir(valor)}><i aria-hidden="true"><Check size={14} /></i><span>{etiqueta}</span>{cantidad != null && <small>{cantidad}</small>}</button>)}
        {!visibles.length && <p className="ve-filtro-nada">No encontramos «{busca}».</p>}
      </div>
    </>
  );
}

/** Los filtros, cada uno en su desplegable. Se abre uno a la vez y cerrado muestra lo que se eligió. */
function Filtros({ filtro: f, cambiar }) {
  const grupo = useId();
  const { data: o } = useQuery({ queryKey: ['ventas', 'opciones', f.vendedor, f.regionId, f.marca], queryFn: () => opcionesVentas({ tipo: f.vendedor, regionId: f.regionId, marca: f.marca }), placeholderData: (antes) => antes });
  const { regiones } = useGeografia('');
  const zonas = (regiones.data || []).map((r) => ({ valor: String(r.id), etiqueta: r.nombre }));
  const nombres = (lista = [], ids) => ids.map((id) => lista.find((x) => x.valor === id)?.etiqueta || id).join(', ');
  const rango = (min, max, texto) => (min != null && max != null ? `${texto(min)} a ${texto(max)}` : min != null ? `Desde ${texto(min)}` : max != null ? `Hasta ${texto(max)}` : '');
  const varios = (id, titulo, icono, que, opciones) => ({ id, titulo, icono, puesto: nombres(opciones, f[id]), cuerpo: <Lista que={que} opciones={opciones} elegidas={f[id]} onElegir={(v) => cambiar({ [id]: alternar(f[id], v) })} /> });
  const extras = [['bajoPrecio', 'Bajaron de precio'], ['recibeOfertas', 'Reciben ofertas']];

  const filtros = [
    { id: 'marca', titulo: 'Marca y modelo', icono: Car, puesto: [f.marca && nombres(o?.marcas, [f.marca]), f.modelo && nombres(o?.modelos, [f.modelo])].filter(Boolean).join(' '),
      cuerpo: f.marca ? (
        <>
          <button type="button" className="ve-filtro-puesto" onClick={() => cambiar({ marca: '' })}><b>{nombres(o?.marcas, [f.marca])}</b> Cambiar marca</button>
          <Lista key={f.marca} que="modelo" opciones={o?.modelos} elegidas={f.modelo} onElegir={(v) => cambiar({ modelo: f.modelo === v ? '' : v })} />
        </>
      ) : <Lista key="marcas" que="marca" opciones={o?.marcas} elegidas={f.marca} onElegir={(v) => cambiar({ marca: v })} /> },
    { id: 'precio', titulo: 'Precio', icono: CircleDollarSign, puesto: rango(f.precioMin, f.precioMax, millones),
      cuerpo: (
        <>
          <FiltroOpciones titulo="Rápido" opciones={ATAJOS_PRECIO.map((n) => ({ id: n, texto: `Hasta ${millones(n)}` }))} elegidas={f.precioMax} onElegir={(n) => cambiar({ precioMax: f.precioMax === n ? null : n })} />
          <div className="vp-campos"><Numero etiqueta="Desde" ejemplo="3.000.000" puntos valor={f.precioMin} onCambio={(precioMin) => cambiar({ precioMin })} /><Numero etiqueta="Hasta" ejemplo="12.000.000" puntos valor={f.precioMax} onCambio={(precioMax) => cambiar({ precioMax })} /></div>
        </>
      ) },
    { id: 'zona', titulo: 'Dónde está', icono: MapPin, puesto: f.regionId && [nombres(zonas, [f.regionId]), f.comunaIds.length > 0 && nombres(o?.comunas, f.comunaIds)].filter(Boolean).join(': '),
      cuerpo: f.regionId ? (
        <>
          <button type="button" className="ve-filtro-puesto" onClick={() => cambiar({ regionId: '' })}><b>{nombres(zonas, [f.regionId])}</b> Cambiar región</button>
          <Lista key={f.regionId} que="comuna" opciones={o?.comunas} elegidas={f.comunaIds} onElegir={(v) => cambiar({ comunaIds: alternar(f.comunaIds, v) })} />
        </>
      ) : <Lista key="regiones" que="región" opciones={zonas} elegidas={f.regionId} onElegir={(v) => cambiar({ regionId: v })} /> },
    { id: 'anio', titulo: 'Año', icono: CalendarDays, puesto: rango(f.anioMin, f.anioMax, String),
      cuerpo: <div className="vp-campos"><Numero etiqueta="Desde" ejemplo="2015" valor={f.anioMin} onCambio={(anioMin) => cambiar({ anioMin })} /><Numero etiqueta="Hasta" ejemplo="2024" valor={f.anioMax} onCambio={(anioMax) => cambiar({ anioMax })} /></div> },
    { id: 'km', titulo: 'Kilómetros', icono: Gauge, puesto: f.kmMax != null && `Hasta ${kmTexto(f.kmMax)}`,
      cuerpo: <Lista que="kilómetros" opciones={ATAJOS_KM.map((n) => ({ valor: n, etiqueta: `Hasta ${kmTexto(n)}` }))} elegidas={f.kmMax} onElegir={(n) => cambiar({ kmMax: f.kmMax === n ? null : n })} /> },
    varios('carrocerias', 'Tipo de auto', CarFront, 'tipo', o?.carrocerias),
    varios('combustibles', 'Combustible', Fuel, 'combustible', o?.combustibles),
    varios('transmisiones', 'Caja', Cog, 'caja', o?.transmisiones),
    varios('tracciones', 'Tracción', LifeBuoy, 'tracción', o?.tracciones),
    varios('colores', 'Color', Palette, 'color', o?.colores),
    f.vendedor === 'AUTOMOTORA' && varios('automotoras', 'Automotora', Building2, 'automotora', o?.automotoras),
    { id: 'ademas', titulo: 'Oportunidades', icono: BadgePercent, puesto: extras.filter(([c]) => f[c]).map(([, t]) => t).join(', '),
      cuerpo: <Lista que="oportunidad" opciones={extras.map(([valor, etiqueta]) => ({ valor, etiqueta }))} elegidas={extras.map(([c]) => c).filter((c) => f[c])} onElegir={(c) => cambiar({ [c]: !f[c] })} /> },
  ].filter(Boolean);

  return (
    <div className="ve-desplegables">
      {filtros.map(({ id, titulo, icono: Icono, puesto, cuerpo }) => (
        <details key={id} name={grupo} className={puesto ? 'is-puesto' : ''}>
          <summary><Icono size={19} aria-hidden="true" /><span><b>{titulo}</b>{puesto && <small>{puesto}</small>}</span><ChevronDown size={18} aria-hidden="true" /></summary>
          <div className="ve-filtro-cuerpo">{cuerpo}</div>
        </details>
      ))}
    </div>
  );
}

/** Los autos a la venta de la Comunidad: buscar, filtrar, guardar y vender el propio. */
export default function Vitrina() {
  const navigate = useNavigate();
  const { esAutomotora } = useAutomotora();
  const [params, setParams] = useSearchParams();
  const [busqueda, setBusqueda] = useState(params.get('q') || '');
  const [q, setQ] = useState(busqueda);
  const [orden, setOrden] = useState('recientes');
  const [filtro, setFiltro] = useState(FILTRO_VACIO);
  const escritorio = useAnchoMinimo(1180);
  const puedeVender = useTieneGarage();
  const vendiendo = puedeVender && params.has('vender');
  const abrirVender = (abrir) => setParams((p) => { if (abrir) p.set('vender', '1'); else p.delete('vender'); return p; }, { replace: !abrir });

  useEffect(() => { const espera = setTimeout(() => setQ(busqueda.trim()), 350); return () => clearTimeout(espera); }, [busqueda]);

  const cambiar = (cambio) => setFiltro((actual) => {
    const nuevo = { ...actual, ...cambio };
    // Otra región deja sin sentido las comunas; otra marca, el modelo; otro vendedor, las automotoras.
    if ('regionId' in cambio) nuevo.comunaIds = [];
    if ('marca' in cambio) nuevo.modelo = '';
    if (nuevo.vendedor !== 'AUTOMOTORA') nuevo.automotoras = [];
    return nuevo;
  });
  const consulta = parametrosDeFiltro(filtro);
  const lista = useInfiniteQuery({
    queryKey: ['ventas', 'lista', filtro.vendedor, q, orden, consulta], initialPageParam: 0, placeholderData: (antes) => antes,
    queryFn: ({ pageParam }) => listarVentas({ tipo: filtro.vendedor, q, orden, pagina: pageParam, filtro: consulta }),
    getNextPageParam: (ultima, paginas) => (ultima.hayMas ? paginas.length : undefined),
  });
  const { data: total } = useQuery({ queryKey: ['ventas', 'opciones', 'TODOS', '', ''], queryFn: () => opcionesVentas({ tipo: 'TODOS' }) });
  const { data: sinLeer = 0 } = useQuery({ queryKey: ['ventas', 'chats', 'pendientes'], queryFn: chatsDeVentaPendientes });

  const autos = [...new Map((lista.data?.pages || []).flatMap((p) => p.items).map((v) => [v.id, v])).values()];
  const activos = contarFiltros({ ...filtro, vendedor: 'TODOS' });
  const buscando = Boolean(q || activos || filtro.vendedor !== 'TODOS');
  const limpiar = () => { setFiltro(FILTRO_VACIO); setBusqueda(''); };
  const quitarFiltros = () => setFiltro({ ...FILTRO_VACIO, vendedor: filtro.vendedor });
  const oferta = autos.find((v) => !v.propio && v.sello?.posicion === 'BAJO');
  const misVentas = profilePath(esAutomotora ? 'bandeja' : 'mis_ventas');

  let consejo;
  if (sinLeer > 0) consejo = { texto: `Tienes ${plural(sinLeer, 'mensaje')} sin leer por autos que te interesan. Responde pronto para que no te lo ganen.`, boton: 'Ver mis chats', alTocar: () => navigate(`${misVentas}?ver=${esAutomotora ? 'mis_chats' : 'chats'}`) };
  else if (oferta) consejo = { texto: `Ojo con ese ${oferta.titulo}: está ${Math.abs(oferta.sello.diferenciaPct ?? 0)}% bajo el promedio. Revisa su historial antes de decidir.`, boton: 'Verlo', alTocar: () => navigate(`/comunidad/vehiculos/${oferta.id}`) };
  else if (total) consejo = { texto: 'Antes de ir a ver un auto, mira su salud y su historial: te dicen cómo lo han cuidado. Si tienes dudas, pregunta en el aviso.' };

  return (
    <VistaPerfil perfil="comunidad" vista="vehiculos" icono={Tags} consejo={consejo}
      accion={<><button type="button" className="vp-boton is-suave" onClick={() => navigate(misVentas)}><CarFront size={18} aria-hidden="true" /> {esAutomotora ? 'Mi bandeja' : puedeVender ? 'Mis ventas y ofertas' : 'Autos que me interesan'}</button>{puedeVender && <button type="button" className="vp-boton" onClick={() => abrirVender(true)}><Tag size={18} aria-hidden="true" /> Vender mi auto</button>}</>}>
      <section className="ve-portada" aria-label="Quién vende">
        <p><strong>{total ? <CifraViva valor={total.total} /> : '…'}</strong> {total?.total === 1 ? 'auto te espera' : 'autos te esperan'}</p>
        <div role="group" aria-label="Quién vende">
          {VENDEDORES.map(({ id, texto, icono: Icono, detalle }) => (
            <button key={id} type="button" aria-pressed={filtro.vendedor === id} onClick={() => cambiar({ vendedor: id })}><Icono size={24} aria-hidden="true" /><span><b>{texto}</b><small>{detalle}</small></span></button>
          ))}
        </div>
      </section>

      <div className="ve-vitrina">
        {escritorio && (
          <aside className="ve-filtros" aria-label="Filtrar los autos">
            <header><h3>Filtros</h3>{activos > 0 && <button type="button" className="vp-enlace" onClick={quitarFiltros}>Quitar ({activos})</button>}</header>
            <Filtros filtro={filtro} cambiar={cambiar} />
          </aside>
        )}
        <div className="ve-resultados">
          <BarraBuscar valor={busqueda} onCambio={setBusqueda} placeholder="Busca por marca, modelo o año" activos={activos} onLimpiar={quitarFiltros} filtros={!escritorio && <Filtros filtro={filtro} cambiar={cambiar} />}>
            <Elegir etiqueta="Orden" valor={orden} opciones={ORDENES} onCambio={setOrden} />
          </BarraBuscar>

          {lista.isPending ? <Cargando texto="Buscando autos…" /> : lista.isError ? <ErrorVista onReintentar={lista.refetch}>{lista.error.message}</ErrorVista> : !autos.length ? (
            buscando ? <SinResultados que="autos así" onLimpiar={limpiar} /> : (
              <Vacio icono={CarFront} titulo="Aún no hay autos a la venta" accion={puedeVender && <button type="button" className="vp-boton" onClick={() => abrirVender(true)}>Vender mi auto</button>}>{puedeVender ? 'Sé la primera persona en publicar el suyo.' : 'Vuelve pronto: aquí aparecen los de personas y automotoras.'}</Vacio>
            )
          ) : (
            <>
              <div className={`ve-grilla ${lista.isPlaceholderData ? 'is-esperando' : ''}`} aria-live="polite" aria-busy={lista.isPlaceholderData}>
                {autos.map((venta, i) => <TarjetaVehiculo key={venta.id} venta={venta} orden={i} />)}
              </div>
              {lista.hasNextPage && <button type="button" className="vp-boton is-suave ve-ver-mas" disabled={lista.isFetchingNextPage} onClick={() => lista.fetchNextPage()}>{lista.isFetchingNextPage && <Loader2 className="spin" size={18} aria-hidden="true" />} Ver más autos</button>}
            </>
          )}
        </div>
      </div>
      {vendiendo && <PublicarVehiculo onCerrar={() => abrirVender(false)} />}
    </VistaPerfil>
  );
}
