import { useQuery } from '@tanstack/react-query';
import { useAbiertos } from '../../hooks/useAbiertos';
import { useResumenCitas } from '../../hooks/useCalendarioCuenta';
import { obtenerComprasPiezas, obtenerDocumentos } from '../../services/garageApi';
import { packsDeCompras } from '../../utils/garage/desgaste';
import { esUrgente } from '../../utils/garage/garage';
import { K, plural, useAuto } from './comun';
import { usePermisos } from './useAcciones';

const F = (imagen, titulo, detalle, accion, extra) => ({ imagen, titulo, detalle, accion, ...extra });

/**
 * Todo lo que se puede hacer con un auto, en grupos, con su estado del momento. Lo usan la ficha (tarjetas) y el panel
 * lateral de escritorio. `aviso`: hay algo urgente ahí, y `cuantos`, cuánto.
 */
export function useAccesos(id) {
  const { data } = useAuto(id);
  const permisos = usePermisos();
  const { esAutomotora } = permisos;
  const vehiculo = data?.vehiculo;
  const documentos = useQuery({ queryKey: K.de(id, 'documentos'), queryFn: () => obtenerDocumentos(id), enabled: Boolean(vehiculo) });
  const compras = useQuery({ queryKey: K.de(id, 'compras'), queryFn: () => obtenerComprasPiezas(id), enabled: Boolean(vehiculo) && permisos.compras });
  const resumen = useResumenCitas(permisos.agendar)?.cliente;
  const citas = (resumen?.pendientes ?? 0) + (resumen?.aceptadas ?? 0);
  const { abiertos: fallas } = useAbiertos('falla', permisos.falla);
  const { abiertos: encargos } = useAbiertos('encargar', permisos.comprador);
  const urgentes = (data?.mantenciones || []).filter(esUrgente).length;
  const vencidos = (documentos.data || []).filter((d) => d.estado === 'VENCIDO').length;
  const pronto = (documentos.data || []).filter((d) => d.estado === 'PRONTO').length;
  const packs = packsDeCompras(compras.data || []).length;
  return [
    ['Cuidarlo', [
      F('inspeccion', 'Inspeccionar en 3D', urgentes ? plural(urgentes, 'pieza urgente', 'piezas urgentes') : 'Gíralo y mira cada pieza', { tipo: 'inspeccionar' }, { aviso: urgentes > 0, cuantos: urgentes }),
      !esAutomotora && F('repuestin', 'Hablar con Repuestín', 'Cuéntale qué le pasa', { tipo: 'repuestin' }),
      F('historial', 'Historial', 'Arreglos y mantenciones', { tipo: 'historial' }),
      permisos.falla && F('falla', 'Contar una falla', fallas ? plural(fallas, 'falla abierta', 'fallas abiertas') : 'Los talleres te orientan', { tipo: 'falla' }, { cuantos: fallas }),
      permisos.agendar && F('agendamientos', 'Agendar hora', citas ? plural(citas, 'cita por venir', 'citas por venir') : 'Tus citas y talleres', { tipo: 'agendamientos' }, { cuantos: citas }),
    ]],
    !esAutomotora && ['Repuestos', [
      F('buscar', 'Buscar repuestos', 'Solo los que le sirven', { tipo: 'buscar' }),
      permisos.encargar && F('encargar', 'Encargar uno', encargos ? plural(encargos, 'encargo en curso', 'encargos en curso') : 'Las tiendas te ofrecen', { tipo: 'encargar' }, { cuantos: encargos }),
      permisos.compras && F('compras', 'Sus compras', packs ? plural(packs, 'compra', 'compras') : 'En qué van tus pedidos', { tipo: 'compras' }),
    ]],
    ['Papeles y venta', [
      F('documentos', 'Papeles', vencidos ? plural(vencidos, 'vencido', 'vencidos') : pronto ? plural(pronto, 'por vencer', 'por vencer') : 'Revisión, permiso y SOAP', { tipo: 'documentos' }, { aviso: vencidos > 0, cuantos: vencidos }),
      F('llave', 'Llave digital', vehiculo?.modoLlave === 'ABIERTO' ? 'A la vista de todos' : 'Cerrada: solo tú', { tipo: 'llave' }),
      F('vender', 'Vender o entregar', 'Publícalo o pásalo al comprador', { tipo: 'vender' }),
      !esAutomotora && F('viaje', 'Planificador de viaje', 'Solo en la app', { tipo: 'viaje' }, { sello: 'App' }),
    ]],
  ].filter(Boolean).map(([titulo, lista]) => [titulo, lista.filter(Boolean)]);
}
