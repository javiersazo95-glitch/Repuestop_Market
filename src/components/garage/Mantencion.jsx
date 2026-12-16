import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCheck, Clock3, Eye, HelpCircle, ListChecks, Search } from 'lucide-react';
import { garagePath } from '../../routes/paths';
import { ordenarPorUrgencia } from '../../utils/garage/garage';
import { piezasConDesgaste } from '../../utils/garage/desgaste';
import { misiones } from '../../utils/garage/repuestin';
import { Confeti, Contadores, SinResultados } from '../vista';
import { MarcoAuto } from './comun';
import { HojaCambie } from './Hojas';
import { FilaPieza } from './Pieza';
import { useAcciones, usePermisos } from './useAcciones';

const GRUPOS = { toca: (m) => m.estado === 'TOCA' || m.estado === 'VENCIDO', pronto: (m) => m.estado === 'PRONTO', bien: (m) => m.estado === 'OK', falta: (m) => m.estado === 'SIN_DATO' };

function Lista({ id, detalle }) {
  const ir = useNavigate();
  const { vehiculo, mantenciones } = detalle;
  const [filtro, setFiltro] = useState(null);
  const [cambiando, setCambiando] = useState(null);
  const [fiesta, setFiesta] = useState(null);
  const permisos = usePermisos();
  const { ejecutar, capas } = useAcciones(vehiculo);
  const cuantas = (g) => mantenciones.filter(GRUPOS[g]).length;
  const lista = ordenarPorUrgencia(mantenciones).filter((m) => !filtro || GRUPOS[filtro](m));
  return (
    <>
      <Contadores activo={filtro} onElegir={(g) => setFiltro(filtro === g ? null : g)} items={[
        { id: 'toca', valor: cuantas('toca'), texto: 'Toca cambiar', icono: AlertTriangle, tono: 'rojo' }, { id: 'pronto', valor: cuantas('pronto'), texto: 'Les toca pronto', icono: Clock3, tono: 'ambar' },
        { id: 'bien', valor: cuantas('bien'), texto: 'Al día', icono: CheckCheck, tono: 'verde' }, { id: 'falta', valor: cuantas('falta'), texto: 'Nos falta saber', icono: HelpCircle, tono: 'gris' },
      ]} />
      {lista.length === 0 ? <SinResultados que="piezas así" onLimpiar={() => setFiltro(null)} /> : (
        <div className="ga-piezas">
          {lista.map((m) => (
            <FilaPieza key={m.codigo} pieza={m}>
              <div className="ga-botones">
                <button type="button" className="vp-boton is-suave" onClick={() => setCambiando(m)}><CheckCheck size={18} aria-hidden="true" /> {m.estado === 'SIN_DATO' ? 'Contar cuándo' : 'Ya la cambié'}</button>
                <button type="button" className="vp-enlace" onClick={() => ir(`${garagePath(id, 'inspeccion')}?pieza=${m.codigo}`)}><Eye size={18} aria-hidden="true" /> Verla en el auto</button>
                {permisos.buscar && GRUPOS.toca(m) && <button type="button" className="vp-enlace" onClick={() => ejecutar({ tipo: 'buscar', repuesto: m.nombre })}><Search size={18} aria-hidden="true" /> Buscar repuesto</button>}
              </div>
            </FilaPieza>
          ))}
        </div>
      )}
      {cambiando && <HojaCambie id={id} pieza={cambiando} onCerrar={() => setCambiando(null)} onListo={() => setFiesta(Date.now())} />}
      <Confeti clave={fiesta} />
      {capas}
    </>
  );
}

export default function Mantencion({ id }) {
  return (
    <MarcoAuto id={id} vista="mantencion" icono={ListChecks} titulo="Piezas y mantenciones" bajada="Cuánta vida le queda a cada pieza, de lo más urgente a lo que está bien."
      consejo={({ mantenciones }) => {
        const [primera] = misiones(mantenciones, 1);
        const gastadas = piezasConDesgaste(mantenciones).length;
        return { texto: primera ? `Yo partiría por esto: ${primera.titulo.toLowerCase()}. ${gastadas > 1 ? `Hay ${gastadas} piezas con desgaste.` : primera.detalle}` : '¡Todo al día! Anota el kilometraje cada mes y yo vigilo el resto.' };
      }}>
      {(detalle) => <Lista id={id} detalle={detalle} />}
    </MarcoAuto>
  );
}
