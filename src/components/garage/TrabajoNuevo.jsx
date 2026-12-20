import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ArrowRight, BadgeCheck, History, ScanSearch, ShoppingCart, X } from 'lucide-react';
import { diagnosisPath, garagePath } from '../../routes/paths';
import { listarCatalogoMantenciones, listarDiagnosticos, listarRegistros } from '../../services/garageApi';
import { vehiculoTitulo } from '../../utils/garage/garage';
import { guardarVisto, leerVistos, trabajosNuevos } from '../../utils/garage/trabajoNuevo';
import AutoConMarcas from './AutoConMarcas';
import { K } from './comun';
import { iconoPieza } from './iconos';
import '../../styles/mesa-trabajo.css';

const MAXIMO = 3;

/** Lo que los talleres hicieron hace poco en estos autos y su dueño aún no ve. */
export function useTrabajosNuevos(autos, activa = true) {
  const [vistos, setVistos] = useState(leerVistos);
  const lista = autos || [];
  const hay = activa && lista.length > 0;
  const catalogo = useQuery({ queryKey: ['garage', 'catalogo-mantenciones'], queryFn: listarCatalogoMantenciones, staleTime: 60 * 60_000, enabled: hay });
  const diagnosticos = useQuery({ queryKey: ['garage', 'diagnosticos'], queryFn: () => listarDiagnosticos(), enabled: hay });
  const registros = useQueries({ queries: lista.map((a) => ({ queryKey: K.de(a.id, 'registros-recientes'), queryFn: () => listarRegistros(a.id, 0), enabled: hay })) });
  const nombres = useMemo(() => new Map((catalogo.data || []).map((m) => [m.codigo, m.nombre])), [catalogo.data]);
  // Sin los nombres de las piezas no se puede decir qué se cambió: se espera al catálogo (o a que falle).
  const trabajos = !hay || catalogo.isPending ? [] : lista.flatMap((auto, i) => trabajosNuevos({ auto, registros: registros[i]?.data || [], diagnosticos: diagnosticos.data || [], nombres, vistos }).map((t) => ({ ...t, auto })))
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  return { trabajos, ver: (t) => setVistos(guardarVisto(t.clave)) };
}

export const rutaDelTrabajo = (t) => (t.tipo === 'diagnostico' ? diagnosisPath(t.diagnosticoId) : t.codigos.length ? `${garagePath(t.auto.id, 'inspeccion')}?pieza=${t.codigos[0]}` : garagePath(t.auto.id, 'historial'));

/** Lo que dice Repuestín del último trabajo. */
export const consejoDelTrabajo = (t) => ({
  texto: t.tipo === 'diagnostico' ? `${t.taller} revisó tu ${vehiculoTitulo(t.auto)} y le falta ${t.nombres.length === 1 ? 'un repuesto' : `${t.nombres.length} repuestos`}. Te ayudo a conseguir${t.nombres.length === 1 ? 'lo' : 'los'}.` : `${t.taller} trabajó en tu ${vehiculoTitulo(t.auto)}. Te marqué sobre el auto dónde fue.`,
});

/** El aviso de que un taller trabajó en el auto: su foto con un punto que late donde se cambió la pieza, y a dónde verlo. */
export default function TrabajoNuevo({ trabajos, onVer }) {
  if (!trabajos.length) return null;
  return (
    <section className="mt-nuevos" aria-label="Lo último que hizo tu taller">
      {trabajos.slice(0, MAXIMO).map((t) => {
        const falta = t.tipo === 'diagnostico';
        const [Icono, boton] = falta ? [ShoppingCart, 'Conseguir los repuestos'] : t.codigos.length ? [ScanSearch, 'Verlo en mi auto'] : [History, 'Ver el historial'];
        return (
          <article key={t.clave} className={`mt-nuevo ${falta ? 'es-falta' : ''}`}>
            <AutoConMarcas auto={t.auto} marcas={t.marcas} />
            <div>
              <small className="mt-nuevo-taller"><BadgeCheck size={17} aria-hidden="true" /> {t.taller} · {vehiculoTitulo(t.auto)}</small>
              <h3>{t.titulo}</h3>
              {t.detalle && <p>{t.detalle}</p>}
              {t.codigos.length > 0 && <ul>{t.codigos.slice(0, 4).map((c) => { const Pieza = iconoPieza(c); return <li key={c}><Pieza size={17} aria-hidden="true" /> {t.piezas.get(c)}</li>; })}</ul>}
              <div className="mt-nuevo-pie"><Link to={rutaDelTrabajo(t)} onClick={() => onVer(t)}><Icono size={18} aria-hidden="true" /> {boton} <ArrowRight size={18} aria-hidden="true" /></Link></div>
            </div>
            <button type="button" className="mt-nuevo-quitar" aria-label={`Quitar el aviso: ${t.titulo}`} onClick={() => onVer(t)}><X size={20} aria-hidden="true" /></button>
          </article>
        );
      })}
    </section>
  );
}
