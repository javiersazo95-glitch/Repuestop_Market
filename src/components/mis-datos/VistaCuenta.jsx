import React from 'react';
import { Bell, FileText, Lock, MapPin, Phone, Receipt, Truck, UserRound, Wrench } from 'lucide-react';
import { LEVEL_LABEL } from '../../utils/notificationPreferences';
import { Vacio, VistaMarco, Zona } from '../estudio/VistaZona';

/** Los datos puestos en uso: la ficha de la cuenta, la etiqueta de un envío y el documento de una compra. */
export default function VistaCuenta({ datos, foto, esTaller, abierta, onAbrir }) {
  const zona = { abierta, onAbrir };
  const nombre = datos.nombre.trim();
  const rut = datos.rut.trim();
  return (
    <VistaMarco abierta={abierta} className="vc">
      <div className="tv-portada">
        <span className="tv-sin-portada" />
        <Zona {...zona} id="identidad" nombre="foto y nombre" className="tv-identidad">
          {foto ? <img src={foto} alt="" referrerPolicy="no-referrer" /> : <i><UserRound size={20} aria-hidden="true" /></i>}
          <strong>{nombre || 'Tu nombre'}<small>{esTaller ? 'Taller' : 'Comprador'} en RepuesTop</small></strong>
        </Zona>
      </div>

      <div className="vc-cuerpo">
        <div className="vc-etiqueta">
          <h5><Truck size={13} aria-hidden="true" /> Tu próximo envío</h5>
          <Zona {...zona} id="contacto" nombre="contacto" className="vc-dato">
            <small>Recibe</small>
            <b>{nombre || 'Tu nombre'}</b>
            <p><Phone size={12} aria-hidden="true" /> {datos.telefono.trim() || 'Tu celular'}</p>
          </Zona>
          <Zona {...zona} id="direcciones" nombre="direcciones" className="vc-dato">
            <small>Dirección principal</small>
            {datos.direccion ? <p><MapPin size={12} aria-hidden="true" /> {[datos.direccion, datos.region].filter(Boolean).join(', ')}</p> : <Vacio>Aquí va tu dirección</Vacio>}
          </Zona>
          <span className="vc-barras" aria-hidden="true" />
        </div>

        <Zona {...zona} id="factura" nombre="facturación" className="vc-documento">
          <h5>{rut ? <FileText size={13} aria-hidden="true" /> : <Receipt size={13} aria-hidden="true" />} {rut ? 'Si pides factura' : 'Compras con boleta'}</h5>
          {rut ? (
            <dl>
              <div><dt>RUT</dt><dd>{rut}</dd></div>
              <div><dt>Razón social</dt><dd>{datos.razonSocial.trim() || '—'}</dd></div>
              <div><dt>Giro</dt><dd>{datos.giro.trim() || '—'}</dd></div>
            </dl>
          ) : <p>Agrega tu RUT si a veces compras con factura.</p>}
        </Zona>

        {esTaller && (
          <Zona {...zona} id="taller" nombre="tu taller" className="vc-taller">
            <p><Wrench size={13} aria-hidden="true" /> <span><b>Tu taller</b> tiene su propia página para tus clientes.</span></p>
          </Zona>
        )}

        <div className="vc-cuenta">
          <Zona {...zona} id="notificaciones" nombre="avisos"><Bell size={15} aria-hidden="true" /><span>Avisos<b>{LEVEL_LABEL[datos.avisos]}</b></span></Zona>
          <Zona {...zona} id="clave" nombre="clave"><Lock size={15} aria-hidden="true" /><span>Contraseña<b>••••••••</b></span></Zona>
        </div>
      </div>
    </VistaMarco>
  );
}
