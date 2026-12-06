import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import FounderRegistration from '../components/FounderRegistration';
import { ROUTES } from '../routes/paths';
import { seoTitleFor } from '../routes/seoPages';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import '../styles/registro-beneficios.css';

export default function SellerRegisterPage() {
  useDocumentTitle(seoTitleFor(ROUTES.sellerRegister));
  const navigate = useNavigate();
  const location = useLocation();

  // "Volver" debe devolver a la página desde donde se abrió el registro; si se
  // entró por URL directa (sin historial propio) se cae al home.
  const handleBack = () => {
    if (location.key === 'default') navigate(ROUTES.home, { replace: true });
    else navigate(-1);
  };

  return (
    <div className="repuestop-about-page">
      <p className="reg-ver-beneficios"><Link to={ROUTES.benefitsStores}>Ver los beneficios de vender en RepuesTop</Link></p>
      <FounderRegistration onBack={handleBack} />
    </div>
  );
}
