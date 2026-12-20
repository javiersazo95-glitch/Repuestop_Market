import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { profilePath } from '../../routes/paths';
import { momentoDeCita } from '../../utils/trabajoTaller';
import TarjetaTrabajo from '../taller/TarjetaTrabajo';
import { useCitasTaller, useResponderCita } from '../taller/useCitasTaller';
import { Aviso, HojaVista } from '../vista';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import AppointmentReasonDialog from './AppointmentReasonDialog';

const VISTOS = 'rt-autos-avisados';
const leerVistos = () => { try { return JSON.parse(sessionStorage.getItem(VISTOS)) || []; } catch { return []; } };
const TEXTOS = {
  responder: ['Llegó un auto para tu taller', 'Mira qué necesita y dile a su dueño si puedes recibirlo.'],
  cerrar: ['Falta registrar el trabajo de este auto', 'Anota qué le hiciste: queda en el historial del auto y su dueño podrá calificarte.'],
};

/**
 * Aviso al centro de la pantalla cuando el taller tiene una solicitud nueva o un trabajo sin registrar: muestra el auto y abre
 * su mesa. Cada auto avisa una vez por visita; en las citas del taller y en la mesa no hace falta.
 */
export default function PendingResultsPrompt() {
  const { role, isLoggedIn } = useAuth();
  const { pathname } = useLocation();
  const activo = isLoggedIn && role === 'WORKSHOP';
  const { citas, ahora } = useCitasTaller(activo);
  const { ocupada, error, motivo, setMotivo, confirmar, cerrarCon } = useResponderCita();
  const [vistos, setVistos] = useState(leerVistos);
  const [indice, setIndice] = useState(0);

  if (!activo || pathname.startsWith('/taller/') || pathname.startsWith(profilePath('citas_taller'))) return null;
  const autos = citas.map((cita) => ({ cita, momento: momentoDeCita(cita, ahora) }))
    .filter(({ cita, momento }) => momento in TEXTOS && !vistos.includes(`${cita.id}-${momento}`))
    .sort((a, b) => Number(b.momento === 'responder') - Number(a.momento === 'responder'));
  if (!autos.length) return null;

  const lugar = Math.min(indice, autos.length - 1);
  const { cita, momento } = autos[lugar];
  const cerrar = () => {
    const todos = [...new Set([...vistos, ...autos.map((a) => `${a.cita.id}-${a.momento}`)])];
    setVistos(todos);
    try { sessionStorage.setItem(VISTOS, JSON.stringify(todos)); } catch { /* navegación privada: vuelve a avisar al recargar */ }
  };
  const [titulo, bajada] = TEXTOS[momento];
  return (
    <>
      <HojaVista titulo={titulo} bajada={bajada} icono={<RepuestinAvatar size={52} />} onCerrar={cerrar} className="mt-aviso"
        pie={(
          <>
            {autos.length > 1 && (
              <span className="mt-paginas">
                <button type="button" aria-label="Auto anterior" disabled={lugar === 0} onClick={() => setIndice(lugar - 1)}><ArrowLeft size={18} aria-hidden="true" /></button>
                <b aria-live="polite">{lugar + 1} de {autos.length}</b>
                <button type="button" aria-label="Auto siguiente" disabled={lugar === autos.length - 1} onClick={() => setIndice(lugar + 1)}><ArrowRight size={18} aria-hidden="true" /></button>
              </span>
            )}
            <button type="button" className="vp-boton is-suave" onClick={cerrar}>Más tarde</button>
          </>
        )}>
        {error && <Aviso tono="rojo">{error}</Aviso>}
        <TarjetaTrabajo key={cita.id} cita={cita} ahora={ahora} ocupada={ocupada === cita.id} alAbrir={cerrar} al={{ confirmar, rechazar: (c) => setMotivo({ kind: 'reject', cita: c }) }} />
      </HojaVista>
      {motivo && <AppointmentReasonDialog kind={motivo.kind} message={`Le avisaremos a ${motivo.cita.customerName || 'tu cliente'} que no podrás atender su auto a esa hora.`} onConfirm={cerrarCon} onClose={() => setMotivo(null)} />}
    </>
  );
}
