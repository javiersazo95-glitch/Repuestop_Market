import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useContador, usePermisoVender } from '../../../hooks/usePermisosCuenta';
import useTieneGarage from '../../../hooks/useTieneGarage';
import { ROUTES } from '../../../routes/paths';
import { misVentas, opcionesVentas } from '../../../services/ventasApi';
import { FILTRO_VACIO, contarFiltros } from '../../../utils/ventas';
import Candado from '../../planes/Candado';
import PublicarVehiculo from '../../ventas/PublicarVehiculo';
import { plural } from '../../ventas/comun';
import useVitrina from '../../ventas/useVitrina';
import { Boton, Buscador, Cargando, Chip, Contador, Fallo, Ico, PantallaApp, Pestanas, Txt, Vacio } from '../ui';
import Filtros from './Filtros';
import MisAvisos from './MisAvisos';
import TarjetaVenta from './TarjetaVenta';

const ORDENES = [['recientes', 'Más recientes', 'time-outline'], ['precio_asc', 'Menor precio', 'arrow-down'], ['precio_desc', 'Mayor precio', 'arrow-up'], ['km_asc', 'Menos km', 'speedometer-outline'], ['anio_desc', 'Más nuevos', 'calendar-outline']];

/** Venta de Vehículos (`app/comunidad/ventas.tsx`): todos los autos mezclados, con su precio comparado; con sesión, también los avisos propios. */
export default function Vitrina() {
  const [params, setParams] = useSearchParams();
  const { busqueda, setBusqueda, q, orden, setOrden, filtro, setFiltro, cambiar, lista, autos } = useVitrina(params.get('q') || '');
  const [filtrando, setFiltrando] = useState(false);
  const [publicar, setPublicar] = useState(null); // { ventaId } para editar
  const puedeVender = useTieneGarage();
  const { data: mias } = useQuery({ queryKey: ['ventas', 'mias'], queryFn: misVentas });
  const { data: opciones } = useQuery({ queryKey: ['ventas', 'opciones', filtro.vendedor, '', ''], queryFn: () => opcionesVentas({ tipo: filtro.vendedor }), enabled: filtro.automotoras.length > 0 });
  const conMisAvisos = puedeVender || mias?.length > 0;
  const enMias = conMisAvisos && params.get('pestana') === 'mias';
  const poner = (clave, valor, opcion) => setParams((p) => { if (valor) p.set(clave, valor); else p.delete(clave); return p; }, opcion);
  const vender = () => poner('vender', '1');
  const permiso = usePermisoVender();
  const cupo = useContador(permiso);
  const activos = contarFiltros(filtro);
  const limpiar = () => setFiltro(FILTRO_VACIO);
  const elegir = (tipo) => { poner('pestana', '', { replace: true }); cambiar({ vendedor: filtro.vendedor === tipo ? 'TODOS' : tipo }); };
  const automotoras = filtro.automotoras.length;
  const vendedor = filtro.vendedor === 'PARTICULAR' ? 'Solo particulares' : filtro.vendedor !== 'AUTOMOTORA' ? '' : !automotoras ? 'Solo automotoras' : (automotoras === 1 && opciones?.automotoras?.find((a) => a.valor === filtro.automotoras[0])?.etiqueta) || plural(automotoras, 'automotora');
  const vivos = (mias || []).filter((v) => v.estado !== 'VENDIDO').length;

  return (
    <PantallaApp titulo="Venta de Vehículos" volver={ROUTES.community} className="av-vitrina">
      <section className="av-banner">
        <img src="/venta/venta-banner.webp" width="1290" height="556" alt="Venta de Vehículos. Encuentra tu próximo auto o publica el tuyo de forma fácil y segura." />
        <button type="button" aria-pressed={filtro.vendedor === 'AUTOMOTORA'} aria-label="Ver vehículos de automotoras" onClick={() => elegir('AUTOMOTORA')} />
        <button type="button" aria-pressed={filtro.vendedor === 'PARTICULAR'} aria-label="Ver autos de particulares" onClick={() => elegir('PARTICULAR')} />
      </section>
      <div className="av-cabecera">
        {conMisAvisos && <Pestanas etiqueta="Qué avisos ver" activa={enMias ? 'mias' : 'todos'} onElegir={(id) => poner('pestana', id === 'mias' ? id : '', { replace: true })} items={[{ id: 'todos', texto: 'Todos' }, { id: 'mias', texto: 'Mis avisos' }]} />}
        {enMias ? !cupo && <Txt v="caption" c="muted">{vivos === 1 ? '1 aviso publicado' : `${vivos} avisos publicados`}</Txt> : (
          <>
            <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Marca, modelo o año" maxLength={80}>
              <button type="button" className="av-filtrar" data-activo={activos > 0 || undefined} aria-label={activos ? `Abrir filtros, ${activos} activos` : 'Abrir filtros'} onClick={() => setFiltrando(true)}><Ico n="options-outline" s={24} /><Contador n={activos} /></button>
            </Buscador>
            <div className="ap-fila" role="group" aria-label="Orden">
              {vendedor && <Chip activo quitar icono={filtro.vendedor === 'AUTOMOTORA' ? 'business-outline' : 'person-outline'} aria-label={`${vendedor}. Quitar y ver todos`} onClick={() => cambiar({ vendedor: 'TODOS' })}>{vendedor}</Chip>}
              {ORDENES.map(([id, texto, icono]) => <Chip key={id} icono={icono} activo={orden === id} onClick={() => setOrden(id)}>{texto}</Chip>)}
            </div>
          </>
        )}
      </div>

      {enMias ? <MisAvisos onVender={puedeVender ? vender : undefined} onEditar={(ventaId) => setPublicar({ ventaId })} /> : lista.isPending ? <Cargando filas={2} alto={212} /> : lista.isError && !autos.length ? <Fallo titulo="No pudimos cargar los vehículos" onReintentar={lista.refetch}>{lista.error.message}</Fallo> : !autos.length ? (
        <Vacio icono="car-sport-outline" titulo="Aún no hay vehículos a la venta" accion={activos > 0 && <Boton onClick={limpiar}>Limpiar filtros</Boton>}>{activos ? 'Ningún vehículo calza con estos filtros.' : q ? 'Prueba con otra búsqueda.' : 'Cuando alguien publique, lo verás aquí.'}</Vacio>
      ) : (
        <div className="av-lista" aria-busy={lista.isPlaceholderData}>
          {autos.map((v) => <TarjetaVenta key={v.id} venta={v} />)}
          {lista.hasNextPage && <Boton tipo="plano" alto="sm" cargando={lista.isFetchingNextPage} onClick={() => lista.fetchNextPage()}>Cargar más</Boton>}
        </div>
      )}

      {puedeVender && <button type="button" className="av-mas" aria-label="Vender mi vehículo" onClick={vender}><Ico n="add" s={24} /><Candado clave={permiso} corto /></button>}
      {filtrando && <Filtros filtro={filtro} cambiar={cambiar} onLimpiar={limpiar} onCerrar={() => setFiltrando(false)} />}
      {publicar && <PublicarVehiculo {...publicar} onCerrar={() => setPublicar(null)} />}
      {puedeVender && params.has('vender') && !publicar && <PublicarVehiculo onCerrar={() => poner('vender', '', { replace: true })} />}
    </PantallaApp>
  );
}
