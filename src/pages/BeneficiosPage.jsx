import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import '../styles/beneficios.css';

/** Entrada de los beneficios: cada perfil elige su página, que es la que se enlaza desde la publicidad. */
export default function BeneficiosPage() {
  useDocumentTitle('Beneficios de RepuesTop');
  const navigate = useNavigate();
  return (
    <main className="bn-pagina">
      <header className="bn-intro">
        <h1>¿Cómo te ayuda RepuesTop a conseguir más clientes?</h1>
        <p>Elige tu perfil y mira lo que ganas.</p>
      </header>
      <div className="bn-elegir">
        <button type="button" onClick={() => navigate(ROUTES.benefitsStores)}>
          <img src="/about-assets/directorio-real.webp" alt="" loading="lazy" />
          <strong>Tengo una casa de repuestos</strong>
          <span>Vende en todo Chile con tu propia tienda. Los compradores te encuentran por patente.</span>
        </button>
        <button type="button" onClick={() => navigate(ROUTES.benefitsWorkshops)}>
          <img src="/about-assets/mecanico-taller.webp" alt="" loading="lazy" />
          <strong>Tengo un taller</strong>
          <span>Aparece en el buscador de talleres y recibe citas de clientes cerca de ti.</span>
        </button>
      </div>
    </main>
  );
}
