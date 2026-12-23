import React from 'react';
import { GOOGLE_PLAY_URL } from '../../../config/mobileApp';
import { garagePath, profilePath } from '../../../routes/paths';
import { Boton, Estado, Ico, Txt } from '../ui';
import { Pantalla } from './piezasLlave';

const QUE_HACE = [
  ['map-outline', 'blue', 'Arma la ruta', 'Con sus paradas, sus peajes y cuánto demoras.'],
  ['m:gas-station', 'green', 'Calcula la bencina', 'Según lo que gasta tu auto.'],
  ['build-outline', 'amber', 'Revisa tu auto antes', 'Te dice si está listo para salir.'],
  ['navigate-outline', 'purple', 'Te acompaña manejando', 'Con avisos de voz por el camino.'],
];

/** El planificador de viajes es exclusivo de la app: se explica y se lleva a Google Play. */
export default function Viaje({ id }) {
  return (
    <Pantalla titulo="Planificador de viaje" volver={id ? garagePath(id) : profilePath('garage')}>
      <img className="al-viaje-foto" src="/garage/viaje-banner.webp" alt="" />
      <section className="al-carta al-viaje">
        <Estado tono="blue" icono="phone-portrait-outline">Solo en la app</Estado>
        <Txt v="h2">Planifica tu viaje con la app</Txt>
        <Txt c="muted" as="p">Entra con tu misma cuenta y tu auto ya estará ahí, con su kilometraje y sus mantenciones.</Txt>
        <ul>{QUE_HACE.map(([icono, tono, titulo, texto]) => <li key={titulo}><i className={`ap-redondo es-${tono}`}><Ico n={icono} s={20} /></i><span><Txt v="strong">{titulo}</Txt><Txt v="caption" c="muted">{texto}</Txt></span></li>)}</ul>
        {GOOGLE_PLAY_URL ? <Boton ancho alto="lg" icono="logo-google-playstore" href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer">Descargar en Google Play</Boton> : <Txt c="muted" as="p">Búscala como «RepuesTop» en Google Play.</Txt>}
      </section>
    </Pantalla>
  );
}
