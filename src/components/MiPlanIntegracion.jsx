import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { crearClaveApiTiendaApi, getClaveApiTiendaApi, revocarClaveApiTiendaApi } from '../services/api';
import { fechaLarga } from '../utils/activacionTienda';
import '../styles/integracion.css';

/** Clave de la API de la tienda (plan Avanzado): crearla, verla una sola vez y quitarla. */
export default function MiPlanIntegracion({ sellerId }) {
  const [estado, setEstado] = useState(null);
  const [nueva, setNueva] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState('');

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
    if (estado.prefijo && !window.confirm('La clave actual dejará de funcionar. ¿Crear una nueva?')) return;
    intentar(async () => {
      const creada = await crearClaveApiTiendaApi(sellerId);
      setNueva(creada.claveNueva);
      setEstado(creada);
    });
  };

  const quitar = () => {
    if (!window.confirm('Tu sistema dejará de conectarse. ¿Quitar la clave?')) return;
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
    <section className="ig-caja" aria-labelledby="ig-titulo">
      <h2 id="ig-titulo">Conecta tu sistema</h2>
      <p>Actualiza stock y precios y lee tus ventas con nuestra API. <Link to={ROUTES.developers}>Ver documentación</Link></p>
      {nueva ? (
        <>
          <p><strong>Cópiala ahora:</strong> no la volveremos a mostrar.</p>
          <code className="ig-clave">{nueva}</code>
        </>
      ) : estado.prefijo ? (
        <p>
          Clave <code>{estado.prefijo}…</code>, creada el {fechaLarga(estado.creadaAt?.slice(0, 10))}.
          {estado.ultimoUsoAt ? ` Último uso: ${fechaLarga(estado.ultimoUsoAt.slice(0, 10))}.` : ' Aún sin uso.'}
        </p>
      ) : null}
      <div className="ig-botones">
        {nueva && <button type="button" onClick={copiar}>Copiar clave</button>}
        <button type="button" onClick={crear} disabled={ocupado}>
          {ocupado && <Loader2 size={15} className="spin" />} {estado.prefijo ? 'Crear una nueva' : 'Crear clave'}
        </button>
        {estado.prefijo && <button type="button" onClick={quitar} disabled={ocupado}>Quitar clave</button>}
      </div>
      {mensaje && <p role="status">{mensaje}</p>}
    </section>
  );
}
