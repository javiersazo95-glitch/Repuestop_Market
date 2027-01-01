import React, { lazy, Suspense, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { usePartAssistant } from '../../context/PartAssistantContext';
import { useAutomotora } from '../../hooks/useAutomotora';
import { useAutosEnPausa } from '../../hooks/usePlanGarage';
import { auctionDetailPath, catalogPath, faultDetailPath, garagePath, ROUTES } from '../../routes/paths';
import { fetchTaller } from '../../services/talleresStorage';
import { autoParaCita, borradorFalla, contextoRepuesto, vehiculoActivo } from '../../utils/garage/acciones';
import { queryAutoCita } from '../../utils/autoCita';
import { orderPrefill, toAssistantContext } from '../../utils/partAssistant';
import { abrirCandado } from '../../utils/permisosTienda';
import { AUTO_EN_PAUSA } from '../../utils/planGarage';
import { HojaVista, Cargando, ErrorVista } from '../vista';
import { HojaKm } from './Hojas';

const CrearFalla = lazy(() => import('../faults/CreateFaultModal'));
const CrearEncargo = lazy(() => import('../CreateAuctionModal'));
const Reservar = lazy(() => import('../talleres/BookingModal'));

/** Lo que un auto en pausa no usa. */
const SIN_PAUSA = ['repuestin', 'viaje'];

/** Qué puede hacer la cuenta con su auto: la automotora no compra repuestos, y la tienda y el taller no piden horas. */
export function usePermisos() {
  const { role } = useAuth();
  const { esAutomotora } = useAutomotora();
  const comprador = role === 'BUYER' && !esAutomotora;
  return { esAutomotora, comprador, falla: comprador, agendar: comprador, encargar: comprador || role === 'WORKSHOP', compras: !esAutomotora && role !== 'SELLER', buscar: !esAutomotora };
}

/**
 * Todo lo que se puede hacer con un auto, siempre con el auto ya puesto. `ejecutar({ tipo, … })` abre la vista o la ventana
 * que corresponde; `capas` son esas ventanas y hay que dibujarlas una vez.
 */
export function useAcciones(vehiculo, { onKm } = {}) {
  const ir = useNavigate();
  const cache = useQueryClient();
  const { user } = useAuth();
  const { setActiveVehicle } = useMarketplace();
  const asistente = usePartAssistant();
  const permisos = usePermisos();
  const enPausa = useAutosEnPausa();
  const [capa, setCapa] = useState(null);
  const cerrar = () => setCapa(null);

  const ejecutar = async (accion) => {
    if (!vehiculo) return;
    const { tipo } = accion;
    const { id } = vehiculo;
    if (SIN_PAUSA.includes(tipo) && enPausa.includes(Number(id))) { abrirCandado('vehiculos.pausa', AUTO_EN_PAUSA); return; }
    const aFuncion = { documentos: 'documentos', historial: 'historial', llave: 'llave', traspaso: 'vender', vender: 'vender', compras: 'compras', repuestin: 'repuestin', mantencion: 'mantencion', viaje: 'viaje', agendamientos: 'agendamientos' }[tipo];
    if (aFuncion) { ir(garagePath(id, aFuncion) + (tipo === 'traspaso' ? '?ver=entregar' : '')); return; }
    // Fallas y encargos tienen su vista en el auto: parten en lo ya registrado, salvo que vengan de una pieza o de Repuestín con algo dicho.
    if (id && (tipo === 'falla' || tipo === 'encargar') && permisos.comprador) {
      const conAlgo = Boolean(accion.titulo || accion.repuesto);
      ir(garagePath(id, tipo) + (conAlgo ? '?pestana=nuevo' : ''), conAlgo ? { state: { accion } } : undefined);
      return;
    }
    if (tipo === 'inspeccionar') {
      const q = new URLSearchParams(Object.entries({ zona: accion.zona, pieza: accion.codigo }).filter(([, v]) => v)).toString();
      ir(garagePath(id, 'inspeccion') + (q ? `?${q}` : ''));
    } else if (tipo === 'buscar') {
      setActiveVehicle(vehiculoActivo(vehiculo));
      const ruta = accion.subcategoriaId ? catalogPath({ categoryId: accion.categoriaId, subcategoryId: accion.subcategoriaId, subcategory: accion.repuesto }) : catalogPath(null, accion.repuesto ? { q: accion.repuesto } : { todos: true });
      // Desde un diagnóstico: el catálogo muestra el pedido del taller y une a la pieza lo que se agregue al carro.
      const pedido = accion.diagnosticoId && accion.piezaId
        ? new URLSearchParams({ diagnostico: String(accion.diagnosticoId), pieza: String(accion.piezaId), ...(accion.piezas?.length > 1 ? { piezas: accion.piezas.join(',') } : {}) }).toString()
        : '';
      ir(pedido ? `${ruta}${ruta.includes('?') ? '&' : '?'}${pedido}` : ruta);
    } else if (tipo === 'asistente') asistente.open(contextoRepuesto(vehiculo, accion.repuesto, accion));
    else if (tipo === 'encargar') setCapa({ tipo, prefill: orderPrefill(toAssistantContext(contextoRepuesto(vehiculo, accion.repuesto, accion))) });
    else if (tipo === 'falla') setCapa({ tipo, borrador: borradorFalla(vehiculo, accion.titulo, user || {}) });
    else if (tipo === 'kilometraje') setCapa({ tipo });
    // Los talleres se buscan para este auto, y la hora que se pida parte con sus datos.
    else if (tipo === 'talleres') ir(ROUTES.talleres + queryAutoCita({ garageVehicleId: id }));
    else if (tipo === 'agendar') {
      const cita = autoParaCita(vehiculo, accion.notas);
      setCapa({ tipo, cita });
      try { const taller = await fetchTaller(accion.tallerId); setCapa({ tipo, cita, taller, diagnosisId: accion.diagnosisId, compra: accion.compra ?? null }); } catch { setCapa({ tipo, cita, error: true, accion }); }
    }
  };

  const capas = capa && (
    <Suspense fallback={null}>
      {capa.tipo === 'kilometraje' && <HojaKm vehiculo={vehiculo} onCerrar={cerrar} onListo={onKm} />}
      {capa.tipo === 'falla' && <CrearFalla isOpen fault={capa.borrador} onClose={cerrar} onCreated={(falla) => { cerrar(); ir(faultDetailPath(falla)); }} />}
      {capa.tipo === 'encargar' && <CrearEncargo isOpen prefill={capa.prefill} initialPatente={vehiculo.patente} onClose={cerrar} onSuccess={(encargo) => { cerrar(); if (encargo?.id) ir(auctionDetailPath(encargo.id)); }} />}
      {capa.tipo === 'agendar' && (capa.taller
        ? <Reservar taller={capa.taller} autoGarage={vehiculo} fromAppointment={capa.cita} diagnosisId={capa.diagnosisId} purchaseContext={capa.compra} onBooked={() => cache.invalidateQueries({ queryKey: ['garage'] })} onClose={cerrar} />
        : <HojaVista titulo="Reservar una hora" onCerrar={cerrar}>{capa.error ? <ErrorVista titulo="No pudimos abrir la agenda" onReintentar={() => ejecutar(capa.accion)} /> : <Cargando filas={1} />}</HojaVista>)}
    </Suspense>
  );
  return { ejecutar, capas };
}
