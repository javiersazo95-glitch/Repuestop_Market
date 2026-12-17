import React, { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { garagePath } from '../../../routes/paths';
import { crearRegistro, guardarDeclaracion, listarRegistros, obtenerDeclaracion, REGISTROS_POR_PAGINA } from '../../../services/garageApi';
import { arreglosDelDueno, DECLARACION_VACIA } from '../../../utils/garage/declaracion';
import { nombreVehiculo } from '../../../utils/garage/garage';
import { K, plural, useAccion, useAuto, useRefrescar } from '../../garage/comun';
import { fechaHaceMeses } from '../../garage/Hojas';
import { Boton, Cargando, Fallo, Hoja, Ico, PantallaApp, Txt, Vacio } from '../ui';
import { ArregloCard, DeclaracionFormulario, DeclaracionTarjeta, FormArreglo, TIPOS } from './arreglos';
import { Ayuda } from './comunes';
import '../../../styles/movil-garage-funciones.css';

const AYUDA = [
  'Aquí queda todo lo que se le ha hecho a tu vehículo: mantenciones, reparaciones, fallas y notas.',
  'Cuando un taller acreditado termina un servicio en RepuesTop, lo registra con el kilometraje y queda con el sello Verificado.',
  'Te sirve para ti: Repuestín lo usa para orientarte. Y si algún día quieres compartirlo (por ejemplo, para venderlo), lo haces con la llave digital.',
];

function HojaDeclaracion({ id, declaracion, onCerrar }) {
  const refrescar = useRefrescar();
  const [valor, setValor] = useState({ ...DECLARACION_VACIA, ...declaracion });
  const { ocupado, error, correr } = useAccion();
  const guardar = async () => { if (await correr(async () => { await guardarDeclaracion(id, valor); await refrescar(id); })) onCerrar(); };
  return (
    <Hoja titulo="Lo que sabes de tu vehículo" bajada="Todo es opcional. Completa la historia de tu vehículo para que Repuestín te oriente mejor. Tú decides quién ve tu Garage con la llave digital." fijo={ocupado} onCerrar={onCerrar}
      pie={<><Boton ancho cargando={ocupado} onClick={guardar}>Guardar</Boton><Boton ancho tipo="borde" disabled={ocupado} onClick={onCerrar}>Cancelar</Boton></>}>
      <DeclaracionFormulario valor={valor} onCambio={setValor} />
      {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
    </Hoja>
  );
}

function HojaArreglo({ id, onCerrar }) {
  const refrescar = useRefrescar();
  const { ocupado, error, correr } = useAccion();
  const agregar = async (a) => {
    if (await correr(async () => { await crearRegistro(id, { tipo: 'REPARACION', titulo: a.titulo, detalle: a.detalle || null, costo: a.costo, fecha: fechaHaceMeses(a.meses) }); await refrescar(id); })) onCerrar();
  };
  return (
    <Hoja titulo="Agregar un arreglo" bajada="Queda en tu historial como registro propio y Repuestín lo considera para orientarte." fijo={ocupado} onCerrar={onCerrar} pie={<Boton ancho tipo="borde" disabled={ocupado} onClick={onCerrar}>Cancelar</Boton>}>
      <FormArreglo ocupado={ocupado} onAgregar={agregar} />
      {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
    </Hoja>
  );
}

/** Los registros del auto por año: de todos o solo de talleres, por tipo y en el orden elegido. */
function Arreglos({ registros, hayMas, auto, nombres }) {
  const [origen, setOrigen] = useState('TODOS');
  const [tipo, setTipo] = useState('TODOS');
  const [antiguo, setAntiguo] = useState(false);
  if (!registros.length) return <Vacio icono="document-text-outline" titulo="Aún no hay arreglos registrados">Cuando un taller termine un servicio de este vehículo, o registres una mantención, quedará aquí.</Vacio>;
  const verificados = registros.filter((r) => r.verificado);
  const delOrigen = origen === 'TODOS' ? registros : verificados;
  const mas = hayMas ? '+' : '';
  const lista = delOrigen.filter((r) => tipo === 'TODOS' || r.tipo === tipo);
  if (antiguo) lista.reverse();
  const anios = [...new Set(lista.map((r) => r.fecha?.slice(0, 4) || 'Sin fecha'))];
  const chips = [['TODOS', 'Todos', 'apps', '#0056BF', '#EAF2FF'], ...Object.entries(TIPOS).filter(([t]) => registros.some((r) => r.tipo === t)).map(([t, [, varios, ...resto]]) => [t, varios, ...resto])];
  return (
    <>
      <div className="af-origenes" role="tablist" aria-label="Quién lo registró">
        {[['TODOS', 'Todos', 'layers-outline', registros.length], ['TALLERES', 'De talleres', 'shield-checkmark-outline', verificados.length]].map(([o, texto, icono, n]) => <button key={o} type="button" role="tab" aria-selected={o === origen} onClick={() => setOrigen(o)}><Ico n={icono} s={16} /><Txt v="caption" w={700}>{texto}</Txt><Txt v="label" w={700}>{n}{mas}</Txt></button>)}
      </div>
      <div className="af-filtros">
        <div className="af-desliza" role="group" aria-label="Tipo de registro">{chips.map(([t, texto, icono, fuerte, fondo]) => <button key={t} type="button" aria-pressed={t === tipo} style={{ '--t': fuerte, '--f': fondo }} onClick={() => setTipo(t === tipo ? 'TODOS' : t)}><Ico n={icono} s={16} /><Txt v="label">{texto}</Txt><Txt v="label">{t === 'TODOS' ? delOrigen.length : delOrigen.filter((r) => r.tipo === t).length}</Txt></button>)}</div>
        <button type="button" className="af-orden" onClick={() => setAntiguo((v) => !v)}><Ico n={antiguo ? 'arrow-up' : 'arrow-down'} s={16} /><Txt v="label">{antiguo ? 'Más antiguo' : 'Más reciente'}</Txt></button>
      </div>
      {!lista.length && <Vacio icono="shield-checkmark-outline" titulo="No hay arreglos con este filtro">Cuando un taller cierre una cita de este vehículo, el diagnóstico y el trabajo quedarán aquí.</Vacio>}
      {anios.map((a) => {
        const delAnio = lista.filter((r) => (r.fecha?.slice(0, 4) || 'Sin fecha') === a);
        return (
          <section key={a} className="af-anio">
            <header><Txt v="label" w={700} c="muted" as="h2">{a}</Txt><i /><Txt v="label" c="subtle">{plural(delAnio.length, 'registro', 'registros')}</Txt></header>
            {delAnio.map((r) => <ArregloCard key={r.id} item={r} auto={auto} nombres={nombres} abierto={r === lista[0] && !!(r.diagnostico || r.observaciones || r.repuestos?.length)} />)}
          </section>
        );
      })}
    </>
  );
}

/** El historial del auto: lo que se le ha hecho, con el sello de los talleres que lo firmaron. */
export default function Historial({ id }) {
  const { data: detalle } = useAuto(id);
  const auto = detalle?.vehiculo;
  const nombres = Object.fromEntries((detalle?.mantenciones || []).map((m) => [m.codigo, m.nombre]));
  const declaracion = useQuery({ queryKey: K.de(id, 'declaracion'), queryFn: () => obtenerDeclaracion(id) });
  const { data, error, isPending, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = useInfiniteQuery({
    queryKey: K.de(id, 'registros'), queryFn: ({ pageParam }) => listarRegistros(id, pageParam), initialPageParam: 0,
    getNextPageParam: (ultima, paginas) => (ultima.length === REGISTROS_POR_PAGINA ? paginas.length : undefined),
  });
  const [hoja, setHoja] = useState(null);
  const registros = data?.pages.flat();
  return (
    <PantallaApp titulo="Historial de arreglos" volver={garagePath(id)} lisa className="af-doce af-historial">
      {!registros ? (isPending ? <Cargando /> : <Fallo titulo="No pudimos cargar el historial" onReintentar={refetch}>{error?.message}</Fallo>) : (
        <>
          <img className="af-portada" src="/garage/historial-banner.webp" alt="" />
          <header className="af-quien-es"><div><Txt v="h3" as="h2">{auto ? nombreVehiculo(auto.marca, auto.modelo, 'Tu vehículo') : 'Tu vehículo'}</Txt>{auto && <Txt v="caption" c="muted">{[auto.patente, auto.anio].filter(Boolean).join(' • ')}</Txt>}</div><Ayuda seccion="historial" titulo="Historial de arreglos" parrafos={AYUDA} /></header>
          <DeclaracionTarjeta declaracion={declaracion.data} arreglos={arreglosDelDueno(registros).length} onEditar={() => setHoja('declaracion')} onAgregar={() => setHoja('arreglo')} />
          <Arreglos registros={registros} hayMas={hasNextPage} auto={auto} nombres={nombres} />
          {isFetchNextPageError && <Txt v="caption" c="error" as="p" role="alert">No pudimos cargar más registros.</Txt>}
          {hasNextPage && <Boton tipo="tonal" ancho iconoFin="chevron-down" cargando={isFetchingNextPage} onClick={() => fetchNextPage()}>Ver más</Boton>}
        </>
      )}
      {hoja === 'declaracion' && <HojaDeclaracion id={id} declaracion={declaracion.data} onCerrar={() => setHoja(null)} />}
      {hoja === 'arreglo' && <HojaArreglo id={id} onCerrar={() => setHoja(null)} />}
    </PantallaApp>
  );
}
