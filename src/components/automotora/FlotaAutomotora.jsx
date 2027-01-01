import React, { useState } from 'react';
import { CarFront, CheckCheck, Inbox, Megaphone, PauseCircle, Plus, Tag } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { BarraBuscar, Cargando, CifraViva, Contadores, Elegir, ErrorVista, SinResultados, Vacio, VistaPerfil } from '../vista';
import PublicarVehiculo from '../ventas/PublicarVehiculo';
import { useAccionesAviso } from '../ventas/acciones';
import { plural } from '../ventas/comun';
import { useContador } from '../../hooks/usePermisosCuenta';
import { AgregarAuto, Bloqueo, CuposAutomotora, TarjetaFlota, pendientesDe, sinFotos, usePanel, usePublicarDeFlota } from './flota';

const FILTROS = {
  TODOS: () => true,
  PUBLICADOS: (a) => a.aviso?.estado === 'ACTIVO',
  PAUSADOS: (a) => a.aviso?.estado === 'PAUSADO',
  SIN_PUBLICAR: (a) => !a.aviso,
  VENDIDOS: (a) => a.aviso?.estado === 'VENDIDO',
  CON_PENDIENTES: (a) => pendientesDe(a) > 0,
  SIN_FOTOS: sinFotos,
};
const ORDENES = [['RECIENTES', 'Más nuevos'], ['PENDIENTES', 'Con pendientes'], ['VISTOS', 'Más vistos'], ['DIAS', 'Más días publicado'], ['PRECIO', 'Mayor precio']].map(([id, texto]) => ({ id, texto }));
const VALOR = { PENDIENTES: pendientesDe, VISTOS: (a) => a.aviso?.vistas ?? -1, DIAS: (a) => a.aviso?.diasPublicado ?? -1, PRECIO: (a) => a.aviso?.precio ?? -1 };
const normal = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Todos los autos de la automotora: publicar, editar, pausar o marcar vendido cada uno. `?filtro=` llega desde el panel. */
export default function FlotaAutomotora() {
  const [params, setParams] = useSearchParams();
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState('RECIENTES');
  const [ventana, setVentana] = useState(null); // 'agregar' | { garageId } | { ventaId }
  const { data: p, isPending, isError, refetch } = usePanel();
  const { hacer, ocupado, dialogo } = useAccionesAviso();
  const publicar = usePublicarDeFlota(setVentana);
  // Con un plan rigiendo, lo que cabe ya se dice arriba.
  const cupoFlota = useContador('flota.max');
  const cupoAvisos = useContador('autos.max');
  const filtro = FILTROS[params.get('filtro')] ? params.get('filtro') : 'TODOS';
  const filtrar = (id) => setParams((q) => { if (id === 'TODOS') q.delete('filtro'); else q.set('filtro', id); return q; }, { replace: true });

  if (isPending) return <VistaPerfil vista="flota" icono={CarFront}><Cargando texto="Cargando tu flota…" /></VistaPerfil>;
  if (isError) return <VistaPerfil vista="flota" icono={CarFront}><ErrorVista onReintentar={refetch} /></VistaPerfil>;

  const { flota, cupos, conteos, cuenta } = p;
  const puede = !cuenta.bloqueo;
  const texto = normal(busqueda.trim());
  let autos = flota.filter(FILTROS[filtro]).filter((a) => !texto || normal(`${a.titulo} ${a.patente ?? ''} ${a.color ?? ''}`).includes(texto));
  if (VALOR[orden]) autos = [...autos].sort((a, b) => VALOR[orden](b) - VALOR[orden](a));
  const conEspera = flota.filter(FILTROS.CON_PENDIENTES).length;
  const faltanFotos = flota.filter(sinFotos).length;
  const lento = flota.filter((a) => a.aviso?.estado === 'ACTIVO' && a.aviso.diasPublicado >= 30 && !a.aviso.ofertasRecibidas).sort((a, b) => b.aviso.diasPublicado - a.aviso.diasPublicado)[0];

  let consejo;
  if (!flota.length) consejo = { texto: 'Parte agregando tu primer auto. Solo necesitas su patente.', boton: 'Agregar un auto', alTocar: () => setVentana('agregar') };
  else if (conEspera) consejo = { texto: `${plural(conEspera, 'auto')} ${conEspera === 1 ? 'tiene' : 'tienen'} algo esperando tu respuesta.`, boton: 'Ver cuáles', alTocar: () => filtrar('CON_PENDIENTES') };
  else if (conteos.sinPublicar && puede) consejo = { texto: `Tienes ${plural(conteos.sinPublicar, 'auto')} sin publicar. Cada día fuera de la vitrina es un día sin compradores.`, boton: 'Publicarlos', alTocar: () => filtrar('SIN_PUBLICAR') };
  else if (faltanFotos) consejo = { texto: `${plural(faltanFotos, 'aviso')} ${faltanFotos === 1 ? 'usa' : 'usan'} una foto de referencia. Las fotos reales dan más confianza.`, boton: 'Ver cuáles', alTocar: () => filtrar('SIN_FOTOS') };
  else if (lento) consejo = { texto: `${lento.titulo} lleva ${lento.aviso.diasPublicado} días sin ofertas. Prueba con otro precio.`, boton: 'Editarlo', alTocar: () => setVentana({ ventaId: lento.aviso.id }) };
  else consejo = { texto: 'Tu flota está al día. Revisa de vez en cuando los precios contra el promedio.' };

  return (
    <VistaPerfil vista="flota" icono={CarFront} consejo={consejo} accion={<button type="button" className="vp-boton" onClick={() => setVentana('agregar')}><Plus size={18} aria-hidden="true" /> Agregar un auto</button>}>
      {dialogo}
      <Bloqueo cuenta={cuenta} />
      <CuposAutomotora />
      {flota.length > 0 && (
        <>
          <Contadores activo={filtro} onElegir={(id) => filtrar(filtro === id ? 'TODOS' : id)} items={[
            { id: 'TODOS', valor: <CifraViva valor={flota.length} />, texto: 'en total', icono: CarFront, tono: 'gris', detalle: cupoFlota ? undefined : cupos.vehiculosMax == null ? 'Sin límite' : `Caben ${cupos.vehiculosMax}` },
            { id: 'PUBLICADOS', valor: <CifraViva valor={conteos.publicados} />, texto: conteos.publicados === 1 ? 'publicado' : 'publicados', icono: Megaphone, tono: 'verde', detalle: cupoAvisos ? undefined : cupos.avisosMax == null ? 'Sin límite' : cupos.avisosMax === 1 ? 'Hasta 1 aviso' : `Hasta ${cupos.avisosMax} avisos` },
            { id: 'SIN_PUBLICAR', valor: <CifraViva valor={conteos.sinPublicar} />, texto: 'sin publicar', icono: Tag, tono: 'azul' },
            conteos.pausados > 0 && { id: 'PAUSADOS', valor: <CifraViva valor={conteos.pausados} />, texto: conteos.pausados === 1 ? 'pausado' : 'pausados', icono: PauseCircle, tono: 'ambar' },
            conEspera > 0 && { id: 'CON_PENDIENTES', valor: <CifraViva valor={conEspera} />, texto: 'por atender', icono: Inbox, tono: 'rojo' },
            conteos.vendidos > 0 && { id: 'VENDIDOS', valor: <CifraViva valor={conteos.vendidos} />, texto: conteos.vendidos === 1 ? 'vendido' : 'vendidos', icono: CheckCheck, tono: 'morado' },
          ]} />
          <BarraBuscar valor={busqueda} onCambio={setBusqueda} placeholder="Busca por modelo o patente"><Elegir etiqueta="Orden" valor={orden} opciones={ORDENES} onCambio={setOrden} /></BarraBuscar>
        </>
      )}
      {!flota.length ? <Vacio icono={CarFront} titulo="Aún no tienes autos" accion={<button type="button" className="vp-boton" onClick={() => setVentana('agregar')}><Plus size={18} aria-hidden="true" /> Agregar mi primer auto</button>}>Agrégalo con su patente y publícalo cuando quieras.</Vacio>
        : !autos.length ? <SinResultados que="autos así" onLimpiar={() => { setBusqueda(''); filtrar('TODOS'); }} />
          : <div className="au-flota">{autos.map((auto, i) => <TarjetaFlota key={auto.aviso?.id ?? `g${auto.garageVehiculoId}`} auto={auto} orden={i} completa ocupado={ocupado} puedePublicar={puede} onAccion={hacer} onEditar={(ventaId) => setVentana({ ventaId })} onPublicar={publicar} />)}</div>}
      {ventana === 'agregar' && <AgregarAuto cupos={cupos} onCerrar={() => setVentana(null)} onPublicar={publicar} />}
      {ventana && ventana !== 'agregar' && <PublicarVehiculo {...ventana} onCerrar={() => setVentana(null)} />}
    </VistaPerfil>
  );
}
