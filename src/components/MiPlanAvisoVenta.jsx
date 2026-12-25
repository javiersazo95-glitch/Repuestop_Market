import React, { useEffect, useState } from 'react';
import { BellRing, Copy, Loader2, Trash2 } from 'lucide-react';
import { getAvisoVentaApi, guardarAvisoVentaApi, probarAvisoVentaApi, quitarAvisoVentaApi } from '../services/api';
import { Aviso } from './vista';

/** Aviso de cada venta al sistema de la tienda: la dirección, una prueba y cómo respondió. Va dentro de «Conecta tu sistema». */
export default function MiPlanAvisoVenta({ sellerId }) {
  const [estado, setEstado] = useState(null);
  const [url, setUrl] = useState('');
  const [secreto, setSecreto] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => {
    let vivo = true;
    getAvisoVentaApi(sellerId).then((d) => { if (vivo) { setEstado(d); setUrl(d?.url || ''); } }).catch(() => {});
    return () => { vivo = false; };
  }, [sellerId]);

  if (!estado) return null;

  const intentar = async (que, accion) => {
    setOcupado(que);
    setMensaje(null);
    try {
      await accion();
    } catch (e) {
      setMensaje({ tono: 'rojo', texto: e?.message || 'No pudimos completar la acción.' });
    }
    setOcupado('');
  };

  const guardar = (e) => {
    e.preventDefault();
    intentar('guardar', async () => {
      const d = await guardarAvisoVentaApi(sellerId, url.trim());
      setEstado(d);
      if (d.secretoNuevo) setSecreto(d.secretoNuevo);
      setMensaje({ tono: 'verde', texto: 'Dirección guardada. Pruébala antes de tu próxima venta.' });
    });
  };
  const probar = () => intentar('probar', async () => {
    const d = await probarAvisoVentaApi(sellerId);
    setEstado(d);
    setMensaje(d.ultimoError ? { tono: 'rojo', texto: d.ultimoError } : { tono: 'verde', texto: 'Tu sistema recibió la prueba.' });
  });
  const quitar = () => intentar('quitar', async () => {
    await quitarAvisoVentaApi(sellerId);
    setEstado({ url: null });
    setUrl('');
    setSecreto('');
  });
  const copiar = () => intentar('copiar', async () => {
    await navigator.clipboard.writeText(secreto);
    setMensaje({ tono: 'azul', texto: 'Secreto copiado.' });
  });

  const cambio = url.trim() !== (estado.url || '');
  return (
    <form onSubmit={guardar} aria-labelledby="av-titulo">
      <h4 id="av-titulo">Avisos de venta</h4>
      <p>Tu sistema recibe cada venta al momento y descuenta el stock.</p>
      <label className="vp-campo">
        <span>Dirección de tu sistema</span>
        <input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://tu-sistema.cl/ventas" maxLength={500} disabled={Boolean(ocupado)} />
      </label>
      {secreto && (
        <>
          <p><strong>Copia el secreto ahora:</strong> sirve para comprobar que el aviso es nuestro y no lo volveremos a mostrar.</p>
          <code className="vd-clave-api">{secreto}</code>
        </>
      )}
      {estado.url && estado.ultimoError && !mensaje && <Aviso tono="ambar">{estado.ultimoError}{estado.pendientes > 0 ? ' Seguimos intentando.' : ''}</Aviso>}
      <div className="vp-ficha-acciones">
        {secreto && <button type="button" className="vp-boton is-suave" onClick={copiar}><Copy size={17} aria-hidden="true" /> Copiar secreto</button>}
        {(cambio || !estado.url) && (
          <button type="submit" className="vp-boton" disabled={!url.trim() || Boolean(ocupado)}>{ocupado === 'guardar' ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : null} Guardar</button>
        )}
        {estado.url && !cambio && (
          <button type="button" className="vp-boton is-suave" onClick={probar} disabled={Boolean(ocupado)}>
            {ocupado === 'probar' ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <BellRing size={17} aria-hidden="true" />} Enviar prueba
          </button>
        )}
        {estado.url && <button type="button" className="vp-enlace is-peligro" onClick={quitar} disabled={Boolean(ocupado)}><Trash2 size={16} aria-hidden="true" /> Dejar de avisar</button>}
      </div>
      {mensaje && <div role="status"><Aviso tono={mensaje.tono}>{mensaje.texto}</Aviso></div>}
    </form>
  );
}
