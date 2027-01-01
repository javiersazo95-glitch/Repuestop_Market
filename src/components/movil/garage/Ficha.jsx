import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAbiertos } from '../../../hooks/useAbiertos';
import { useAdmiteBienvenida } from '../../../hooks/usePlanGarage';
import { usePermisosCuenta } from '../../../hooks/usePermisosCuenta';
import { diagnosisPath, garagePath, profilePath } from '../../../routes/paths';
import { listarDiagnosticos, obtenerDocumentos, obtenerTasacion, quitarDelGarage } from '../../../services/garageApi';
import { misVentas } from '../../../services/ventasApi';
import { formatCLP } from '../../../utils/garage/base';
import { historialCompleto } from '../../../utils/garage/bienvenida';
import { esUrgente, formatKm, ordenarPorUrgencia, saludDePiezas, saludTone, vehiculoTitulo } from '../../../utils/garage/garage';
import { piezaDe } from '../../../utils/garage/piezas';
import { misiones as calcularMisiones } from '../../../utils/garage/repuestin';
import { K, mensajeDe, plural, useAccion, useAuto, useRefrescar } from '../../garage/comun';
import { AvisoAutoEnPausa } from '../../garage/AutosEnPausa';
import FotoAuto from '../../garage/FotoAuto';
import Candado from '../../planes/Candado';
import TarjetaPlanes from '../../planes/TarjetaPlanes';
import { useGestiones } from '../../garage/Gestiones';
import { HojaCambie, HojaEditar, HojaKm } from '../../garage/Hojas';
import AutoEnTaller, { useAutosEnTaller } from '../../garage/AutoEnTaller';
import TrabajoNuevo, { useTrabajosNuevos } from '../../garage/TrabajoNuevo';
import { useAcciones, usePermisos } from '../../garage/useAcciones';
import { Cargando, Confirmar, Estado, Fallo, Hoja, Ico, PantallaApp, Pestanas, Titulo, Txt } from '../ui';
import { Anillo, ATENCION, Ayuda, faltaDe, Opcion, Patente } from './comunes';
import Funciones from './Funciones';
import SelectorAuto from './SelectorAuto';
import { AYUDA_FUNCIONES, AYUDA_SALUD } from '../../../utils/garage/ayudas';

const SALUD = { green: ['Buena', 'checkmark-circle'], amber: ['Regular', 'alert-circle'], red: ['Crítica', 'alert-circle'], neutral: ['Sin datos', 'alert-circle'] };
const MISION = { urgente: ['flame', 'red'], pronto: ['time', 'amber'], dato: ['help-buoy', 'blue'] };

/** Sobre el fondo del taller: nombre, datos, kilometraje y patente; a la derecha, el auto; al pie, cuánto vale. */
function Cabecera({ auto, tasacion, onEditar, onKm }) {
  const [valores, setValores] = useState(false);
  const valor = usePermisosCuenta().conCandado('valor.estimado', () => setValores(true));
  const t = tasacion;
  const lista = [['trending-up-outline', 'Venta promedio', t?.precioVenta], ['document-text-outline', t?.anioFiscal ? `Tasación fiscal ${t.anioFiscal}` : 'Tasación fiscal', t?.tasacionFiscal], ['business-outline', 'En automotora', t?.precioAutomotora]].filter(([, , monto]) => monto != null);
  return (
    <section className="ag-cabecera">
      <div className="ag-cabecera-alto">
        <Link to={garagePath(auto.id, 'inspeccion')} className="ag-cabecera-auto" aria-label={`${vehiculoTitulo(auto)}. Abrir la inspección del vehículo`}><FotoAuto auto={auto} alt="" perezosa={false} /></Link>
        <div className="ag-cabecera-datos">
          <div>
            <span className="ag-cabecera-nombre"><Txt v="h2" c="inverse" l={2}>{vehiculoTitulo(auto)}</Txt><button type="button" aria-label="Cambiar el nombre del vehículo" onClick={onEditar}><i><Ico n="pencil" s={13} /></i></button></span>
            <Txt v="caption" as="p">{[auto.anio, auto.version, auto.combustible].filter(Boolean).join(' · ')}</Txt>
            <button type="button" className="ag-cabecera-km" onClick={onKm} aria-label={`${formatKm(auto.kmActual)}. Actualizar el kilometraje`}><Ico n="speedometer-outline" s={20} /><Txt v="strong">{formatKm(auto.kmActual)}</Txt><Ico n="pencil" s={12} /></button>
          </div>
          <Patente>{auto.patente}</Patente>
        </div>
      </div>
      {valor.candado ? <button type="button" className="ag-cabecera-valor" onClick={valor.onClick}><Txt v="caption">Valor de tu auto</Txt><Candado clave="valor.estimado" /></button>
        : lista.length > 0 && <button type="button" className="ag-cabecera-valor" onClick={valor.onClick}><Txt v="caption">Valor aprox.</Txt><Txt v="strong" c="inverse">{formatCLP(lista[0][2])}</Txt><Txt v="label">Ver detalle</Txt><Ico n="chevron-forward" s={16} /></button>}
      {valores && (
        <Hoja titulo="Valor de tu auto" onCerrar={() => setValores(false)}>
          <ul className="ag-valores">{lista.map(([icono, nombre, monto]) => <li key={nombre}><Ico n={icono} s={20} c="var(--p)" /><Txt>{nombre}</Txt><Txt v="strong" as="b">{formatCLP(monto)}</Txt></li>)}</ul>
          <Txt v="caption" c="muted" as="p">Valores de referencia: pueden variar según el estado y el kilometraje.</Txt>
        </Hoja>
      )}
    </section>
  );
}

/** Salud del auto: el puntaje, lo próximo y las misiones, que se despliegan. */
function Salud({ piezas, misiones, diagnosticos, onInspeccionar, onMision, conMisiones }) {
  const [abiertas, setAbiertas] = useState(null);
  const [ver, setVer] = useState(null);
  const salud = saludDePiezas(piezas);
  const tono = saludTone(salud);
  const [estado, icono] = SALUD[tono] || SALUD.neutral;
  const proxima = ordenarPorUrgencia(piezas.filter((m) => m.estado !== 'SIN_DATO'))[0];
  const atencion = proxima && ATENCION[proxima.estado];
  const total = misiones.length + diagnosticos.length;
  const abierto = abiertas ?? diagnosticos.length > 0;
  const pestana = ver ?? (diagnosticos.length ? 'taller' : 'mantenciones');
  return (
    <section className="ap-carta ag-salud">
      <div className="ag-salud-arriba">
        <Anillo puntaje={salud} />
        <span><span className="ag-fila"><button type="button" className="ag-salud-abrir" onClick={() => onInspeccionar()} aria-label={`Salud general ${salud ?? 'sin datos'}, ${estado}. Abrir la inspección`}><Txt v="strong">Salud general</Txt></button><Ayuda seccion="misiones" titulo="Salud y misiones de tu auto" parrafos={AYUDA_SALUD} /></span><Estado tono={tono} icono={icono} borde>{estado}</Estado></span>
        <Ico n="chevron-forward" s={20} />
      </div>
      {proxima ? <button type="button" className={`ag-proximo es-${atencion.tono}`} onClick={() => onInspeccionar(proxima.codigo)}><i style={{ background: atencion.barra }} /><Txt v="caption" l={2}>Lo próximo: <b>{proxima.nombre}</b> <em>· {faltaDe(proxima)}</em></Txt><Ico n="chevron-forward" s={16} c="var(--gris)" /></button>
        : <Txt v="caption" c="muted" as="p">Anota el último cambio de tus piezas para ver aquí lo que viene.</Txt>}
      {conMisiones && (
        <>
          <button type="button" className="ag-misiones-abrir" aria-expanded={abierto} onClick={() => setAbiertas(!abierto)}><Txt v="label" w={700} c="primary"><Ico n="flag" s={16} /> {plural(total, 'misión', 'misiones')}</Txt><Txt v="caption" w={700} c="primary">{abierto ? 'Ocultar' : 'Ver todas'} <Ico n={abierto ? 'chevron-up' : 'chevron-forward'} s={16} /></Txt></button>
          {abierto && (
            <div className="ag-misiones">
              {diagnosticos.length > 0 && <Pestanas etiqueta="Misiones" activa={pestana} onElegir={setVer} items={[{ id: 'mantenciones', texto: 'Mantenciones', cuantos: misiones.length }, { id: 'taller', texto: 'Del taller', cuantos: diagnosticos.length }]} />}
              {pestana === 'taller' ? diagnosticos.map((d) => {
                const faltan = d.total - d.listos;
                const listo = d.estado === 'PIEZAS_LISTAS';
                return (
                  <Link key={d.id} to={diagnosisPath(d.id)} className={`ag-diagnostico ${listo ? 'es-listo' : ''}`}>
                    <span><i><Ico n="construct" s={20} c="var(--p)" /></i><Txt v="label" l={1}>{d.tallerNombre || 'Taller'}</Txt>{d.fecha && <Txt v="caption" c="muted">{d.fecha.split('-').reverse().join('-')}</Txt>}</span>
                    <span className="ag-avance" role="img" aria-label={`${d.listos} de ${d.total} repuestos listos`}><i><b style={{ width: `${(d.listos / Math.max(1, d.total)) * 100}%` }} /></i><Txt v="label" c="muted">{d.listos} de {d.total}</Txt></span>
                    <span className="ag-paso"><Ico n={listo ? 'calendar' : d.estado === 'ARREGLO_AGENDADO' ? 'checkmark-circle' : 'cart'} s={20} c={listo ? 'var(--bien-t)' : 'var(--p)'} /><Txt v="strong" l={2}>{listo ? 'Agenda el trabajo' : d.estado === 'ARREGLO_AGENDADO' ? 'Trabajo agendado' : `Consigue ${plural(faltan, 'repuesto', 'repuestos')}`}</Txt><Ico n="chevron-forward" s={20} c="var(--gris)" /></span>
                  </Link>
                );
              }) : misiones.length === 0 ? <div className="ag-al-dia"><Ico n="trophy" s={24} c="var(--oro)" /><span><Txt v="strong">¡Todo al día!</Txt><Txt v="caption" c="muted">No hay misiones pendientes. Anota el kilometraje cada mes y Repuestín te avisa la próxima.</Txt></span></div>
                : misiones.map((m) => {
                  const [iconoMision, tonoMision] = MISION[m.tipo];
                  return <button key={m.codigo} type="button" className="ag-mision" onClick={() => onMision(m)}><i className={`ap-redondo es-${tonoMision}`}><Ico n={iconoMision} s={24} /></i><span><Txt v="strong" l={2}>{m.titulo}</Txt><Txt v="caption" c="muted" l={2}>{m.detalle}</Txt><Txt v="label" className={`ag-premio ${m.tipo === 'dato' ? '' : 'es-salud'}`}><Ico n="star" s={16} /> {m.premio}</Txt></span><Ico n="chevron-forward" s={20} c="var(--gris)" /></button>;
                })}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Publicar el auto (o ver el aviso que ya tiene) o entregarle la llave a quien lo compró. */
function HojaVender({ auto, onCerrar }) {
  const ir = useNavigate();
  const { data } = useQuery({ queryKey: ['ventas', 'mias'], queryFn: misVentas });
  const aviso = (Array.isArray(data) ? data : []).find((v) => v.garageVehiculoId === auto.id && v.estado !== 'VENDIDO');
  return (
    <Hoja titulo="Vender o entregar" onCerrar={onCerrar}>
      <Opcion icono="pricetag" color="var(--bien)" titulo={aviso ? 'Ver mi aviso' : 'Publicar a la venta'} onClick={() => ir(garagePath(auto.id, 'vender'))}>{aviso ? 'Tu auto ya está publicado. Revisa cómo va, edita el precio o márcalo vendido.' : `Ya tenemos los datos de tu ${vehiculoTitulo(auto)}. Solo pones precio, descripción y comuna.`}</Opcion>
      <Opcion icono="key" color="var(--oro)" titulo="Entregar la llave" onClick={() => ir(`${garagePath(auto.id, 'vender')}?ver=entregar`)}>¿Ya lo vendiste? Traspasa el Garage al comprador con todo su historial.</Opcion>
    </Hoja>
  );
}

/** La ficha de un auto en el celular (`app/garage/[id].tsx`). */
export default function Ficha({ id }) {
  const ir = useNavigate();
  const refrescar = useRefrescar();
  const permisos = usePermisos();
  const { esAutomotora } = permisos;
  const { data, error, isPending, refetch } = useAuto(id);
  const auto = data?.vehiculo;
  const piezas = data?.mantenciones || [];
  const { ejecutar, capas } = useAcciones(auto);
  const tasacion = useQuery({ queryKey: K.de(id, 'tasacion'), queryFn: () => obtenerTasacion(id), enabled: Boolean(auto) });
  const documentos = useQuery({ queryKey: K.de(id, 'documentos'), queryFn: () => obtenerDocumentos(id), enabled: Boolean(auto) });
  const admiteBienvenida = useAdmiteBienvenida(id);
  const contado = useQuery({ queryKey: K.de(id, 'contado'), queryFn: () => historialCompleto(id) });
  const diagnosticos = useQuery({ queryKey: K.de(id, 'diagnosticos'), queryFn: () => listarDiagnosticos(auto.patente), enabled: Boolean(auto) && permisos.comprador });
  const gestiones = useGestiones(auto?.patente, Boolean(auto) && permisos.comprador);
  const { abiertos: encargos } = useAbiertos('encargar', permisos.comprador);
  const { trabajos, ver: verTrabajo } = useTrabajosNuevos(auto ? [auto] : null, permisos.comprador);
  const enTaller = useAutosEnTaller(auto ? [auto] : null, permisos.comprador && !esAutomotora);
  const [hoja, setHoja] = useState(null);
  const quitar = useAccion();
  const volver = profilePath(esAutomotora ? 'flota' : 'garage');

  // Un auto recién agregado, sin ningún dato, pasa primero por la bienvenida.
  if (auto && !esAutomotora && piezas.length > 0 && piezas.every((m) => m.estado === 'SIN_DATO') && contado.data === false && admiteBienvenida) return <Navigate to={garagePath(id, 'bienvenida')} replace />;

  if (!auto) return <PantallaApp titulo="Mi Garage" volver={volver}>{isPending ? <Cargando filas={4} /> : <Fallo titulo="No encontramos este auto" onReintentar={refetch}>{mensajeDe(error)}</Fallo>}</PantallaApp>;

  const citas = gestiones.filter((g) => g.clave.startsWith('c')).length;
  const fallas = gestiones.filter((g) => g.clave.startsWith('f')).length;
  const urgentes = piezas.filter(esUrgente).length;
  const pronto = piezas.filter((m) => m.estado === 'PRONTO').length;
  const papeles = Array.isArray(documentos.data) ? documentos.data : [];
  const papel = papeles.find((d) => d.estado === 'VENCIDO') || papeles.find((d) => d.estado === 'PRONTO');
  const revision = papeles.find((d) => d.tipo === 'REVISION_TECNICA');
  const a = (tipo) => () => ejecutar({ tipo });
  const grupos = [
    ['Cuidar mi auto', [
      { imagen: 'inspeccion', texto: 'Inspeccionar', nombre: 'Inspeccionar piezas', detalle: urgentes ? plural(urgentes, 'urgente', 'urgentes') : pronto ? `${pronto} pronto` : 'Todo al día', alerta: urgentes ? 'roja' : pronto ? 'ambar' : null, alTocar: a('inspeccionar') },
      permisos.falla && { imagen: 'falla', texto: 'Registrar falla', detalle: fallas ? plural(fallas, 'falla', 'fallas') : undefined, alTocar: a('falla') },
      permisos.agendar && { imagen: 'agendamientos', texto: 'Agendar', nombre: 'Agendar en un taller', detalle: citas ? plural(citas, 'pendiente', 'pendientes') : undefined, cuantos: citas, alTocar: a('agendamientos') },
      { imagen: 'historial', texto: 'Historial', nombre: 'Historial de arreglos', alTocar: a('historial') },
    ]],
    ['Repuestos', [
      permisos.buscar && { imagen: 'buscar', texto: 'Buscar', nombre: 'Buscar repuestos para tu auto', alTocar: a('buscar') },
      permisos.encargar && { imagen: 'encargar', texto: 'Encargar', nombre: 'Encargar repuesto', detalle: encargos ? `${encargos} en curso` : undefined, alTocar: a('encargar') },
      permisos.compras && { imagen: 'compras', texto: 'Mis compras', alTocar: a('compras') },
      !esAutomotora && { imagen: 'repuestin', texto: 'Repuestín', nombre: 'Repuestín, tu mecánico', alTocar: a('repuestin') },
    ]],
    [esAutomotora ? 'Papeles' : 'Papeles y viajes', [
      { imagen: 'documentos', texto: 'Documentos', detalle: papel ? (papel.estado === 'VENCIDO' ? `${papel.nombre.split(' ')[0]} vencido` : `${papel.nombre.split(' ')[0]} en ${papel.dias} días`) : revision?.dias != null ? `RT en ${revision.dias} días` : 'Al día', alerta: papel ? (papel.estado === 'VENCIDO' ? 'roja' : 'ambar') : null, alTocar: a('documentos') },
      { imagen: 'llave', texto: 'Llave digital', detalle: auto.modoLlave === 'ABIERTO' ? 'Abierta' : 'Cerrada', alTocar: a('llave') },
      { imagen: 'vender', texto: 'Vender o entregar', alTocar: () => setHoja('vender') },
      !esAutomotora && { imagen: 'viaje', texto: 'Planificador de viaje', detalle: 'En la app', alTocar: a('viaje') },
    ]],
  ].map(([titulo, lista]) => [titulo, lista.filter(Boolean)]);
  const inspeccionar = (codigo) => ejecutar(codigo ? { tipo: 'inspeccionar', zona: piezaDe(codigo).zona, codigo } : { tipo: 'inspeccionar' });

  return (
    <PantallaApp titulo={vehiculoTitulo(auto)} volver={volver}>
      <div className="ag-cabecera-caja"><Cabecera auto={auto} tasacion={tasacion.data} onEditar={() => setHoja('editar')} onKm={() => setHoja('km')} /><SelectorAuto id={auto.id} /></div>
      <AvisoAutoEnPausa id={auto.id} />
      <AutoEnTaller items={enTaller} />
      <TrabajoNuevo trabajos={trabajos} onVer={verTrabajo} />
      {!esAutomotora && <div className="ag-viaje-fila"><Link to={garagePath(id, 'viaje')}><Ico n="navigate-outline" s={20} c="var(--p)" /><Txt c="muted" l={1}>¿A dónde vas? Planifícalo en la app</Txt></Link><Link to={garagePath(id, 'viaje')}><Ico n="time-outline" s={16} c="var(--p)" /><Txt v="caption" c="primary">Mis viajes</Txt></Link></div>}
      <Titulo chico icono="apps" color="var(--p)" derecha={<Ayuda seccion="funciones" titulo="Funciones del Garage" parrafos={AYUDA_FUNCIONES} />}>Funciones del Garage</Titulo>
      <Funciones grupos={grupos} />
      <Salud piezas={piezas} misiones={calcularMisiones(piezas, 3)} diagnosticos={(Array.isArray(diagnosticos.data) ? diagnosticos.data : []).filter((d) => d.estado !== 'CERRADO')} conMisiones={!esAutomotora} onInspeccionar={inspeccionar} onMision={(m) => (m.tipo === 'dato' ? setHoja(piezas.find((p) => p.codigo === m.codigo)) : inspeccionar(m.codigo))} />
      {!esAutomotora && <TarjetaPlanes />}
      <button type="button" className="ag-quitar" onClick={() => setHoja('quitar')}><Ico n="trash-outline" s={20} /> {esAutomotora ? 'Quitar de mi flota' : 'Quitar del Garage'}</button>
      {hoja === 'km' && <HojaKm vehiculo={auto} onCerrar={() => setHoja(null)} />}
      {hoja === 'editar' && <HojaEditar vehiculo={auto} onCerrar={() => setHoja(null)} />}
      {hoja === 'vender' && <HojaVender auto={auto} onCerrar={() => setHoja(null)} />}
      {hoja?.codigo && <HojaCambie id={id} pieza={hoja} onCerrar={() => setHoja(null)} />}
      {hoja === 'quitar' && <Confirmar peligro icono="trash-outline" titulo={`¿Quitar a ${vehiculoTitulo(auto)} de tu Garage?`} texto="Se quita este vehículo de tu Garage. Podrás volver a agregarlo cuando quieras." confirmar="Sí, quitar" ocupado={quitar.ocupado} error={quitar.error} onCerrar={() => setHoja(null)} onConfirmar={() => quitar.correr(async () => { await quitarDelGarage(id); ir(volver, { replace: true }); setTimeout(() => refrescar(id), 60); })} />}
      {capas}
    </PantallaApp>
  );
}
