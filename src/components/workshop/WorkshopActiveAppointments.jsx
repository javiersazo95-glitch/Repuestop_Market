import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardList, Radio } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { APPOINTMENTS_UPDATED_EVENT, fetchMyAppointments } from '../../services/talleresStorage';
import { AppointmentResultForm } from '../talleres/AppointmentResult';
import { servicioDeCita } from '../../utils/textosCita';
import { Estado, Ficha } from '../vista';

const when = (appointment) => {
  const date = new Date(`${appointment.date}T12:00:00`);
  const day = Number.isNaN(date.getTime()) ? appointment.date : new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short' }).format(date);
  return `${day} · ${appointment.time}`;
};

/**
 * Lo que el taller tiene entre manos en su Resumen: la cita en curso (se finaliza ahí mismo) y las terminadas sin
 * resultado. Se queda a la vista hasta registrar el resultado, para que no se olvide el diagnóstico.
 */
export default function WorkshopActiveAppointments({ onOpenAppointments }) {
  const { user } = useAuth();
  const myId = String(user?.userId ?? user?.id ?? '');
  const [appointments, setAppointments] = useState([]);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async () => {
    try { setAppointments(await fetchMyAppointments()); } catch { /* sin red se conserva lo último */ }
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(APPOINTMENTS_UPDATED_EVENT, load);
    // "En curso" y "terminada" cambian solo con la hora: se revisa cada minuto.
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => { window.removeEventListener(APPOINTMENTS_UPDATED_EVENT, load); window.clearInterval(timer); };
  }, [load]);

  const items = useMemo(
    () => appointments
      .filter((item) => (item.canFinish || item.resultPending) && String(item.ownerUserId || '') === myId)
      .sort((a, b) => Number(Boolean(b.canFinish)) - Number(Boolean(a.canFinish)) || `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    [appointments, myId],
  );

  if (items.length === 0) return null;

  return (
    <div className="vp-lista" aria-live="polite">
      {items.map((item) => {
        const live = Boolean(item.canFinish);
        const open = openId === item.id;
        return (
          <Ficha
            key={item.id}
            tono={live ? 'verde' : 'ambar'}
            icono={live ? Radio : ClipboardList}
            arriba={when(item)}
            titulo={item.customerName || 'Cliente'}
            datos={[servicioDeCita(item), live ? 'Cuando termines, finaliza la cita y registra el resultado del diagnóstico.' : 'La cita ya terminó: registra el resultado del diagnóstico para cerrarla.']}
            estado={<Estado tono={live ? 'verde' : 'ambar'}>{live ? 'Cita en curso' : 'Resultado pendiente'}</Estado>}
            acciones={(
              <>
                <button type="button" className={`vp-boton ${open ? 'is-suave' : ''}`} aria-expanded={open} onClick={() => setOpenId(open ? null : item.id)}>
                  {open ? 'Cerrar' : live ? 'Finalizar cita' : 'Registrar resultado'} {open ? <ChevronUp size={17} aria-hidden="true" /> : <ChevronDown size={17} aria-hidden="true" />}
                </button>
                {onOpenAppointments && <button type="button" className="vp-enlace" onClick={onOpenAppointments}>Ver en mis citas</button>}
              </>
            )}
          >
            {open && <AppointmentResultForm appointment={item} onDone={() => { setOpenId(null); load(); }} />}
          </Ficha>
        );
      })}
    </div>
  );
}
