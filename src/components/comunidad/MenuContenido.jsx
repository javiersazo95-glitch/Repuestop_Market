import React, { useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, EllipsisVertical, Flag, Trash2 } from 'lucide-react';
import { createContextualReportApi } from '../../services/api';
import { bloquearUsuario } from '../../services/comunidadApi';
import ConfirmDialog from '../ConfirmDialog';
import { Aviso, HojaVista } from '../vista';
import { useCuentaId } from './usarComunidad';

const MOTIVOS = ['Spam o publicidad', 'Insultos o acoso', 'Información falsa o peligrosa', 'Datos personales o de contacto', 'Otro'];

export function HojaReporte({ tipoObjeto, objetoId, que, onCerrar }) {
  const cuenta = useCuentaId();
  const [motivo, setMotivo] = useState('');
  const [detalle, setDetalle] = useState('');
  const reportar = useMutation({ mutationFn: () => createContextualReportApi(cuenta, { tipoObjeto, objetoId, motivo, descripcion: detalle.trim() || `Reporte por el motivo: ${motivo}` }) });
  if (reportar.isSuccess) {
    return (
      <HojaVista titulo="Reporte enviado" icono={<Flag size={24} aria-hidden="true" />} onCerrar={onCerrar} pie={<button type="button" className="vp-boton" onClick={onCerrar}>Listo</button>}>
        <p className="vp-hoja-para">Gracias. Lo revisaremos.</p>
      </HojaVista>
    );
  }
  return (
    <HojaVista
      titulo={`Reportar ${que}`} bajada="Solo lo ve el equipo de RepuesTop." fijo={reportar.isPending} onCerrar={onCerrar}
      pie={<button type="button" className="vp-boton" disabled={!motivo || reportar.isPending} onClick={() => reportar.mutate()}>{reportar.isPending ? 'Enviando…' : 'Enviar reporte'}</button>}
    >
      <fieldset className="vp-filtro">
        <legend>¿Qué tiene de malo?</legend>
        {MOTIVOS.map((m) => <button key={m} type="button" className="vp-chip" aria-pressed={motivo === m} onClick={() => setMotivo(m)}>{m}</button>)}
      </fieldset>
      <label className="vp-campo">Cuéntanos más (opcional)
        <textarea rows={3} maxLength={500} value={detalle} onChange={(e) => setDetalle(e.target.value)} />
      </label>
      {reportar.isError && <Aviso tono="rojo">{reportar.error.message}</Aviso>}
    </HojaVista>
  );
}

/** Bloquear o desbloquear a alguien, con su pregunta. */
export function ConfirmarBloqueo({ autor, bloqueado, onCerrar, onListo }) {
  const cliente = useQueryClient();
  const cambiar = useMutation({
    mutationFn: () => bloquearUsuario(autor.usuarioId, !bloqueado),
    onSuccess: () => { cliente.invalidateQueries({ queryKey: ['comunidad'] }); onCerrar(); onListo?.(); },
  });
  return (
    <ConfirmDialog
      isOpen title={bloqueado ? `¿Desbloquear a ${autor.nombre}?` : `¿Bloquear a ${autor.nombre}?`}
      message={bloqueado ? 'Volverán a verse en la Comunidad.' : 'Dejarán de verse mutuamente en la Comunidad.'}
      confirmLabel={bloqueado ? 'Desbloquear' : 'Bloquear'} cancelLabel="Volver" tone={bloqueado ? 'go' : 'danger'}
      isBusy={cambiar.isPending} error={cambiar.error?.message} onConfirm={() => cambiar.mutate()} onCancel={onCerrar}
    />
  );
}

/**
 * Los tres puntos de una publicación o un comentario: eliminar si es mío; reportar o bloquear si es de otra persona.
 * `eliminar` es la función que lo borra; `onListo(texto)` avisa lo que pasó.
 */
export default function MenuContenido({ tipo, id, autor, propio, eliminar, onListo }) {
  const [abierto, setAbierto] = useState(false);
  const [hoja, setHoja] = useState(null);
  const caja = useRef(null);
  const idMenu = useId();
  const que = tipo === 'COMUNIDAD_PUBLICACION' ? 'publicación' : 'comentario';
  const cliente = useQueryClient();
  const borrar = useMutation({ mutationFn: eliminar, onSuccess: () => { setHoja(null); cliente.invalidateQueries({ queryKey: ['comunidad'], predicate: ({ queryKey }) => queryKey[2] !== 'publicacion' }); onListo?.(tipo === 'COMUNIDAD_PUBLICACION' ? 'Publicación eliminada' : 'Comentario eliminado', 'eliminado'); } });

  useEffect(() => {
    if (!abierto) return undefined;
    caja.current?.querySelector('[role="menuitem"]')?.focus();
    const afuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
    document.addEventListener('pointerdown', afuera);
    return () => document.removeEventListener('pointerdown', afuera);
  }, [abierto]);

  const alPresionar = (e) => {
    if (!abierto) return;
    if (e.key === 'Escape') { setAbierto(false); caja.current.querySelector('button').focus(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const items = [...caja.current.querySelectorAll('[role="menuitem"]')];
      items[(items.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
    }
  };
  const ir = (a) => { setAbierto(false); setHoja(a); };

  return (
    <span className="co-menu" ref={caja} onKeyDown={alPresionar}>
      <button type="button" className="co-icono" aria-haspopup="menu" aria-expanded={abierto} aria-controls={idMenu} onClick={() => setAbierto((v) => !v)} aria-label={`Más opciones de ${tipo === 'COMUNIDAD_PUBLICACION' ? 'esta publicación' : 'este comentario'}`}><EllipsisVertical size={20} aria-hidden="true" /></button>
      {abierto && (
        <span className="co-menu-lista" role="menu" id={idMenu}>
          {propio
            ? <button type="button" role="menuitem" className="is-peligro" onClick={() => ir('eliminar')}><Trash2 size={18} aria-hidden="true" /> Eliminar</button>
            : (
              <>
                <button type="button" role="menuitem" onClick={() => ir('reportar')}><Flag size={18} aria-hidden="true" /> Reportar</button>
                <button type="button" role="menuitem" className="is-peligro" onClick={() => ir('bloquear')}><Ban size={18} aria-hidden="true" /> Bloquear a {autor.nombre}</button>
              </>
            )}
        </span>
      )}
      {hoja === 'reportar' && <HojaReporte tipoObjeto={tipo} objetoId={id} que={que} onCerrar={() => setHoja(null)} />}
      {hoja === 'bloquear' && <ConfirmarBloqueo autor={autor} onCerrar={() => setHoja(null)} onListo={() => onListo?.(`Bloqueaste a ${autor.nombre}`, 'bloqueado')} />}
      <ConfirmDialog
        isOpen={hoja === 'eliminar'} title={`¿Eliminar ${tipo === 'COMUNIDAD_PUBLICACION' ? 'tu publicación' : 'tu comentario'}?`} message="No se puede deshacer."
        confirmLabel="Eliminar" cancelLabel="Volver" isBusy={borrar.isPending} error={borrar.error?.message} onConfirm={() => borrar.mutate()} onCancel={() => setHoja(null)}
      />
    </span>
  );
}
