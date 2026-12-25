import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, KeyRound, Loader2, Trash2 } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { crearClaveApiTiendaApi, getClaveApiTiendaApi, revocarClaveApiTiendaApi } from '../services/api';
import { fechaLarga } from '../utils/activacionTienda';
import MiPlanAvisoVenta from './MiPlanAvisoVenta';
import { Aviso, HojaVista } from './vista';

/** Clave de la API de la tienda (plan Avanzado): crearla, verla una sola vez y quitarla. */
export default function MiPlanIntegracion({ sellerId }) {
  const [estado, setEstado] = useState(null);
  const [nueva, setNueva] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [confirmar, setConfirmar] = useState(null);

  useEffect(() => {
    let vivo = true;
    getClaveApiTiendaApi(sellerId).then((d) => { if (vivo) setEstado(d); }).catch(() => {});
    return () => { vivo = false; };
  }, [sellerId]);

  if (!estado?.incluidoEnPlan) return null;

  const intentar = async (accion) => {
    setOcupado(true);
    setMensaje('');
    try {
      await accion();
    } catch (e) {
      setMensaje(e?.message || 'No pudimos completar la acción.');
    }
    setOcupado(false);
  };

  const crear = () => {
    setConfirmar(null);
    intentar(async () => {
      const creada = await crearClaveApiTiendaApi(sellerId);
      setNueva(creada.claveNueva);
      setEstado(creada);
    });
  };

  const quitar = () => {
    setConfirmar(null);
    intentar(async () => {
      await revocarClaveApiTiendaApi(sellerId);
      setNueva('');
      setEstado({ incluidoEnPlan: true });
    });
  };

  const copiar = () => intentar(async () => {
    await navigator.clipboard.writeText(nueva);
    setMensaje('Clave copiada.');
  });

  return (
    <section className="vp-caja" aria-labelledby="ig-titulo">
      <h3 id="ig-titulo">Conecta tu sistema</h3>
      <p>Actualiza stock y precios y lee tus ventas con nuestra API. <Link className="vp-enlace" to={ROUTES.developers}>Ver documentación</Link></p>
      {nueva ? (
        <>
          <p><strong>Cópiala ahora:</strong> no la volveremos a mostrar.</p>
          <code className="vd-clave-api">{nueva}</code>
        </>
      ) : estado.prefijo ? (
        <p>
          Clave <code>{estado.prefijo}…</code>, creada el {fechaLarga(estado.creadaAt?.slice(0, 10))}.
          {estado.ultimoUsoAt ? ` Último uso: ${fechaLarga(estado.ultimoUsoAt.slice(0, 10))}.` : ' Aún sin uso.'}
        </p>
      ) : null}
      <div className="vp-ficha-acciones">
        {nueva && <button type="button" className="vp-boton" onClick={copiar}><Copy size={17} aria-hidden="true" /> Copiar clave</button>}
        <button type="button" className="vp-boton is-suave" onClick={estado.prefijo ? () => setConfirmar('crear') : crear} disabled={ocupado}>
          {ocupado ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <KeyRound size={17} aria-hidden="true" />} {estado.prefijo ? 'Crear una nueva' : 'Crear clave'}
        </button>
        {estado.prefijo && <button type="button" className="vp-enlace is-peligro" onClick={() => setConfirmar('quitar')} disabled={ocupado}><Trash2 size={16} aria-hidden="true" /> Quitar clave</button>}
      </div>
      {mensaje && <div role="status"><Aviso tono="azul">{mensaje}</Aviso></div>}
      <MiPlanAvisoVenta sellerId={sellerId} />
      {confirmar && (
        <HojaVista
          titulo={confirmar === 'crear' ? '¿Crear una nueva?' : '¿Quitar la clave?'}
          onCerrar={() => setConfirmar(null)}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" onClick={() => setConfirmar(null)}>Cancelar</button>
              <button type="button" className="vp-boton is-peligro" onClick={confirmar === 'crear' ? crear : quitar}>{confirmar === 'crear' ? 'Crear una nueva' : 'Quitar clave'}</button>
            </>
          )}
        >
          <p>{confirmar === 'crear' ? 'La clave actual dejará de funcionar.' : 'Tu sistema dejará de conectarse.'}</p>
        </HojaVista>
      )}
    </section>
  );
}
