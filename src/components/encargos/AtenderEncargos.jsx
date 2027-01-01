import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarPlus, Clock, Inbox, PackageSearch, Send, Tag, XCircle } from 'lucide-react';
import { getAuctionMetrics, getAuctions, getMyAuctionOffers } from '../../services/auctionApi';
import { timeSince } from '../../services/faultApi';
import { resolveMediaUrl } from '../../services/api';
import { auctionDetailPath, profilePath } from '../../routes/paths';
import { useAuth } from '../../context/AuthContext';
import { consejoAtender, plural } from '../../utils/consejosPerfil';
import { cuantoQueda, dinero, etapaEncargo, OFERTA_EN_CURSO } from '../../utils/encargos';
import { MAX_SEARCH_LENGTH } from '../../utils/inputLimits';
import usePagedList from '../../hooks/usePagedList';
import { FotoRepuesto } from '../CatalogCard';
import { countBy } from '../ListFilters';
import ListPager from '../ListPager';
import Casillas from './Casillas';
import { BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, Estado, Ficha, FiltroOpciones, SinResultados, Vacio, VistaPerfil } from '../vista';
import ChapaPrioridad from '../ChapaPrioridad';
import Contador from '../planes/Contador';
import { recientesConPrioridad } from '../../utils/prioridad';
import '../../styles/vista-repuestos.css';

const HORA = 3_600_000;
const ORDENES = [{ id: 'recientes', texto: 'Los más nuevos' }, { id: 'porCerrar', texto: 'Los que cierran antes' }, { id: 'masOfertas', texto: 'Los con más ofertas' }];
const ordenar = {
  recientes: recientesConPrioridad((fila) => fila.encargo),
  porCerrar: (a, b) => new Date(a.encargo.fechaLimite) - new Date(b.encargo.fechaLimite),
  masOfertas: (a, b) => (b.encargo.totalCotizaciones || 0) - (a.encargo.totalCotizaciones || 0),
};
const TIEMPOS = [['hora', 'Menos de 1 hora'], ['hoy', 'Cierran hoy'], ['mas', 'Más de 24 horas']];
const finDelDia = (ahora) => new Date(ahora).setHours(23, 59, 59, 999);
const quedaEn = {
  hora: ({ queda }) => queda < HORA,
  hoy: ({ queda }, ahora) => ahora + queda <= finDelDia(ahora),
  mas: ({ queda }) => queda > 24 * HORA,
};
const pasa = {
  abiertos: ({ abierto }) => abierto,
  sinOfertas: ({ abierto, encargo }) => abierto && !(encargo.totalCotizaciones > 0),
  conOfertas: ({ abierto, encargo }) => abierto && encargo.totalCotizaciones > 0,
  hoy: ({ abierto, encargo }, ahora) => abierto && new Date(encargo.createdAt).toDateString() === new Date(ahora).toDateString(),
  cerrados: ({ abierto }) => !abierto,
  todos: () => true,
};

/** «Atender encargos» de la tienda: lo que buscan las personas ahora, para mandarles una oferta. */
export default function AtenderEncargos() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const esTienda = role === 'SELLER';
  const [encargos, setEncargos] = useState(null);
  const [hoy, setHoy] = useState(null);
  const [misOfertas, setMisOfertas] = useState([]);
  const [error, setError] = useState('');
  const [ahora, setAhora] = useState(() => Date.now());
  const [filtro, setFiltro] = useState('abiertos');
  const [texto, setTexto] = useState('');
  const [orden, setOrden] = useState('recientes');
  const [marcas, setMarcas] = useState([]);
  const [modelos, setModelos] = useState([]);
  const [regiones, setRegiones] = useState([]);
  const [tiempos, setTiempos] = useState([]);

  const cargar = useCallback(async () => {
    getAuctionMetrics().then(setHoy).catch(() => {});
    if (esTienda) getMyAuctionOffers().then((datos) => setMisOfertas(datos?.ofertas || [])).catch(() => {});
    try {
      const datos = await getAuctions({ estado: 'TODAS', size: 200 });
      setEncargos(datos?.content || (Array.isArray(datos) ? datos : []));
      setError('');
    } catch (err) {
      setError(err?.message || 'No pudimos cargar los encargos.');
    }
  }, [esTienda]);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    const reloj = setInterval(() => { if (document.hidden) return; setAhora(Date.now()); cargar(); }, 60 * 1000);
    return () => clearInterval(reloj);
  }, [cargar]);

  const filas = useMemo(() => (encargos || []).map((encargo) => {
    const queda = new Date(encargo.fechaLimite).getTime() - ahora;
    return { encargo, queda, abierto: encargo.estado === 'ACTIVA' && queda > 0 };
  }), [encargos, ahora]);
  const yaOferte = useMemo(() => new Set(misOfertas.map((item) => item.necesidad.id)), [misOfertas]);
  const enCurso = misOfertas.filter((item) => OFERTA_EN_CURSO.includes(item.oferta.estado)).length;
  const cuantos = (id) => filas.filter((fila) => pasa[id](fila, ahora)).length;
  const deEstado = filas.filter((fila) => pasa[filtro](fila, ahora));

  const busca = texto.trim().toLowerCase();
  const visibles = deEstado.filter(({ encargo, queda, abierto }) => (!busca || `${encargo.repuestoSolicitado || ''} ${encargo.marca || ''} ${encargo.modelo || ''} ${encargo.patenteAnonimizada || ''}`.toLowerCase().includes(busca))
    && (!marcas.length || marcas.includes(encargo.marca))
    && (!modelos.length || modelos.includes(encargo.modelo))
    && (!regiones.length || regiones.includes(encargo.region))
    && (!tiempos.length || (abierto && tiempos.some((t) => quedaEn[t]({ queda }, ahora))))).sort(ordenar[orden]);
  const { pageItems, pagerProps } = usePagedList(visibles, [busca, filtro, orden, marcas, modelos, regiones, tiempos].join('|'));

  const limpiar = () => { setMarcas([]); setModelos([]); setRegiones([]); setTiempos([]); };
  const abiertos = cuantos('abiertos');
  const consejo = encargos ? consejoAtender({ abiertos, sinOfertas: cuantos('sinOfertas') }) : null;
  const filtros = (
    <>
      <Casillas titulo="Marca del auto" valores={countBy(deEstado, ({ encargo }) => encargo.marca)} elegidas={marcas} onCambio={setMarcas} />
      <Casillas titulo="Modelo" valores={countBy(deEstado.filter(({ encargo }) => !marcas.length || marcas.includes(encargo.marca)), ({ encargo }) => encargo.modelo)} elegidas={modelos} onCambio={setModelos} />
      <Casillas titulo="Región" valores={countBy(deEstado, ({ encargo }) => encargo.region)} elegidas={regiones} onCambio={setRegiones} />
      {filtro !== 'cerrados' && <FiltroOpciones titulo="Cuánto tiempo queda" opciones={TIEMPOS.map(([id, nombre]) => ({ id, texto: nombre }))} elegidas={tiempos} onElegir={(id) => setTiempos((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))} />}
    </>
  );

  return (
    <VistaPerfil
      className="vr"
      vista="buscan"
      perfil="seller"
      icono={Inbox}
      consejo={consejo && { ...consejo, alTocar: () => setFiltro(consejo.filtro) }}
      accion={esTienda ? <button type="button" className="vp-boton is-suave" onClick={() => navigate(profilePath('gestion_subastas'))}><Send size={17} aria-hidden="true" /> Mis ofertas{enCurso > 0 && ` en curso (${enCurso})`}</button> : null}
    >
      {esTienda && <Contador clave="encargos.ofertar" />}
      {!encargos ? (error ? <ErrorVista onReintentar={cargar}>{error}</ErrorVista> : <Cargando texto="Cargando encargos" />)
        : !encargos.length ? <Vacio icono={PackageSearch} titulo="Hoy no hay encargos">Cuando alguien pida un repuesto, aparecerá aquí.</Vacio>
          : (
            <>
              <Contadores
                etiqueta="Filtrar encargos"
                activo={filtro}
                onElegir={(id) => { setFiltro(id); setTiempos([]); }}
                items={[
                  { id: 'abiertos', valor: abiertos, texto: 'Esperando ofertas', icono: PackageSearch },
                  { id: 'sinOfertas', valor: cuantos('sinOfertas'), texto: 'Nadie ha ofertado', icono: Inbox, tono: 'verde' },
                  { id: 'conOfertas', valor: cuantos('conOfertas'), texto: 'Ya tienen ofertas', icono: Tag, tono: 'morado' },
                  { id: 'hoy', valor: cuantos('hoy'), texto: 'Publicados hoy', icono: CalendarPlus, tono: 'ambar' },
                  { id: 'cerrados', valor: cuantos('cerrados'), texto: 'Ya cerraron', icono: XCircle, tono: 'gris' },
                ]}
              />
              <BarraBuscar valor={texto} onCambio={(v) => setTexto(v.slice(0, MAX_SEARCH_LENGTH))} placeholder="Busca por repuesto o auto" filtros={filtros} activos={marcas.length + modelos.length + regiones.length + tiempos.length} onLimpiar={limpiar}>
                <Elegir etiqueta="Ordenar" valor={orden} opciones={ORDENES} onCambio={setOrden} />
              </BarraBuscar>
              {hoy && <p className="vr-hoy">Hoy: {plural(hoy.registradasHoy ?? 0, 'encargo nuevo', 'encargos nuevos')} y {plural(hoy.ofertasHoy ?? 0, 'oferta enviada', 'ofertas enviadas')} por las tiendas.</p>}

              {!visibles.length ? (
                abiertos === 0 && filtro === 'abiertos' && !busca && !(marcas.length + modelos.length + regiones.length + tiempos.length)
                  ? <Vacio icono={PackageSearch} titulo="Ahora no hay encargos esperando ofertas" accion={<button type="button" className="vp-boton is-suave" onClick={() => setFiltro('cerrados')}>Ver los que ya cerraron</button>}>Cuando alguien pida un repuesto, aparecerá aquí.</Vacio>
                  : <SinResultados que="encargos" onLimpiar={() => { setTexto(''); limpiar(); setFiltro('todos'); }} />
              ) : (
                <div className="vp-lista">
                  {pageItems.map(({ encargo, abierto, queda }) => {
                    const oferte = yaOferte.has(encargo.id);
                    const ofertas = encargo.totalCotizaciones || 0;
                    const estado = etapaEncargo({ ...encargo, ofertasAceptadas: 0, ofertasPagadas: 0 }, ahora);
                    const camino = auctionDetailPath(encargo.id);
                    return (
                      <Ficha
                        key={encargo.id}
                        foto={encargo.fotoPrincipalUrl ? <FotoRepuesto src={resolveMediaUrl(encargo.fotoPrincipalUrl)} icono={PackageSearch} /> : undefined}
                        icono={PackageSearch}
                        arriba={[encargo.categoria, timeSince(encargo.createdAt)].filter(Boolean).join(' · ')}
                        titulo={encargo.repuestoSolicitado}
                        datos={[
                          [[encargo.marca, encargo.modelo, encargo.anio].filter(Boolean).join(' '), encargo.motor && `motor ${encargo.motor}`].filter(Boolean).join(' · '),
                          [plural(encargo.cantidad || 1, 'unidad', 'unidades'), [encargo.comuna, encargo.region].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
                          ofertas > 0 ? `${plural(ofertas, 'tienda ofertó', 'tiendas ofertaron')}` : abierto && 'Aún nadie ha ofertado',
                        ]}
                        estado={<>{encargo.prioritario && <ChapaPrioridad />}{oferte && <Estado tono="verde" icono={Send}>Ya ofertaste</Estado>}<Estado tono={estado.tono} icono={abierto ? Clock : undefined}>{abierto ? `Quedan ${cuantoQueda(queda)}` : encargo.estado === 'CANCELADA' ? 'Cancelado' : 'Cerrado'}</Estado></>}
                        precio={encargo.presupuestoMaximo ? `Hasta ${dinero(encargo.presupuestoMaximo)}` : undefined}
                        precioNota={encargo.presupuestoMaximo ? 'Quiere pagar' : 'Sin tope de precio'}
                        onAbrir={() => navigate(camino)}
                        acciones={<Link className={`vp-boton ${abierto && esTienda && !oferte ? '' : 'is-suave'}`} to={camino} aria-label={`Ver el encargo de ${encargo.repuestoSolicitado}`}>{abierto && esTienda && !oferte ? 'Ver y ofertar' : 'Ver detalle'} <ArrowRight size={17} aria-hidden="true" /></Link>}
                      />
                    );
                  })}
                </div>
              )}
              <ListPager pagerProps={pagerProps} itemLabel="encargos" />
            </>
          )}
    </VistaPerfil>
  );
}
