import React from 'react';
import { useNavigate } from 'react-router-dom';
import BeneficiosPerfil from '../components/beneficios/BeneficiosPerfil';
import { PERFILES } from '../data/beneficios';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';

/** Beneficios de un taller: la página que se enlaza desde la publicidad para talleres. */
export default function BeneficiosTalleresPage() {
  useDocumentTitle('Consigue más clientes para tu taller');
  const navigate = useNavigate();
  return (
    <BeneficiosPerfil
      perfil={PERFILES.talleres}
      onCta={() => navigate(ROUTES.workshopRegister)}
      onElegir={(plan) => {
        window.sessionStorage.setItem('rt_plan_taller', plan);
        navigate(ROUTES.workshopRegister);
      }}
    />
  );
}
