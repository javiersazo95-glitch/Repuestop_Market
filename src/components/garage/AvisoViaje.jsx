import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { BatteryCharging, Fuel, MapPinned, Navigation, Smartphone } from 'lucide-react';
import { GOOGLE_PLAY_URL } from '../../config/mobileApp';
import { garagePath, profilePath } from '../../routes/paths';
import { VistaPerfil } from '../vista';
import { Volver } from './comun';

const QUE_HACE = [[MapPinned, 'Arma la ruta', 'con sus paradas, peajes y cuánto demoras.'], [Fuel, 'Calcula la bencina', 'según lo que gasta tu auto.'], [BatteryCharging, 'Revisa tu auto antes', 'y te dice si está listo para salir.'], [Navigation, 'Te acompaña manejando', 'con avisos de voz por el camino.']];

/** El planificador de viajes vive en la app: aquí se explica y se lleva a Google Play. */
export default function AvisoViaje({ id }) {
  return (
    <VistaPerfil vista="garage_viaje" perfil="buyer" icono={MapPinned} titulo="Planificador de viaje" bajada="Una función exclusiva de la app de RepuesTop." className="ga"
      consejo={{ texto: 'Para acompañarte en la ruta necesito ir contigo en el teléfono. Descarga la app, entra con tu misma cuenta y tu auto ya estará ahí.' }}>
      <Volver a={id ? garagePath(id) : profilePath('garage')}>{id ? 'Volver a mi auto' : 'Volver a mi Garage'}</Volver>
      <section className="ga-viaje">
        <div className="ga-viaje-texto">
          <span className="ga-sello-app"><Smartphone size={17} aria-hidden="true" /> Solo en la app</span>
          <h3>¿Sales a la carretera? Vamos juntos</h3>
          <ul>{QUE_HACE.map(([Icono, titulo, texto], i) => <li key={titulo} style={{ '--i': i }}><i><Icono size={21} aria-hidden="true" /></i><span><strong>{titulo}</strong> {texto}</span></li>)}</ul>
          {GOOGLE_PLAY_URL ? <a className="vp-guia-boton" href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer"><Smartphone size={20} aria-hidden="true" /> Descargar en Google Play</a> : <p>Búscala como «RepuesTop» en Google Play.</p>}
        </div>
        {GOOGLE_PLAY_URL && <div className="ga-viaje-qr"><QRCodeSVG value={GOOGLE_PLAY_URL} size={148} marginSize={2} title="Código para descargar la app" /><span>Escanéalo con tu teléfono</span></div>}
      </section>
    </VistaPerfil>
  );
}
