import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { borradorDeVenta, editarVenta, obtenerVenta, publicarVenta } from '../../services/ventasApi';
import { diferenciaEnVivo, posicionEnVivo } from '../../utils/ventaValor';
import { useContador, usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { permisoVender } from '../../utils/permisosTienda';
import { useGeografia, useRefrescarVentas, useYo } from './comun';

export const EQUIPAMIENTO = ['Cámara de reversa', 'Sensores de estacionamiento', 'Bluetooth', 'Aire acondicionado', 'Airbags', 'ABS', 'Techo solar', 'Llantas de aleación', 'Control crucero', 'Asientos de cuero'];
const VACIO = { precio: '', sinPrecio: false, ofertas: false, descripcion: '', fotos: [], traccion: '', equipamiento: [], telefono: '', correo: '', regionId: '', comunaId: '' };
export const celular = (texto) => String(texto || '').replace(/\D/g, '').replace(/^56(?=9\d{8})/, '').slice(0, 9);

/**
 * Publicar o editar el aviso de un auto: los datos, lo que ya sabe el Garage y el guardado. Lo usan el formulario por pasos del computador y la
 * pantalla del celular. Con `ventaId` edita; con `garageId` parte de ese auto; sin nada, se elige con `elegir(id)`. Antes de publicar dice cuánto le
 * queda, salvo que venga `avisado`; editar no gasta.
 */
export default function usePublicar({ ventaId, garageId, avisado, onListo }) {
  const { clave, conCupo } = usePermisosCuenta();
  const permiso = permisoVender(clave);
  const cupo = useContador(permiso);
  const refrescar = useRefrescarVentas();
  const editando = ventaId != null;
  const [elegido, setElegido] = useState(garageId ?? null);
  const [f, setF] = useState(VACIO);
  const [llenado, setLlenado] = useState(false);

  const yo = useYo();
  const venta = useQuery({ queryKey: ['ventas', 'editar', ventaId], queryFn: () => obtenerVenta(Number(ventaId)), enabled: editando, gcTime: 0, refetchOnWindowFocus: false });
  const autoId = editando ? venta.data?.resumen.garageVehiculoId : elegido;
  const borrador = useQuery({ queryKey: ['ventas', 'borrador', autoId], queryFn: () => borradorDeVenta(Number(autoId)), enabled: autoId != null, gcTime: 0, refetchOnWindowFocus: false });
  const b = borrador.data;

  useEffect(() => {
    if (llenado || !b || (editando && !venta.data)) return;
    const v = venta.data;
    setF((antes) => (editando ? {
      precio: v.resumen.precio == null ? '' : String(v.resumen.precio), sinPrecio: v.resumen.precio == null, ofertas: v.resumen.modalidad === 'OFERTAS', descripcion: v.descripcion || '', fotos: v.fotos,
      traccion: v.traccion || '', equipamiento: v.equipamiento, telefono: celular(v.contactoTelefono), correo: v.contactoEmail || '', regionId: String(v.regionId || ''), comunaId: String(v.comunaId || ''),
    } : { ...antes, telefono: celular(b.contactoTelefono), correo: b.contactoEmail || '', regionId: String(b.regionId || ''), comunaId: String(b.comunaId || '') }));
    setLlenado(true);
  }, [b, venta.data, editando, llenado]);

  const geografia = useGeografia(f.regionId);
  const guardado = useMutation({
    mutationFn: () => {
      const comun = {
        descripcion: f.descripcion.trim(), modalidad: f.sinPrecio || f.ofertas ? 'OFERTAS' : 'FIJO', precio: f.sinPrecio ? undefined : Number(f.precio), traccion: f.traccion || undefined,
        equipamiento: f.equipamiento, fotos: f.fotos, contactoTelefono: `+56${f.telefono}`, contactoEmail: f.correo.trim() || (editando ? '' : undefined), comunaId: Number(f.comunaId), garageAbierto: true,
      };
      return editando ? editarVenta(Number(ventaId), { ...comun, sinPrecio: f.sinPrecio || undefined }) : publicarVenta({ garageVehiculoId: b.garageVehiculoId, ...comun });
    },
    onSuccess: (detalle) => { refrescar(); onListo?.(detalle); },
  });

  const precio = Number(f.precio) || null;
  return {
    f, poner: (cambio) => setF((actual) => ({ ...actual, ...cambio })),
    editando, yo, venta, borrador, b, autoId, llenado, ...geografia,
    elegir: (id) => { setElegido(id); setLlenado(false); },
    nombre: b ? [b.marca, b.modelo, b.anio].filter(Boolean).join(' ') || b.titulo : '',
    precio, posicion: posicionEnVivo(precio, b?.valor), diferencia: diferenciaEnVivo(precio, b?.valor),
    sinCupo: Boolean(b && !editando && !b.yaPublicado && b.avisosMax != null && (b.avisosVivos ?? 0) >= b.avisosMax),
    /** `clave` es el permiso que cuenta sus avisos. */
    clave: permiso, cupo,
    guardar: () => (editando || avisado ? guardado.mutate() : conCupo(permiso, { titulo: '¿Publicar este vehículo?', boton: 'Publicar aviso', nota: 'Editarlo después no descuenta.', seguir: () => guardado.mutate() })),
    guardando: guardado.isPending, error: guardado.error, listo: guardado.data,
    fallo: venta.error || borrador.error || yo.error,
    reintentar: () => { if (venta.isError) venta.refetch(); if (borrador.isError) borrador.refetch(); if (yo.isError) yo.refetch(); },
  };
}
