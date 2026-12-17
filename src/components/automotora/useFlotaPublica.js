import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { flotaDeAutomotora } from '../../services/ventasApi';
import { mayuscula } from '../ventas/comun';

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
const impulso = (a) => (a.estado === 'PUBLICADO' && a.aviso?.impulsado ? 1 : 0);

/** Toda la flota de una automotora, con su estado. */
export const useFlotaDe = (usuarioId, enabled = true) => useQuery({ queryKey: ['automotora', 'vitrina', Number(usuarioId)], queryFn: () => flotaDeAutomotora(Number(usuarioId)), enabled });

/**
 * La flota como se ve en el perfil: búsqueda, filtros y orden. Primero lo publicado, luego lo que viene y al final lo vendido; con
 * `destacados`, los avisos impulsados van arriba entre los publicados.
 */
export default function useFlotaPublica(data = [], destacados) {
  const [estado, setEstado] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState('RECIENTES');
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const cuantos = (e) => data.filter((a) => a.estado === e).length;
  const opciones = (campo) => [...new Set(data.map((a) => a[campo]).filter(Boolean).map((x) => mayuscula(x.toLowerCase())))].sort().map((x) => ({ id: x, texto: x }));
  const q = normal(busqueda.trim());
  const autos = data.filter((a) => (!estado || a.estado === estado) && (!q || normal([a.titulo, a.anio, a.combustible, a.transmision, a.color, a.carroceria].join(' ')).includes(q))
    && (!filtros.combustible || normal(a.combustible) === normal(filtros.combustible)) && (!filtros.transmision || normal(a.transmision) === normal(filtros.transmision)) && (!filtros.ofertas || a.aviso?.modalidad === 'OFERTAS'))
    .sort((a, b) => PESO[a.estado] - PESO[b.estado] || (destacados ? impulso(b) - impulso(a) : 0) || COMPARAR[orden](a, b));
  const poner = (campo) => (valor) => setFiltros((f) => ({ ...f, [campo]: f[campo] === valor ? SIN_FILTROS[campo] : valor }));
  const activos = [filtros.combustible, filtros.transmision, filtros.ofertas].filter(Boolean).length;
  const elegirEstado = (id) => setEstado(estado === id ? '' : id);
  const quitarFiltros = () => setFiltros(SIN_FILTROS);
  const limpiar = () => { setBusqueda(''); quitarFiltros(); setEstado(''); };
  return { autos, estado, elegirEstado, busqueda, setBusqueda, orden, setOrden, filtros, poner, quitarFiltros, activos, cuantos, opciones, limpiar };
}
