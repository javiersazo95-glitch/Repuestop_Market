import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { listarPublicaciones, listarSeguidos, marcarPublicacion, obtenerMiComunidad, seguirUsuario } from '../../services/comunidadApi';
import { normalizar } from '../../utils/comunidad';

/** El id de la cuenta: separa la memoria de datos, para que al cambiar de sesión no se vean los de otra persona. */
export function useCuentaId() {
  const { user } = useAuth();
  return Number(user?.userId ?? user?.id) || 0;
}

/** Cómo aparezco en la Comunidad: mis perfiles, mi alias y si ya acepté las normas. */
export function useMiComunidad() {
  const cuenta = useCuentaId();
  return useQuery({ queryKey: ['comunidad', cuenta, 'yo'], queryFn: obtenerMiComunidad, staleTime: 60_000 });
}

const cambiarEn = (dato, id, cambio) => {
  if (!dato) return dato;
  if (dato.pages) return { ...dato, pages: dato.pages.map((p) => ({ ...p, items: p.items.map((x) => (x.id === id ? cambio(x) : x)) })) };
  if (dato.publicacion?.id === id) return { ...dato, publicacion: cambio(dato.publicacion) };
  return dato;
};

/** Me gusta y guardar: se ven al instante y, si el servidor no acepta, vuelven atrás. */
export function useMarcar(alFallar) {
  const cuenta = useCuentaId();
  const cliente = useQueryClient();
  const pintar = (id, marca, activa) => cliente.setQueriesData({ queryKey: ['comunidad', cuenta] }, (dato) => cambiarEn(dato, id, (p) => (
    marca === 'guardado' ? { ...p, guardada: activa } : p.meGustaMio === activa ? p : { ...p, meGustaMio: activa, meGusta: Math.max(0, p.meGusta + (activa ? 1 : -1)) }
  )));
  const { mutate } = useMutation({
    mutationFn: ({ id, marca, activa }) => marcarPublicacion(id, marca, activa),
    onMutate: ({ id, marca, activa }) => pintar(id, marca, activa),
    onError: (e, { id, marca, activa }) => { pintar(id, marca, !activa); alFallar?.(e.message); },
    onSuccess: (_, { marca }) => { if (marca === 'guardado') cliente.invalidateQueries({ queryKey: ['comunidad', cuenta, 'publicaciones', 'guardadas'] }); },
  });
  return mutate;
}

export function useSeguidos() {
  const cuenta = useCuentaId();
  return useQuery({ queryKey: ['comunidad', cuenta, 'seguidos'], queryFn: listarSeguidos, staleTime: 30_000 });
}

/** Seguir o dejar de seguir a alguien. */
export function useSeguir(alFallar) {
  const cuenta = useCuentaId();
  const cliente = useQueryClient();
  const clavePerfil = (usuarioId) => ['comunidad', cuenta, 'persona', usuarioId];
  const claveSeguidos = ['comunidad', cuenta, 'seguidos'];
  const pintar = ({ autor, seguir, publicaciones = 0 }) => {
    cliente.setQueryData(clavePerfil(autor.usuarioId), (p) => p && ({ ...p, siguiendo: seguir, seguidores: Math.max(0, (p.seguidores || 0) + (seguir ? 1 : -1)) }));
    cliente.setQueryData(claveSeguidos, (l) => l && (seguir ? [{ autor, publicaciones, desde: new Date().toISOString() }, ...l] : l.filter((s) => s.autor.usuarioId !== autor.usuarioId)));
  };
  return useMutation({
    mutationFn: ({ autor, seguir }) => seguirUsuario(autor.usuarioId, seguir),
    onMutate: pintar,
    onError: (e, datos) => { pintar({ ...datos, seguir: !datos.seguir }); alFallar?.(e.message); },
    onSettled: (_, __, { autor }) => {
      cliente.invalidateQueries({ queryKey: claveSeguidos });
      cliente.invalidateQueries({ queryKey: clavePerfil(autor.usuarioId) });
    },
  });
}

/**
 * Publicaciones de a páginas. `clave` distingue la lista y `filtro` es lo que se pide al servidor; `buscar` filtra lo cargado (el servidor
 * no busca por texto) y trae más páginas solo mientras no haya suficientes.
 */
export function usePublicaciones({ clave = 'todas', filtro = {}, buscar = '' }) {
  const cuenta = useCuentaId();
  const { data, hasNextPage, fetchNextPage, isFetchingNextPage, ...resto } = useInfiniteQuery({
    queryKey: ['comunidad', cuenta, 'publicaciones', clave, filtro],
    queryFn: ({ pageParam }) => listarPublicaciones({ ...filtro, pagina: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (ultima, todas) => (ultima.hayMas ? todas.length : undefined),
  });
  const vistas = new Set();
  const todas = (data?.pages || []).flatMap((p) => p.items).filter((p) => !vistas.has(p.id) && vistas.add(p.id));
  const palabras = normalizar(buscar).split(/\s+/).filter(Boolean);
  const lista = palabras.length ? todas.filter((p) => { const t = normalizar([p.titulo, p.texto, p.vehiculo, p.autor.nombre].filter(Boolean).join(' ')); return palabras.every((x) => t.includes(x)); }) : todas;
  const buscandoMas = palabras.length > 0 && lista.length < 6 && hasNextPage && (data?.pages.length || 0) < 10;
  useEffect(() => { if (buscandoMas && !isFetchingNextPage) fetchNextPage(); }, [buscandoMas, isFetchingNextPage, fetchNextPage]);
  return { ...resto, lista, palabras, buscandoMas, hasNextPage, fetchNextPage, isFetchingNextPage };
}

/** Tras comentar o borrar un comentario se vuelven a pedir la publicación y las listas que la cuentan. */
export function useRecargarPublicacion(id) {
  const cuenta = useCuentaId();
  const cliente = useQueryClient();
  return () => ['publicacion', 'publicaciones', 'temas', 'sin-responder'].forEach((que) => cliente.invalidateQueries({ queryKey: ['comunidad', cuenta, que, ...(que === 'publicacion' ? [id] : [])] }));
}
