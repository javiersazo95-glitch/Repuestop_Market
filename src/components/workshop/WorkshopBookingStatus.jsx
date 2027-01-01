import React, { useEffect, useState } from 'react';
import { AlertTriangle, CalendarCheck, CalendarClock } from 'lucide-react';
import { fetchMiTaller } from '../../services/talleresStorage';
import { daysLeft, getDiagnosticStatus } from '../../services/workshopApi';
import { useParametro } from '../../remoteConfig/hooks';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { Aviso } from '../vista';

/**
 * Estado del agendamiento en el resumen del taller: «Recibir citas en línea» de Mi taller manda y los días son lo que queda
 * del servicio. Apagado con días vigentes es el caso a avisar: nadie puede agendar y los días se están gastando.
 * Contraparte del encabezado de `mobile/app/(workshop)/index.tsx`. Sin taller aprobado no muestra nada.
 */
export default function WorkshopBookingStatus({ onOpenWorkshop, onOpenService }) {
  const [state, setState] = useState(null); // { enabled, days, activo }
  const plan = useParametro('taller.plan.activo', false);
  const { permitido } = usePermisosCuenta();

  useEffect(() => {
    let active = true;
    Promise.all([fetchMiTaller(), getDiagnosticStatus()])
      .then(([taller, status]) => { if (active) setState({ enabled: (taller?.bookingSwitchOn ?? taller?.hasOnlineBooking) === true, days: daysLeft(status), activo: status?.activo === true }); })
      .catch(() => { /* taller aun sin aprobar: no hay agendamiento que informar */ });
    return () => { active = false; };
  }, []);

  if (!state) return null;
  const { enabled, days, activo } = state;
  // Sin plan activo, o con uno sin citas, lo dice PlanTallerAviso, con su boton.
  if ((plan && !activo) || !permitido('citas.max_mes')) return null;
  // Con plan, el servicio vigente lo dice el backend (el plan no tiene días que contar); sin plan, los días que ganó.
  const vigente = plan ? activo : days > 0;
  const daysText = days === 1 ? '1 día' : `${days} días`;
  const idleWithDays = !enabled && vigente;

  let Icon = CalendarClock;
  let title = 'No estás recibiendo citas en línea';
  let detail = plan ? 'Activa tu plan para recibir citas en línea.' : 'Mira en «Mi plan» cómo recibirlas.';
  let action = onOpenService;
  if (enabled) {
    Icon = CalendarCheck;
    title = vigente ? 'Recibes citas en línea' : 'No estás recibiendo citas en línea';
    detail = plan
      ? (vigente ? 'Citas en línea activas con tu plan.' : 'Sin plan activo: actívalo para recibir citas.')
      : (days > 0 ? `${days === 1 ? 'Te queda' : 'Te quedan'} ${daysText} de citas activas.` : 'Se te acabaron los días. Mira en «Mi plan» cómo conseguir más.');
    action = vigente ? onOpenWorkshop : onOpenService;
  } else if (idleWithDays) {
    Icon = AlertTriangle;
    title = 'Tus clientes no pueden pedirte hora';
    detail = plan
      ? 'Tu plan está activo, pero las citas en línea están apagadas. Enciéndelas en Mi taller.'
      : `Tienes ${daysText} activos, pero las citas en línea están apagadas. Enciéndelas en Mi taller.`;
    action = onOpenWorkshop;
  }

  return (
    <Aviso tono={idleWithDays ? 'ambar' : enabled && vigente ? 'verde' : 'azul'} icono={Icon} titulo={title}
      accion={<button type="button" className="vp-boton is-suave" onClick={action}>{action === onOpenWorkshop ? 'Abrir mi taller' : 'Ver mi plan'}</button>}>
      {detail}
    </Aviso>
  );
}
