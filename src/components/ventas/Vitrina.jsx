import React, { useEffect, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Building2, CarFront, Loader2, Tag, Tags, UserRound, UsersRound } from 'lucide-react';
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

const ORDENES = [['recientes', 'Más nuevos'], ['precio_asc', 'Menor precio'], ['precio_desc', 'Mayor precio'], ['km_asc', 'Menos kilómetros'], ['anio_desc', 'Año más nuevo']].map(([id, texto]) => ({ id, texto }));
const VENDEDORES = [
  { id: 'TODOS', texto: 'Todos', icono: UsersRound, detalle: 'De personas y automotoras' },
  { id: 'PARTICULAR', texto: 'Personas', icono: UserRound, detalle: 'Trato directo con su dueño' },
  { id: 'AUTOMOTORA', texto: 'Automotoras', icono: Building2, detalle: 'Empresas verificadas' },
];
const conCuenta = (lista = []) => lista.map(({ valor, etiqueta, cantidad }) => ({ id: valor, texto: `${etiqueta} (${cantidad})` }));

/** Campo de número que avisa al salir o con Enter, para no buscar en cada tecla. */
function Numero({ etiqueta, valor, onCambio, ejemplo, puntos }) {
  const [texto, setTexto] = useState(valor ?? '');
  useEffect(() => { setTexto(valor ?? ''); }, [valor]);
  const avisar = () => { const n = numeroDeCampo(String(texto)); if (n !== valor) onCambio(n); };
  return (
    <label className="vp-campo">{etiqueta}<input inputMode="numeric" placeholder={ejemplo} value={puntos ? conPuntos(String(texto)) : texto} onChange={(e) => setTexto(soloDigitos(e.target.value, puntos ? 10 : 4))} onBlur={avisar} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); avisar(); } }} /></label>
  );
}

function Filtros({ filtro, cambiar }) {
  const { data: o } = useQuery({ queryKey: ['ventas', 'opciones', filtro.vendedor, filtro.regionId, filtro.marca], queryFn: () => opcionesVentas({ tipo: filtro.vendedor, regionId: filtro.regionId, marca: filtro.marca }), placeholderData: (antes) => antes });
  const { regiones } = useGeografia('');
  const grupo = (titulo, lista, campo) => <FiltroOpciones titulo={titulo} opciones={conCuenta(lista)} elegidas={filtro[campo]} onElegir={(id) => cambiar({ [campo]: alternar(filtro[campo], id) })} />;
  const lista = (etiqueta, campo, opciones, todas) => (
    <label className="vp-campo">{etiqueta}<select value={filtro[campo]} onChange={(e) => cambiar({ [campo]: e.target.value })}><option value="">{todas}</option>{opciones.map(({ id, texto }) => <option key={id} value={id}>{texto}</option>)}</select></label>
  );
  return (
    <>
      <div className="vp-campos">
        {lista('Marca', 'marca', conCuenta(o?.marcas), 'Todas las marcas')}
        {filtro.marca && lista('Modelo', 'modelo', conCuenta(o?.modelos), 'Todos los modelos')}
        {lista('Región', 'regionId', (regiones.data || []).map((r) => ({ id: String(r.id), texto: r.nombre })), 'Todo Chile')}
      </div>
      {filtro.regionId && grupo('Comuna', o?.comunas, 'comunaIds')}
      <FiltroOpciones titulo="Precio" opciones={ATAJOS_PRECIO.map((n) => ({ id: n, texto: `Hasta ${millones(n)}` }))} elegidas={filtro.precioMax} onElegir={(n) => cambiar({ precioMax: filtro.precioMax === n ? null : n })} />
      <div className="vp-campos">
        <Numero etiqueta="Precio desde" ejemplo="3.000.000" puntos valor={filtro.precioMin} onCambio={(precioMin) => cambiar({ precioMin })} />
        <Numero etiqueta="Precio hasta" ejemplo="12.000.000" puntos valor={filtro.precioMax} onCambio={(precioMax) => cambiar({ precioMax })} />
        <Numero etiqueta="Año desde" ejemplo="2015" valor={filtro.anioMin} onCambio={(anioMin) => cambiar({ anioMin })} />
        <Numero etiqueta="Año hasta" ejemplo="2024" valor={filtro.anioMax} onCambio={(anioMax) => cambiar({ anioMax })} />
      </div>
      <FiltroOpciones titulo="Kilómetros" opciones={ATAJOS_KM.map((n) => ({ id: n, texto: `Hasta ${kmTexto(n)}` }))} elegidas={filtro.kmMax} onElegir={(n) => cambiar({ kmMax: filtro.kmMax === n ? null : n })} />
      {grupo('Tipo de auto', o?.carrocerias, 'carrocerias')}
      {grupo('Combustible', o?.combustibles, 'combustibles')}
      {grupo('Caja', o?.transmisiones, 'transmisiones')}
      {grupo('Tracción', o?.tracciones, 'tracciones')}
      {grupo('Color', o?.colores, 'colores')}
      {filtro.vendedor === 'AUTOMOTORA' && grupo('Automotora', o?.automotoras, 'automotoras')}
      <FiltroOpciones titulo="Además" opciones={[{ id: 'bajoPrecio', texto: 'Bajaron de precio' }, { id: 'recibeOfertas', texto: 'Reciben ofertas' }]} elegidas={['bajoPrecio', 'recibeOfertas'].filter((c) => filtro[c])} onElegir={(c) => cambiar({ [c]: !filtro[c] })} />
    </>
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
  const vendiendo = params.has('vender');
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
      accion={<><button type="button" className="vp-boton is-suave" onClick={() => navigate(misVentas)}><CarFront size={18} aria-hidden="true" /> {esAutomotora ? 'Mi bandeja' : 'Mis ventas y ofertas'}</button><button type="button" className="vp-boton" onClick={() => abrirVender(true)}><Tag size={18} aria-hidden="true" /> Vender mi auto</button></>}>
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
              <Vacio icono={CarFront} titulo="Aún no hay autos a la venta" accion={<button type="button" className="vp-boton" onClick={() => abrirVender(true)}>Vender mi auto</button>}>Sé la primera persona en publicar el suyo.</Vacio>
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
