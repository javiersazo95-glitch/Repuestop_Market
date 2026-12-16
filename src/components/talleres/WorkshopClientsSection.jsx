import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { profilePath } from '../../routes/paths';
import { APPOINTMENTS_UPDATED_EVENT, fetchMyAppointments } from '../../services/talleresStorage';
import { buildWorkshopClients } from '../../utils/workshopClients';
import WorkshopClientsTab from './WorkshopClientsTab';
import './ads-wall.css';

/** «Mis clientes»: quienes le agendaron alguna cita al taller. `?cliente=KEY` (desde el historial de citas) deja a esa persona primero. */
export default function WorkshopClientsSection() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [citas, setCitas] = useState(null);
  const [error, setError] = useState('');

  const cargar = useCallback(() => {
    setError('');
    fetchMyAppointments().then(setCitas).catch((err) => setError(err?.message || 'No pudimos cargar a tus clientes.'));
  }, []);
  useEffect(() => {
    cargar();
    window.addEventListener(APPOINTMENTS_UPDATED_EVENT, cargar);
    return () => window.removeEventListener(APPOINTMENTS_UPDATED_EVENT, cargar);
  }, [cargar]);

  const propio = String(user?.userId ?? user?.id ?? '');
  const clientes = useMemo(() => buildWorkshopClients((citas || []).filter((cita) => propio && String(cita.ownerUserId ?? '') === propio)), [citas, propio]);

  return (
    <div className="profile-panel ads-management-panel">
      <h2 className="profile-panel-title">Mis clientes</h2>
      {citas ? (
        <WorkshopClientsTab clients={clientes} highlightKey={searchParams.get('cliente')}
          onOpenHistory={(cliente) => navigate(`${profilePath('citas_taller')}?vista=historial&cliente=${encodeURIComponent(cliente.key)}`)} />
      ) : error ? <p role="alert">{error} <button type="button" className="btn-auth-secondary" style={{ width: 'auto' }} onClick={cargar}>Reintentar</button></p>
        : <p><Loader2 size={18} className="spin-icon" /> Cargando a tus clientes…</p>}
    </div>
  );
}
