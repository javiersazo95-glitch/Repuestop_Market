import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, CalendarClock, Stethoscope } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { diagnosisPath, faultDetailPath, profilePath } from '../../routes/paths';
import { getMyFaults } from '../../services/faultApi';
import { listarDiagnosticos } from '../../services/garageApi';
import { fetchMyAppointments } from '../../services/talleresStorage';
import { isAppointmentCurrent } from '../../utils/appointmentHistory';
import { fechaLarga } from '../../utils/garage/fechas';
import { plural } from './comun';

/** Lo que está andando con mis autos: horas pedidas, diagnósticos por completar y fallas abiertas. */
export function useGestiones(patente, activa = true) {
  const { user } = useAuth();
  const yo = String(user?.id ?? user?.userId ?? '');
  const citas = useQuery({ queryKey: ['garage', 'citas'], queryFn: () => fetchMyAppointments(), enabled: activa });
  const diagnosticos = useQuery({ queryKey: ['garage', 'diagnosticos'], queryFn: () => listarDiagnosticos(), enabled: activa });
  const fallas = useQuery({ queryKey: ['garage', 'fallas'], queryFn: getMyFaults, enabled: activa });
  const suya = (p) => !patente || p === patente;
  return [
    ...(citas.data || []).filter((c) => suya(c.vehiclePatent) && (!yo || !c.customerUserId || c.customerUserId === yo) && isAppointmentCurrent(c)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
      .map((c) => ({ clave: `c${c.id}`, Icono: CalendarClock, tono: 'azul', titulo: `Tienes hora en ${c.workshopName || c.tallerName || 'el taller'}`, detalle: [fechaLarga(c.date), c.time, c.status === 'pending' && 'por confirmar'].filter(Boolean).join(' · '), a: `${profilePath('mi_taller')}?cita=${c.id}` })),
    ...(diagnosticos.data || []).filter((d) => suya(d.patente) && d.estado !== 'CERRADO')
      .map((d) => ({ clave: `d${d.id}`, Icono: Stethoscope, tono: 'ambar', titulo: `${d.tallerNombre || 'El taller'} revisó tu ${d.vehiculo || 'auto'}`, detalle: d.estado === 'PIEZAS_LISTAS' ? 'Ya tienes los repuestos: pide hora' : d.estado === 'ARREGLO_AGENDADO' ? 'Trabajo agendado' : `Te ${d.total - d.listos === 1 ? 'falta 1 repuesto' : `faltan ${d.total - d.listos} repuestos`}`, a: diagnosisPath(d.id) })),
    ...(Array.isArray(fallas.data) ? fallas.data : []).filter((f) => suya(f.patente) && !/CERRADA|RESUELTA|ELIMINADA/.test(f.estado || ''))
      .map((f) => ({ clave: `f${f.id}`, Icono: AlertTriangle, tono: 'rojo', titulo: f.titulo, detalle: f.comentariosCount ? plural(f.comentariosCount, 'diagnóstico recibido', 'diagnósticos recibidos') : 'Esperando la opinión de los talleres', a: faultDetailPath(f) })),
  ];
}

export default function Gestiones({ items }) {
  return <ul className="ga-gestiones">{items.map((g) => <li key={g.clave}><Link to={g.a} className={`is-${g.tono}`}><i><g.Icono size={22} aria-hidden="true" /></i><span><strong>{g.titulo}</strong><small>{g.detalle}</small></span><ArrowRight size={19} aria-hidden="true" /></Link></li>)}</ul>;
}
