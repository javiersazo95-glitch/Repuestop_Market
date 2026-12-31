import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { autoDeCita, momentoDeCita } from '../../utils/trabajoTaller';
import { Pestanas } from '../garage/comun';
import { HojaVista } from '../vista';
import { SeccionCerrar, SeccionDiagnostico } from './SeccionesMesa';
import SeccionTrabajo from './SeccionTrabajo';
import { useCierreDeCita } from './useMesa';
import '../../styles/garage.css';
import '../../styles/garage-consultar.css';
import '../../styles/mesa-trabajo.css';

const PARTES = [{ id: 'cerrar', texto: 'Qué pasó' }, { id: 'trabajo', texto: 'Piezas' }, { id: 'diagnostico', texto: 'Diagnóstico' }];

/** Registrar el resultado de una cita desde «Citas del taller», para quien no tiene la mesa de trabajo en su plan. */
export default function CerrarCita({ cita, ahora, onCerrar }) {
  const { catalogo, cargando, borrador, cambiar, instaladas, porComprar, faltan, guardando, error, cerrar } = useCierreDeCita(cita);
  const [parte, setParte] = useState('cerrar');
  const [, setParametros] = useSearchParams();
  const auto = autoDeCita(cita);
  // La zona del auto en 3D queda en la dirección: se va con la ventana.
  const salir = () => { setParametros((p) => { p.delete('zona'); return p; }, { replace: true, preventScrollReset: true }); onCerrar(); };
  const al = { ir: setParte, cerrar: async () => { if (await cerrar()) salir(); } };
  return (
    <HojaVista titulo="Registrar el trabajo" bajada={[auto.nombre, cita.customerName].filter(Boolean).join(' · ')} ancha fijo={guardando} onCerrar={salir}>
      <div className="ga gc vg mt-mesa mt-en-hoja">
        <Pestanas etiqueta="Qué anotar de este auto" activa={parte} onElegir={setParte} items={PARTES.map((p) => ({ ...p, cuantos: p.id === 'trabajo' ? instaladas.length + porComprar.length : 0 }))} />
        {parte === 'trabajo' && <SeccionTrabajo cita={cita} auto={auto} catalogo={catalogo} borrador={borrador} cambiar={cambiar} cargando={cargando} />}
        {parte === 'diagnostico' && <SeccionDiagnostico catalogo={catalogo} borrador={borrador} cambiar={cambiar} />}
        {parte === 'cerrar' && <SeccionCerrar cita={cita} auto={auto} catalogo={catalogo} borrador={borrador} cambiar={cambiar} faltan={faltan} momento={momentoDeCita(cita, ahora)} ahora={ahora} guardando={guardando} error={error} al={al} />}
      </div>
    </HojaVista>
  );
}
