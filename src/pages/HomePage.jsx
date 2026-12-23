import React from 'react';
import OfficialPatentHero from '../components/OfficialPatentHero';
import FranjaReels from '../components/reels/FranjaReels';
import HomeComunidad, { TiraComunidad } from '../components/home/HomeComunidad';
import HomeFeaturedParts from '../components/home/HomeFeaturedParts';
import HomeEncargarBanner from '../components/home/HomeEncargarBanner';
import HomeFeaturedWorkshops from '../components/home/HomeFeaturedWorkshops';
import HomeFeaturedStores from '../components/home/HomeFeaturedStores';
import HomeFallasBanner from '../components/home/HomeFallasBanner';
import HomeFeaturedDealers from '../components/home/HomeFeaturedDealers';
import PopupPlanes from '../components/planes/PopupPlanes';
import SocialProofTestimonials from '../components/SocialProofTestimonials';
import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import { useMarketplace } from '../context/MarketplaceContext';
import { useAuth } from '../context/AuthContext';
import { useAppNavigation } from '../routes/useAppNavigation';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import { useScrollMemory } from '../routes/useScrollMemory';
import Feature from '../remoteConfig/Feature';
import '../styles/home-sections.css';
import '../styles/home-vivo.css';

export default function HomePage() {
  useDocumentTitle(null);
  const nav = useAppNavigation();
  const { activeVehicle, setActiveVehicle } = useMarketplace();
  const { user, role } = useAuth();
  // La cuenta vendedora solo vende: no tiene talleres ni servicios automotrices (igual que el menu).
  const isSellerAccount = String(user?.role || role || '').toUpperCase() === 'SELLER' && Boolean(user?.sellerId);
  // Al volver de un repuesto o una tienda, el inicio queda en la misma posición (las secciones
  // se pintan desde la caché de React Query).
  useScrollMemory(true);

  return (
    <div className="hogar">
      {/* Cada seccion se puede apagar desde el Mantenedor comun (`market.home.*`). Sin bootstrap
          el flag vale `true` y el inicio se ve como siempre. El orden es el del menu superior:
          repuestos, encargar repuesto, casas de repuestos, fallas automotrices y talleres. */}
      {/* 1. Repuestos: buscador por patente y categorias */}
      <Feature flag="market.home.hero-patente">
        <OfficialPatentHero
          activeVehicle={activeVehicle}
          onSelectVehicle={setActiveVehicle}
          onOpenSellerModal={nav.goStoreBenefits}
          onOpenCatalog={(filter, extra) => nav.goCatalog(filter, extra)}
          onOpenHelp={nav.goHelp}
          selectedCategory={null}
          onSelectCategory={(filter) => nav.goCatalog(filter)}
          introExtra={COMUNIDAD_ACTIVA && <TiraComunidad />}
        />
      </Feature>

      {/* Comunidad, concursos, autos en venta y Garage */}
      {COMUNIDAD_ACTIVA && <Feature flag="market.home.comunidad"><HomeComunidad /><FranjaReels /></Feature>}

      {/* 1b. Ultimos repuestos agregados */}
      <Feature flag="market.home.ultimos-agregados">
        <HomeFeaturedParts
          onQuickView={nav.goProduct}
          onOpenCatalog={() => nav.goCatalog(null, { todos: true })}
        />
      </Feature>

      {/* 2. Encargar repuesto */}
      <Feature flag="market.home.encargar-repuesto">
        <HomeEncargarBanner isSeller={isSellerAccount} />
      </Feature>

      {/* 3. Casas de repuestos */}
      <Feature flag="market.home.tiendas-nuevas">
        <HomeFeaturedStores onSelectStore={nav.goStore} />
      </Feature>

      {/* 4. Fallas automotrices */}
      <Feature flag="market.home.fallas"><HomeFallasBanner /></Feature>

      {/* 5. Talleres (la cuenta vendedora no tiene talleres) */}
      {!isSellerAccount && (
        <Feature flag="market.home.talleres">
          <HomeFeaturedWorkshops enInicio />
        </Feature>
      )}

      {/* 5b. Automotoras */}
      {COMUNIDAD_ACTIVA && <Feature flag="market.home.automotoras"><HomeFeaturedDealers /></Feature>}

      {/* 6. Comentarios de usuarios */}
      <Feature flag="market.home.testimonios">
        <SocialProofTestimonials />
      </Feature>

      {/* Repuestín invita a ver los planes: una vez cada 24 horas. */}
      <Feature flag="market.home.popup-planes">
        <PopupPlanes />
      </Feature>
    </div>
  );
}
