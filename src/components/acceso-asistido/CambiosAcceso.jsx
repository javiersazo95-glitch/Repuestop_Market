import React, { useState } from 'react';
import { FileSpreadsheet, PackagePlus, Tag } from 'lucide-react';
import { TEXTO_EVENTO, fechaHora, pesos } from './accesoAsistido';
import { Contadores, Estado } from '../vista';

function detalleEvento(detalle) {
  if (!detalle) return '';
  try {
    const d = JSON.parse(detalle);
    if (d.nombre) return ` — ${d.nombre}${d.sku ? ` (${d.sku})` : ''}`;
    if (d.sku) return ` — SKU ${d.sku}${d.precioAntes != null ? ` · ${pesos(d.precioAntes)} → ${pesos(d.precioDespues)}` : ''}${d.fotos != null ? ` · ${d.fotos} ${Number(d.fotos) === 1 ? 'foto' : 'fotos'}` : ''}`;
    if (d.cargados != null) return ` — ${d.archivo ? `${d.archivo}: ` : ''}${d.cargados} de ${d.filas} filas`;
  } catch { /* detalle ilegible: se omite */ }
  return '';
}

/** Cifras de lo que hizo soporte en un acceso: repuestos, precios y cargas de Excel. */
export function CifrasAcceso({ acceso }) {
  const cambios = acceso.cambios;
  const creados = cambios ? cambios.totalCreados : acceso.resumen?.productosCreados ?? 0;
  const precios = cambios ? cambios.precios.length : acceso.resumen?.preciosActualizados ?? 0;
  const cargas = cambios ? cambios.cargas.length : acceso.resumen?.cargasExcel ?? 0;
  return (
    <Contadores
      items={[
        { id: 'creados', valor: creados, texto: creados === 1 ? 'repuesto creado' : 'repuestos creados', icono: PackagePlus },
        { id: 'precios', valor: precios, texto: precios === 1 ? 'precio cambiado' : 'precios cambiados', icono: Tag, tono: 'morado' },
        { id: 'cargas', valor: cargas, texto: cargas === 1 ? 'Excel cargado' : 'Excel cargados', icono: FileSpreadsheet, tono: 'verde' },
      ]}
    />
  );
}

/** Una cosa que hizo soporte: qué, cuándo y cómo quedó. */
function Cambio({ titulo, detalle, tachado, children }) {
  return (
    <li className={tachado ? 'is-tachado' : undefined}>
      <div><strong>{titulo}</strong><small>{detalle}</small></div>
      <p>{children}</p>
    </li>
  );
}

/**
 * Todo lo que cambió soporte en un acceso, por pestañas: repuestos creados (formulario o Excel), precios cambiados
 * (antes y después), cargas de Excel y la actividad completa. Así el vendedor revisa en detalle qué se hizo en su panel.
 */
export default function CambiosAcceso({ acceso }) {
  const cambios = acceso.cambios || { creados: [], totalCreados: 0, precios: [], cargas: [] };
  const pestanas = [
    { id: 'creados', titulo: 'Repuestos creados', cantidad: cambios.totalCreados },
    { id: 'precios', titulo: 'Precios cambiados', cantidad: cambios.precios.length },
    { id: 'cargas', titulo: 'Cargas Excel', cantidad: cambios.cargas.length },
    { id: 'actividad', titulo: 'Actividad', cantidad: (acceso.eventos || []).length },
  ];
  const inicial = pestanas.find((p) => p.cantidad > 0 && p.id !== 'actividad')?.id || 'actividad';
  const [pestana, setPestana] = useState(inicial);

  return (
    <div className="vd-cambios">
      <div className="vp-pestanas" role="tablist" aria-label="Cambios de soporte">
        {pestanas.map(({ id, titulo, cantidad }) => (
          <button key={id} type="button" role="tab" aria-selected={pestana === id} onClick={() => setPestana(id)}>{titulo} ({cantidad})</button>
        ))}
      </div>

      {pestana === 'creados' && (cambios.creados.length === 0
        ? <p>Soporte no creó repuestos en este acceso.</p>
        : (
          <>
            <ul>
              {cambios.creados.map((c, i) => (
                <Cambio key={`${c.productoId ?? 'x'}-${i}`} titulo={c.nombre || 'Repuesto sin nombre'} detalle={`${c.sku ? `SKU ${c.sku}` : 'Sin SKU'} · ${fechaHora(c.creadoEn)}`} tachado={c.eliminado}>
                  <b>{pesos(c.precio)}</b>
                  <Estado tono={c.desdeExcel ? 'verde' : 'azul'}>{c.desdeExcel ? 'Excel' : 'Formulario'}</Estado>
                  {c.eliminado && <Estado>Lo eliminaste</Estado>}
                </Cambio>
              ))}
            </ul>
            {cambios.totalCreados > cambios.creados.length && (
              <p>Mostramos los {cambios.creados.length} más recientes de {cambios.totalCreados}.</p>
            )}
          </>
        ))}

      {pestana === 'precios' && (cambios.precios.length === 0
        ? <p>Soporte no cambió precios en este acceso.</p>
        : (
          <ul>
            {cambios.precios.map((p, i) => (
              <Cambio key={`${p.productoId ?? 'x'}-${i}`} titulo={p.nombre || (p.sku ? `SKU ${p.sku}` : 'Repuesto')} detalle={`${p.sku ? `SKU ${p.sku} · ` : ''}${fechaHora(p.cambiadoEn)}`}>
                <s>{pesos(p.precioAntes)}</s>
                <span aria-hidden="true">→</span>
                <b>{pesos(p.precioDespues)}</b>
              </Cambio>
            ))}
          </ul>
        ))}

      {pestana === 'cargas' && (cambios.cargas.length === 0
        ? <p>Soporte no cargó archivos Excel en este acceso.</p>
        : (
          <ul>
            {cambios.cargas.map((c, i) => (
              <Cambio key={`${c.cargaId ?? 'x'}-${i}`} titulo={c.archivo || 'Archivo Excel'} detalle={`${fechaHora(c.cargadoEn)} · ${c.filas} ${c.filas === 1 ? 'fila' : 'filas'}`}>
                <Estado tono="verde">{c.cargados} cargados</Estado>
                {c.conError > 0 && <Estado tono="rojo">{c.conError} con error</Estado>}
              </Cambio>
            ))}
          </ul>
        ))}

      {pestana === 'actividad' && ((acceso.eventos || []).length === 0
        ? <p>Sin actividad registrada.</p>
        : (
          <ol className="vd-actividad">
            {acceso.eventos.map((e) => (
              <li key={e.id}>
                <time>{fechaHora(e.creadoEn)}</time>
                <span>{TEXTO_EVENTO[e.tipo] || e.tipo}{e.actorNombre ? ` · ${e.actorNombre}` : ''}{detalleEvento(e.detalle)}</span>
              </li>
            ))}
          </ol>
        ))}
    </div>
  );
}
