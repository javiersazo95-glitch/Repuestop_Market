import React from 'react';
import { useNavigate } from 'react-router-dom';
import BeneficiosPerfil from '../components/beneficios/BeneficiosPerfil';
import { PERFILES } from '../data/beneficios';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';

/** Beneficios de una casa de repuestos: la página que se enlaza desde la publicidad para tiendas. */
export default function BeneficiosTiendasPage() {
  useDocumentTitle('Vende tus repuestos con una tienda propia');
  const navigate = useNavigate();
  return (
    <BeneficiosPerfil
      perfil={PERFILES.tiendas}
      onCta={() => navigate(ROUTES.sellerRegister)}
      onElegir={(plan) => navigate(`${ROUTES.sellerRegister}?plan=${plan}`)}
    />
  );
}
