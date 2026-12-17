import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { garagePath, profilePath, ROUTES } from '../../../routes/paths';
import { adaptCompatibleOffersPage, adaptProduct } from '../../../services/adapters';
import { getPublicProductsApi, getVehicleCatalogPartsApi } from '../../../services/api';
import { actualizarPieza, listarRegistros, obtenerDiagnostico } from '../../../services/garageApi';
import { formatCLP } from '../../../utils/garage/base';
import { fechaLarga } from '../../../utils/garage/fechas';
import { fetchMyAppointments } from '../../../services/talleresStorage';
import { K, useAccion, useAuto, useGarage } from '../../garage/comun';
import { useAcciones } from '../../garage/useAcciones';
import { Boton, Cargando, Estado, Fallo, Ico, PantallaApp, Tocable, Txt } from '../ui';
import { CategoriasTaller, nombreCategoria } from './DetalleServicio';
import { ESTADO_DIAGNOSTICO } from './diagnosticos';
import { IconoCategoria, IconoSubcategoria } from './repuestosPieza';
import { EstadoCita } from './ResumenAuto';
import '../../../styles/movil-garage-funciones.css';

const ESTADO = { PENDIENTE: ['Por buscar', 'amber', 'ellipse-outline'], EN_CARRO: ['En tu carro', 'green', 'cart'], COMPRADO: ['Comprado en RepuesTop', 'green', 'checkmark-circle'], NO_ENCONTRADO: ['No se encuentra', 'red', 'alert-circle'], LO_TENGO: ['Comprado fuera', 'neutral', 'checkmark-circle'] };
const falta = (p) => p.estado === 'PENDIENTE' || p.estado === 'NO_ENCONTRADO';
const puntos = (texto) => (texto || '').split(/\n+|(?<=[.;!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/).map((t) => t.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
const clave = (p) => `${p.categoriaNombre ?? '￿'}|${p.subcategoriaNombre ?? '￿'}|${p.nombre}`;

/** El valor promedio en RepuesTop de una pieza para el auto: null si nada tiene precio publicado. */
async function precioDe(p, d) {
  const buscar = async (filtro) => {
    if (d.vehiculoCatalogoId) return adaptCompatibleOffersPage(await getVehicleCatalogPartsApi(d.vehiculoCatalogoId, { ...filtro, anio: d.anio, size: 50 })).items;
    const r = await getPublicProductsApi({ ...filtro, compatibilidadMarca: d.marca, compatibilidadModelo: d.modelo, compatibilidadAnio: d.anio, size: 50 });
    return (r?.content || []).map(adaptProduct);
  };
  const ids = (p.subcategoriaIds || []).slice(0, 3);
  const listas = await Promise.all(ids.length ? ids.map((subcategoriaId) => buscar({ subcategoriaId })) : [buscar({ texto: p.nombre })]);
  const precios = [...new Map(listas.flat().map((x) => [x.id, x])).values()].filter((x) => !x.soloCotizacion && x.precio > 0).map((x) => x.precio);
  return precios.length ? { promedio: Math.round(precios.reduce((s, n) => s + n, 0) / precios.length), avisos: precios.length } : null;
}

/** El promedio de cada pieza por su id; `undefined` mientras se calcula. */
function usePrecios(d) {
  return useQuery({
    queryKey: ['garage', 'diagnostico', d.id, 'precios', d.items.map((p) => p.id).join()], staleTime: 300000,
    queryFn: async () => Object.fromEntries(await Promise.all(d.items.map(async (p) => [p.id, await precioDe(p, d).catch(() => null)]))),
  }).data || {};
}

/** Con el trabajo hecho: las categorías que el taller dejó al día, según el historial del auto. */
function Categorias({ id, citaId }) {
  const { data: auto } = useAuto(id);
  const { data } = useQuery({ queryKey: K.de(id, 'registros-recientes'), queryFn: () => listarRegistros(id, 0) });
  const registro = data?.find((r) => String(r.agendamientoId ?? '') === String(citaId));
  const nombres = Object.fromEntries((auto?.mantenciones || []).map((m) => [m.codigo, m.nombre]));
  return <CategoriasTaller nombres={(registro?.itemsMantencion || []).map((c) => nombreCategoria(c, nombres))} />;
}

const Apartado = ({ icono, titulo, texto }) => { const lista = puntos(texto); return <div className="af-apartado"><h3><Ico n={icono} s={20} c="var(--p)" /><Txt v="strong">{titulo}</Txt></h3><ul className={lista.length > 1 ? 'con-vinetas' : ''}>{lista.map((t, i) => <li key={i}><Txt>{t}</Txt></li>)}</ul></div>; };

/** El informe del taller: quién y cuándo, el auto, qué encontró y qué recomienda. */
function Ficha({ d }) {
  const datos = [['calendar-outline', 'Fecha', d.fecha?.slice(0, 10).split('-').reverse().join('-')], ['car-outline', 'Vehículo', d.vehiculo || [d.marca, d.modelo, d.anio].filter(Boolean).join(' ')], ['pricetag-outline', 'Patente', d.patente]].filter(([, , v]) => v);
  return (
    <section className="af-informe">
      <header><i><Ico n="construct" s={20} /></i><div><Txt v="overline" w={700} c="muted">Informe del taller</Txt><Txt v="h3" as="h2">{d.tallerNombre || 'Taller'}</Txt></div></header>
      <dl>{datos.map(([icono, nombre, valor]) => <div key={nombre}><Ico n={icono} s={20} c="var(--p)" /><Txt v="caption" c="muted" as="dt">{nombre}</Txt><Txt v="label" as="dd">{valor}</Txt></div>)}</dl>
      <Apartado icono="clipboard-outline" titulo="Diagnóstico" texto={d.diagnostico} />
      {d.observaciones && <Apartado icono="bulb-outline" titulo="Recomendaciones" texto={d.observaciones} />}
    </section>
  );
}

function Pieza({ p, precio, abierto, elegible, elegida, ocupado, onElegir, onBuscar, onCambiar }) {
  const [texto, tono, icono] = ESTADO[p.estado] || ESTADO.PENDIENTE;
  const Fila = elegible ? 'button' : 'div';
  return (
    <li>
      <Fila className="af-pedida" {...(elegible ? { type: 'button', role: 'checkbox', 'aria-checked': elegida, 'aria-label': `Elegir ${p.nombre}`, onClick: onElegir } : {})}>
        {elegible && <Ico n={elegida ? 'checkbox' : 'square-outline'} s={20} c="var(--p)" />}
        <IconoSubcategoria repuesto={p} s={44} />
        <span><Txt v="strong">{p.nombre}</Txt>{p.subcategoriaNombre && p.subcategoriaNombre.toLowerCase() !== p.nombre.toLowerCase() && <Txt v="caption" c="muted">{p.subcategoriaNombre}</Txt>}<Txt v="caption" c="muted">Cantidad: {p.cantidad}</Txt></span>
        <span className="af-promedio">{precio === undefined ? <i className="ap-giro" role="status" aria-label="Calculando el precio" /> : precio ? <><Txt v="strong" c="primary">{formatCLP(precio.promedio)}</Txt><Txt v="caption" c="muted">{p.cantidad > 1 ? 'c/u' : precio.avisos === 1 ? '1 aviso' : `${precio.avisos} avisos`}</Txt></> : <Txt v="caption" c="muted">Sin precio publicado</Txt>}</span>
      </Fila>
      {p.nota && <p className="af-nota-taller"><Ico n="chatbox-ellipses-outline" s={16} c="var(--gris)" /><Txt v="caption" c="muted">{p.nota}</Txt></p>}
      <span className={`af-pieza-estado es-${tono}`}><Ico n={icono} s={16} /><Txt v="caption" w={700}>{texto}</Txt></span>
      {abierto && falta(p) && (
        <div className="af-pieza-acciones">
          <div className="af-botones"><Boton alto="sm" icono="search" onClick={onBuscar}>{p.estado === 'PENDIENTE' ? 'Buscar' : 'Buscar de nuevo'}</Boton>{p.estado === 'PENDIENTE' && <Boton alto="sm" tipo="borde" disabled={ocupado} onClick={() => onCambiar('NO_ENCONTRADO')}>No lo encuentro</Boton>}</div>
          <button type="button" disabled={ocupado} onClick={() => onCambiar('LO_TENGO')}><Ico n="storefront-outline" s={16} /><Txt v="label">Lo compré fuera de la plataforma</Txt></button>
        </div>
      )}
      {abierto && p.estado === 'EN_CARRO' && <Boton alto="sm" tipo="borde" ancho to={ROUTES.cart}>Ir al carro</Boton>}
      {abierto && p.estado === 'LO_TENGO' && <div className="af-pieza-acciones es-azul"><button type="button" disabled={ocupado} onClick={() => onCambiar('REABRIR')}><Ico n="arrow-undo-outline" s={16} /><Txt v="label">Deshacer: aún no lo tengo</Txt></button></div>}
    </li>
  );
}

function Contenido({ d, llave }) {
  const cache = useQueryClient();
  const { role } = useAuth();
  const { data: autos } = useGarage();
  const mio = autos?.find((a) => a.patente === d.patente);
  const { ejecutar, capas } = useAcciones({ ...d, id: mio?.id, kmActual: mio?.kmActual ?? null });
  const { data: citas = [] } = useQuery({ queryKey: ['garage', 'citas'], queryFn: () => fetchMyAppointments(), enabled: Boolean(d.citaId || d.citaArregloId) });
  const cambio = useAccion();
  const precios = usePrecios(d);
  const [elegidas, setElegidas] = useState([]);

  const items = [...d.items].sort((a, b) => clave(a).localeCompare(clave(b), 'es'));
  const faltan = items.filter(falta);
  const marcadas = faltan.filter((p) => elegidas.includes(p.id));
  const perdidas = d.items.filter((p) => p.estado === 'NO_ENCONTRADO');
  const cerrado = d.estado === 'CERRADO';
  const abierto = d.esCliente && !cerrado;
  const agendado = d.estado === 'ARREGLO_AGENDADO';
  const listo = d.estado === 'PIEZAS_LISTAS';
  const cuentan = cerrado ? [] : faltan;
  const conPrecio = cuentan.filter((p) => precios[p.id]);
  const calculando = cuentan.some((p) => precios[p.id] === undefined);
  const sinPrecio = cuentan.length - conPrecio.length;
  const grupos = [...new Set(items.map((p) => p.categoriaNombre || 'Otros repuestos'))];
  const estado = ESTADO_DIAGNOSTICO[d.estado] || ESTADO_DIAGNOSTICO.ABIERTO;
  const visitas = [['Cita de diagnóstico', d.citaId], ['Cita del trabajo', d.citaArregloId]].map(([titulo, id]) => [titulo, id && citas.find((c) => String(c.id) === String(id))]).filter(([, c]) => c);
  const datos = (p) => ({ repuesto: p.nombre, subcategoriaId: p.subcategoriaId, categoriaId: p.categoriaId });
  const buscar = (lista) => ejecutar({ tipo: 'buscar', ...(lista.length === 1 ? datos(lista[0]) : {}) });
  const cambiar = (p, accion) => cambio.correr(async () => {
    cache.setQueryData(llave, await actualizarPieza(d.id, p.id, accion));
    cache.invalidateQueries({ queryKey: ['garage', 'diagnosticos'] });
    setElegidas((x) => x.filter((id) => id !== p.id));
  });
  const agendar = () => ejecutar({ tipo: 'agendar', diagnosisId: d.id, tallerId: d.tallerId, notas: `Trabajo del diagnóstico del ${fechaLarga(d.fecha?.slice(0, 10))}: ${d.items.map((p) => p.nombre).join(', ') || d.diagnostico}`.slice(0, 480) });
  return (
    <>
      <Ficha d={d} />
      <section className="af-estado-diagnostico">
        <div><Ico n="flag-outline" s={16} c="var(--p)" /><Txt v="caption" w={800}>Estado</Txt><Estado chico tono={estado.tono}>{estado.texto}</Estado></div>
        {visitas.map(([titulo, c]) => <Tocable key={titulo} to={`${profilePath('mi_taller')}?cita=${c.id}`} aria-label={`${titulo}: ver la cita`}><Ico n="calendar-outline" s={16} c="var(--gris)" /><span><Txt v="label" c="muted">{titulo}</Txt><EstadoCita cita={c} /></span><Ico n="chevron-forward" s={16} c="var(--p)" /></Tocable>)}
      </section>
      {d.total > 0 && (
        <>
          <div className="af-avance"><Txt v="h3" as="h2">Repuestos a comprar</Txt><div role="progressbar" aria-valuemin={0} aria-valuemax={d.total} aria-valuenow={d.listos} aria-label="Repuestos listos"><i><b style={{ width: `${Math.min(100, (d.listos / d.total) * 100)}%`, background: d.listos >= d.total ? 'var(--bien)' : undefined }} /></i><Txt v="label" c="muted">{d.listos} de {d.total} listos</Txt></div></div>
          {cambio.error && <Txt v="caption" c="error" as="p" role="alert">{cambio.error}</Txt>}
          <section className="af-pedidas">
            {grupos.map((g) => {
              const delGrupo = items.filter((p) => (p.categoriaNombre || 'Otros repuestos') === g);
              return (
                <div key={g}>
                  <header><IconoCategoria repuesto={delGrupo[0]} s={24} /><Txt v="label" as="h3">{g}</Txt><Txt v="caption" c="muted">Valor promedio</Txt></header>
                  <ul>{delGrupo.map((p) => <Pieza key={p.id} p={p} precio={precios[p.id]} abierto={abierto} elegible={abierto && falta(p) && faltan.length > 1} elegida={elegidas.includes(p.id)} ocupado={cambio.ocupado} onElegir={() => setElegidas((x) => (x.includes(p.id) ? x.filter((id) => id !== p.id) : [...x, p.id]))} onBuscar={() => buscar([p])} onCambiar={(accion) => cambiar(p, accion)} />)}</ul>
                </div>
              );
            })}
            {cuentan.length > 0 && <footer><div><Txt v="strong">Estimado de lo que falta</Txt><Txt v="h3" c="primary" as="b">{calculando ? 'Calculando…' : conPrecio.length ? formatCLP(conPrecio.reduce((s, p) => s + precios[p.id].promedio * p.cantidad, 0)) : 'Sin precios'}</Txt></div><Txt v="caption" c="muted" as="p">Promedio de las publicaciones de RepuesTop para tu vehículo; el precio final depende de la que elijas.{!calculando && sinPrecio > 0 && ` No incluye ${sinPrecio === 1 ? '1 repuesto' : `${sinPrecio} repuestos`} sin precio publicado.`}</Txt></footer>}
          </section>
        </>
      )}
      {abierto && perdidas.length > 0 && <section className="af-caja af-ayuda-repuestin"><Txt v="strong" as="h3">Repuestín te ayuda</Txt><Txt v="caption" c="muted" as="p">No encontramos {perdidas.map((p) => p.nombre).join(', ')}. Puede sugerirte casas de repuestos que lo podrían tener para tu vehículo, o encargarlo.</Txt><Boton tipo="tonal" ancho icono="chatbubbles-outline" onClick={() => ejecutar({ tipo: 'asistente', ...datos(perdidas[0]), descripcion: d.diagnostico })}>Hablar con Repuestín</Boton></section>}
      {cerrado && <>{mio && d.citaArregloId && <Categorias id={mio.id} citaId={d.citaArregloId} />}<Txt v="caption" c="muted" as="p" centro>El taller ya registró el trabajo: lo encuentras en el historial de tu vehículo.</Txt></>}
      {abierto && (
        <footer className="af-pie af-pie-diagnostico">
          {faltan.length > 1 && <Boton ancho icono="search" onClick={() => buscar(marcadas.length ? marcadas : faltan)}>{marcadas.length ? (marcadas.length === 1 ? 'Buscar el elegido' : `Buscar los ${marcadas.length} elegidos`) : `Buscar todo el pack (${faltan.length})`}</Boton>}
          {agendado ? <Boton ancho tipo="borde" to={`${profilePath('mi_taller')}?cita=${d.citaArregloId ?? ''}`}>Ver mi cita</Boton> : role === 'BUYER' && <Boton ancho tipo={listo ? 'primario' : 'plano'} icono={listo ? 'calendar' : undefined} onClick={agendar}>{listo ? 'Agendar el trabajo' : 'Agendar el trabajo igual'}</Boton>}
        </footer>
      )}
      {capas}
    </>
  );
}

/** El pedido del taller: su diagnóstico y los repuestos por categoría, para buscarlos y después agendar el trabajo. */
export default function Diagnostico({ id: deRuta }) {
  const { id: parametro } = useParams();
  const id = Number(deRuta ?? parametro);
  const llave = ['garage', 'diagnostico', id];
  const { data: d, error, isPending, refetch } = useQuery({ queryKey: llave, queryFn: () => obtenerDiagnostico(id), staleTime: 0 });
  const { data: autos } = useGarage();
  const mio = autos?.find((a) => a.patente === d?.patente);
  return (
    <PantallaApp titulo="Diagnóstico del taller" volver={mio ? garagePath(mio.id) : profilePath('garage')} className="af-doce af-diagnostico">
      {d ? <Contenido d={d} llave={llave} /> : isPending ? <Cargando /> : <Fallo titulo="No pudimos abrir el diagnóstico" onReintentar={refetch}>{error?.message}</Fallo>}
    </PantallaApp>
  );
}
