import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { opcionesVentas } from '../../../services/ventasApi';
import { ATAJOS_KM, ATAJOS_PRECIO, alternar, contarFiltros, kmTexto, numeroDeCampo, precioTexto } from '../../../utils/ventas';
import { conPuntos, plural, soloDigitos, useGeografia } from '../../ventas/comun';
import { Boton, Campo, Chip, Hoja, Ico, Txt } from '../ui';

const VISIBLES = 8;
const VENDEDORES = [['TODOS', 'Todos', 'people-outline'], ['PARTICULAR', 'Solo particulares', 'person-outline'], ['AUTOMOTORA', 'Solo automotoras', 'business-outline']];

/** Chips con su cantidad. Las elegidas se ven siempre, aunque estén más abajo. */
function Opciones({ opciones, elegidas, onAlternar }) {
  const [todas, setTodas] = useState(false);
  const visibles = todas ? opciones : opciones.filter((o, i) => i < VISIBLES || elegidas.includes(o.valor));
  return (
    <div className="ap-chips">
      {visibles.map((o) => <Chip key={o.valor} activo={elegidas.includes(o.valor)} cuantos={o.cantidad} onClick={() => onAlternar(o.valor)}>{o.etiqueta}</Chip>)}
      {(opciones.length > visibles.length || todas) && <Chip aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? 'Ver menos' : `Ver todas (${opciones.length})`}</Chip>}
    </div>
  );
}

/** Campo de número que se aplica al salir de él, para no buscar en cada tecla. */
function Numero({ etiqueta, valor, ejemplo, puntos, onAplicar }) {
  const [texto, setTexto] = useState(valor ?? '');
  useEffect(() => { setTexto(valor ?? ''); }, [valor]);
  const aplicar = () => { const n = numeroDeCampo(String(texto)); if (n !== valor) onAplicar(n); };
  return <Campo etiqueta={etiqueta}><input inputMode="numeric" placeholder={ejemplo} value={puntos ? conPuntos(String(texto)) : texto} onChange={(e) => setTexto(soloDigitos(e.target.value, puntos ? 10 : 4))} onBlur={aplicar} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicar(); } }} /></Campo>;
}

const Seccion = ({ icono, titulo, puesto, children }) => <section className="av-filtro"><header><i><Ico n={icono} s={15} /></i><Txt v="strong" as="h4" l={1}>{titulo}</Txt>{puesto && <Txt v="label" c="primary" l={1} className="av-filtro-puesto">{puesto}</Txt>}</header>{children}</section>;

const rango = (min, max, texto, tope) => (min == null && max == null ? '' : `${min != null ? texto(min) : 'Desde 0'} – ${max != null ? texto(max) : tope}`);
const resumen = (ids, opciones) => { if (!ids.length) return ''; const uno = opciones?.find((o) => o.valor === ids[0])?.etiqueta ?? ids[0]; return ids.length === 1 ? uno : `${uno} +${ids.length - 1}`; };

/** Los filtros de los autos a la venta. Cada control se aplica al tocarlo y solo se ofrece lo publicado; el botón de abajo cierra. */
export default function Filtros({ filtro: f, cambiar, onLimpiar, onCerrar }) {
  const { data: o } = useQuery({ queryKey: ['ventas', 'opciones', f.vendedor, f.regionId, f.marca], queryFn: () => opcionesVentas({ tipo: f.vendedor, regionId: f.regionId, marca: f.marca }), placeholderData: (antes) => antes });
  const { regiones } = useGeografia('');
  const activos = contarFiltros(f);
  const anio = String(new Date().getFullYear());
  const varias = (clave, icono, titulo) => o?.[clave]?.length > 0 && <Seccion icono={icono} titulo={titulo} puesto={resumen(f[clave], o[clave])}><Opciones opciones={o[clave]} elegidas={f[clave]} onAlternar={(v) => cambiar({ [clave]: alternar(f[clave], v) })} /></Seccion>;
  return (
    <Hoja titulo="Filtros de vehículos" bajada="Acota por ubicación, marca, carrocería, precio, año y más" icono={<i className="av-filtros-icono"><Ico n="car-sport-outline" s={20} /></i>} className="av-filtros" onCerrar={onCerrar}
      pie={<Boton ancho onClick={onCerrar}>{o ? `Ver ${plural(o.total, 'vehículo')}` : 'Ver resultados'}</Boton>}>
      <div className="av-filtros-cuenta"><Txt v="caption" c={activos ? 'primary' : 'muted'} role="status">{activos ? plural(activos, 'filtro activo', 'filtros activos') : 'Sin filtros aplicados'}</Txt>{activos > 0 && <button type="button" className="av-limpiar" onClick={onLimpiar}><Ico n="refresh" s={13} /> Limpiar todo</button>}</div>

      <Seccion icono="storefront-outline" titulo="Vendedor" puesto={f.vendedor === 'PARTICULAR' ? 'Particulares' : f.vendedor === 'AUTOMOTORA' ? resumen(f.automotoras, o?.automotoras) || 'Automotoras' : ''}>
        <div className="ap-chips">{VENDEDORES.map(([id, texto, icono]) => <Chip key={id} icono={icono} activo={f.vendedor === id} onClick={() => cambiar({ vendedor: id })}>{texto}</Chip>)}</div>
        {f.vendedor === 'AUTOMOTORA' && o && (o.automotoras?.length ? <><Txt v="caption" c="muted">Automotoras</Txt><Opciones opciones={o.automotoras} elegidas={f.automotoras} onAlternar={(v) => cambiar({ automotoras: alternar(f.automotoras, v) })} /></> : <Txt v="caption" c="muted">Aún no hay automotoras publicando aquí.</Txt>)}
      </Seccion>
      <Seccion icono="location-outline" titulo="Ubicación" puesto={resumen(f.comunaIds, o?.comunas) || regiones.data?.find((r) => String(r.id) === f.regionId)?.nombre}>
        <Campo etiqueta="Región"><select value={f.regionId} onChange={(e) => cambiar({ regionId: e.target.value })}><option value="">Todo Chile</option>{(regiones.data || []).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></Campo>
        {o?.comunas?.length > 0 && <><Txt v="caption" c="muted">Comuna</Txt><Opciones opciones={o.comunas} elegidas={f.comunaIds} onAlternar={(v) => cambiar({ comunaIds: alternar(f.comunaIds, v) })} /></>}
      </Seccion>
      {o?.marcas?.length > 0 && (
        <Seccion icono="pricetag-outline" titulo="Marca y modelo" puesto={f.marca && [resumen([f.marca], o.marcas), f.modelo && resumen([f.modelo], o.modelos)].filter(Boolean).join(' · ')}>
          <Opciones opciones={o.marcas} elegidas={f.marca ? [f.marca] : []} onAlternar={(v) => cambiar({ marca: f.marca === v ? '' : v })} />
          {f.marca && o.modelos?.length > 0 && <><Txt v="caption" c="muted">Modelo</Txt><Opciones opciones={o.modelos} elegidas={f.modelo ? [f.modelo] : []} onAlternar={(v) => cambiar({ modelo: f.modelo === v ? '' : v })} /></>}
        </Seccion>
      )}
      {varias('carrocerias', 'car-outline', 'Carrocería')}
      <Seccion icono="cash-outline" titulo="Rango de precio" puesto={rango(f.precioMin, f.precioMax, precioTexto, 'Sin tope')}>
        <div className="av-dos"><Numero etiqueta="Desde" ejemplo="$0" puntos valor={f.precioMin} onAplicar={(precioMin) => cambiar({ precioMin })} /><Numero etiqueta="Hasta" ejemplo="Sin tope" puntos valor={f.precioMax} onAplicar={(precioMax) => cambiar({ precioMax })} /></div>
        {o?.precioMin != null && o.precioMax != null && <Txt v="caption" c="muted">Hay vehículos entre {precioTexto(o.precioMin)} y {precioTexto(o.precioMax)}</Txt>}
        <div className="ap-chips">{ATAJOS_PRECIO.map((p) => <Chip key={p} activo={f.precioMax === p} onClick={() => cambiar({ precioMax: f.precioMax === p ? null : p })}>Hasta {precioTexto(p)}</Chip>)}</div>
      </Seccion>
      <Seccion icono="calendar-outline" titulo="Año" puesto={rango(f.anioMin, f.anioMax, String, anio)}>
        <div className="av-dos"><Numero etiqueta="Desde" ejemplo={o?.anioMin ? String(o.anioMin) : 'Año'} valor={f.anioMin} onAplicar={(anioMin) => cambiar({ anioMin })} /><Numero etiqueta="Hasta" ejemplo={o?.anioMax ? String(o.anioMax) : anio} valor={f.anioMax} onAplicar={(anioMax) => cambiar({ anioMax })} /></div>
      </Seccion>
      <Seccion icono="speedometer-outline" titulo="Kilometraje" puesto={f.kmMax != null && `Hasta ${kmTexto(f.kmMax)}`}>
        <div className="ap-chips">{ATAJOS_KM.map((k) => <Chip key={k} activo={f.kmMax === k} onClick={() => cambiar({ kmMax: f.kmMax === k ? null : k })}>Hasta {kmTexto(k)}</Chip>)}</div>
      </Seccion>
      {varias('combustibles', 'flame-outline', 'Combustible')}
      {varias('transmisiones', 'git-compare-outline', 'Transmisión')}
      {varias('tracciones', 'trail-sign-outline', 'Tracción')}
      {varias('colores', 'color-palette-outline', 'Color')}
      <Seccion icono="sparkles-outline" titulo="Oportunidades" puesto={[f.recibeOfertas && 'Recibe ofertas', f.bajoPrecio && 'Bajó de precio'].filter(Boolean).join(' · ')}>
        <div className="ap-chips"><Chip icono="chatbubbles-outline" activo={f.recibeOfertas} onClick={() => cambiar({ recibeOfertas: !f.recibeOfertas })}>Recibe ofertas</Chip><Chip icono="trending-down-outline" activo={f.bajoPrecio} onClick={() => cambiar({ bajoPrecio: !f.bajoPrecio })}>Bajó de precio</Chip></div>
      </Seccion>
    </Hoja>
  );
}
