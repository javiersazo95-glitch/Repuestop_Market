import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarClock, ClipboardCheck, ClipboardList, Wrench } from 'lucide-react';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { profilePath } from '../../routes/paths';
import { contarTrabajos, ESTADOS_TRABAJO, trabajosDelTaller } from '../../utils/espacioTrabajo';
import { momentoDeCita } from '../../utils/trabajoTaller';
import Candado from '../planes/Candado';
import { Contadores } from '../vista';
import { useCitasTaller } from './useCitasTaller';

const ICONOS = { revisar: Wrench, registrar: ClipboardList, llegar: CalendarClock, registrado: ClipboardCheck };

/** En el Resumen del taller: cuántos autos tiene en cada estado y la entrada a su Espacio de trabajo. */
export default function AccesoEspacioTrabajo() {
  const navigate = useNavigate();
  const { permitido } = usePermisosCuenta();
  const { citas, ahora, cargando } = useCitasTaller();
  const cuantos = useMemo(() => contarTrabajos(trabajosDelTaller(citas, ahora)), [citas, ahora]);
  const solicitudes = useMemo(() => citas.filter((c) => momentoDeCita(c, ahora) === 'responder').length, [citas, ahora]);
  const abiertos = cuantos.revisar + cuantos.registrar + cuantos.llegar;
  const ir = (estado) => navigate(`${profilePath('espacio_trabajo')}${estado ? `?estado=${estado}` : ''}`);
  return (
    <section className="vp-caja et-acceso" aria-label="Tu espacio de trabajo">
      <div className="et-acceso-cabeza">
        <span className="et-acceso-icono" aria-hidden="true"><Wrench size={24} /></span>
        <div>
          <h3>Tu espacio de trabajo</h3>
          <p>{cargando ? 'Revisando los autos de tu taller…'
            : abiertos ? `Tienes ${abiertos === 1 ? '1 auto' : `${abiertos} autos`} entre manos${cuantos.registrar ? `, ${cuantos.registrar} por registrar` : ''}.`
              : 'No tienes autos pendientes. Aquí trabajarás cada auto que te traigan.'}</p>
        </div>
        <button type="button" className="vp-boton" onClick={() => ir(null)}>{permitido('espacio.trabajo') ? <>Abrir mi espacio de trabajo <ArrowRight size={18} aria-hidden="true" /></> : <>Abrir mi espacio de trabajo <Candado clave="espacio.trabajo" /></>}</button>
      </div>
      <Contadores etiqueta="Autos por estado" onElegir={ir} items={ESTADOS_TRABAJO.map((e) => ({ id: e.id, valor: cargando ? '…' : cuantos[e.id], texto: e.texto, icono: ICONOS[e.id], tono: e.tono }))} />
      {solicitudes > 0 && <p className="et-acceso-nota">Además, {solicitudes === 1 ? '1 persona te pide' : `${solicitudes} personas te piden`} hora. <Link to={profilePath('citas_taller')}>Responder en Citas</Link></p>}
    </section>
  );
}
