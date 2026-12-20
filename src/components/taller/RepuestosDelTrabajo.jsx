import React, { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Megaphone, PackageCheck, PackageSearch, Search } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { auctionDetailPath, catalogPath, profilePath } from '../../routes/paths';
import { searchVehicleByPatenteApi } from '../../services/api';
import { lookupVehicleByPlate } from '../../utils/vehicleLookup';
import { Elegir } from '../vista';

const CrearEncargo = lazy(() => import('../CreateAuctionModal'));

/**
 * Buscar o encargar repuestos para un auto del taller. `buscar` deja el auto puesto en el catálogo (con su patente se
 * consulta el modelo exacto, para ver lo que le sirve) y `encargar` abre el encargo con su patente.
 */
export function useRepuestosParaAuto() {
  const navigate = useNavigate();
  const { setActiveVehicle } = useMarketplace();
  const [buscando, setBuscando] = useState(null);
  const [encargo, setEncargo] = useState(null);

  const buscar = async (auto, clave = 'general') => {
    setBuscando(clave);
    let vehiculo = null;
    if (auto?.patente) { try { vehiculo = await lookupVehicleByPlate(auto.patente, { searchVehicleByPatenteApi }); } catch { /* se busca con lo que ya se sabe */ } }
    if (!vehiculo && auto?.marca) vehiculo = { patente: auto.patente || '', marca: auto.marca, modelo: auto.modelo || '', anio: auto.anio || '', version: auto.version || '', catalogoId: null };
    setActiveVehicle(vehiculo);
    setBuscando(null);
    navigate(catalogPath(null, { todos: true }));
  };

  const capa = encargo && (
    <Suspense fallback={null}>
      <CrearEncargo isOpen initialPatente={encargo.patente || ''} onClose={() => setEncargo(null)}
        onSuccess={(nuevo) => { setEncargo(null); if (nuevo?.id) navigate(auctionDetailPath(nuevo.id)); }} />
    </Suspense>
  );
  return { buscar, buscando, encargar: (auto) => setEncargo(auto || {}), capa };
}

/** El acceso rápido a repuestos del Espacio de trabajo: se elige el auto y se busca o se encarga lo que le falta. */
export default function RepuestosDelTrabajo({ autos, elegido, onElegir, repuestos }) {
  const navigate = useNavigate();
  const auto = autos.find((a) => a.id === elegido)?.auto || null;
  const opciones = [
    ...autos.map((a) => ({ id: a.id, texto: [a.auto.nombre, a.auto.anio, a.auto.patente].filter(Boolean).join(' · ') })),
    { id: 'ninguno', texto: 'Sin un auto en particular' },
  ];
  return (
    <section className="vp-caja et-repuestos" aria-label="Repuestos para tus trabajos">
      <div className="et-repuestos-cabeza">
        <h3><PackageSearch size={20} aria-hidden="true" /> Repuestos para tus trabajos</h3>
        {autos.length > 0 && <Elegir etiqueta="Para el auto" valor={elegido} opciones={opciones} onCambio={onElegir} />}
      </div>
      <div className="et-repuestos-botones">
        <button type="button" className="vp-boton" onClick={() => repuestos.buscar(auto)} disabled={Boolean(repuestos.buscando)}>
          {repuestos.buscando === 'general' ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
          Buscar repuesto{auto ? ` para el ${auto.nombre}` : ''}
        </button>
        <button type="button" className="vp-boton is-suave" onClick={() => repuestos.encargar(auto)}><Megaphone size={18} aria-hidden="true" /> Encargar a las tiendas</button>
        <button type="button" className="vp-boton is-suave" onClick={() => navigate(profilePath('subastas'))}><PackageSearch size={18} aria-hidden="true" /> Mis encargos</button>
        <button type="button" className="vp-boton is-suave" onClick={() => navigate(profilePath('pedidos'))}><PackageCheck size={18} aria-hidden="true" /> Mis compras</button>
      </div>
    </section>
  );
}
