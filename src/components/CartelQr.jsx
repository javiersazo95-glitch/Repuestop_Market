import React from 'react';
import { CarFront, Check, Clock, ShieldCheck, Tag } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { DEFAULT_STORE_COVER } from '../services/adapters';
import { canBookTaller } from '../utils/tallerBooking';
import { REPUESTIN_IMAGE } from './assistant/AssistantBits';
import '../styles/cartel-qr.css';

const VENTAJAS_TIENDA = [[CarFront, 'Busca por tu patente'], [Tag, 'Revisa precios y stock'], [ShieldCheck, 'Compra protegida']];
/** Lo que se anuncia de un taller que aún no publica servicios. */
const EN_SU_PERFIL = ['Servicios y precios', 'Horario y ubicación', 'Opiniones de clientes'];
const MAX_SERVICIOS = 4;

function Codigo({ enlace, titulo, detalle }) {
  return (
    <div className="cq-codigo">
      <QRCodeSVG value={enlace} size={512} level="M" marginSize={1} title="Código QR" />
      <p><strong>{titulo}</strong> {detalle}</p>
    </div>
  );
}

function CuerpoTienda({ enlace }) {
  return (
    <div className="cq-cuerpo">
      <div className="cq-texto">
        <h2>Encuentra tu repuesto <span>desde tu celular</span></h2>
        <ul>{VENTAJAS_TIENDA.map(([Icono, texto]) => <li key={texto}><Icono aria-hidden="true" /> {texto}</li>)}</ul>
      </div>
      <Codigo enlace={enlace} titulo="Escanea el código" detalle="Apunta con la cámara de tu teléfono" />
    </div>
  );
}

/** El del taller invita a agendar (si recibe citas en línea) y lleva sus servicios y su horario. */
function CuerpoTaller({ enlace, taller }) {
  const agenda = canBookTaller(taller);
  const servicios = [...new Set([...taller.services].sort((a, b) => b.featured - a.featured).map((s) => s.name))];
  const lista = servicios.length > 0 ? servicios.slice(0, MAX_SERVICIOS) : EN_SU_PERFIL;
  const horario = taller.only24Hours ? 'Las 24 horas, todos los días' : taller.hours;

  return (
    <div className="cq-medio">
      <h2>{agenda ? 'Agenda tu hora' : 'Revisa servicios y precios'} <span>desde tu celular</span></h2>
      <div>
        <Codigo enlace={enlace} titulo={agenda ? 'Escanea y agenda' : 'Escanea el código'}
          detalle={agenda ? 'Elige el día y la hora' : 'Apunta con tu cámara'} />
        <div className="cq-servicios">
          <h3>{servicios.length > 0 ? 'Nuestros servicios' : 'En nuestro perfil'}</h3>
          <ul>{lista.map((s) => <li key={s}><Check aria-hidden="true" /> <span>{s}</span></li>)}</ul>
          {servicios.length > MAX_SERVICIOS && <p>y {servicios.length - MAX_SERVICIOS} más al escanear</p>}
        </div>
      </div>
      {horario && <p className="cq-horario"><Clock aria-hidden="true" /> <span>{horario}</span></p>}
    </div>
  );
}

/**
 * El cartel para imprimir y pegar en el local, con la foto y el logo del negocio. El código QR es lo principal.
 * Con `taller` (su perfil) usa el diseño del taller. Todo mide según su ancho (`cqw`): se ve igual en miniatura y en la hoja.
 */
export default function CartelQr({ nombre, logo, foto, enlace, taller }) {
  // Un nombre largo se achica para caber en la portada.
  const tamano = Math.max(3.6, Math.min(7.2, 150 / Math.max(1, nombre.length)));
  // Las portadas de taller traen letras que saldrían cortadas: sin foto propia va una de un mecánico.
  const generica = taller ? '/workshop-hero-mechanic.webp' : DEFAULT_STORE_COVER;

  const datos = taller ? [taller.commune, taller.is24Hours && 'Urgencias 24 horas', taller.homeService && 'A\u00a0domicilio'].filter(Boolean) : [];

  return (
    <div className={`cq ${taller ? 'es-taller' : ''}`}>
      <div className="cq-hoja">
        <header className="cq-portada">
          <img className="cq-foto" src={foto || generica} alt="" />
          <div>
            {logo && <img src={logo} alt="" />}
            <h1 style={{ fontSize: `${tamano}cqw` }}>{nombre}</h1>
            <p>{taller ? 'Servicio automotriz' : 'Repuestos automotrices'}</p>
            {datos.length > 0 && <small>{datos.join(' · ')}</small>}
          </div>
        </header>

        {taller ? <CuerpoTaller enlace={enlace} taller={taller} /> : <CuerpoTienda enlace={enlace} />}

        <p className="cq-sello">
          <img src={REPUESTIN_IMAGE} alt="" />
          {taller
            ? <span><b>Repuestín recomienda este taller</b> Mira las opiniones de sus clientes en RepuesTop.</span>
            : <span><b>Repuestín recomienda esta tienda</b> Visítanos también en RepuesTop, el marketplace de repuestos de Chile.</span>}
        </p>

        <footer className="cq-pie">
          <span><img src="/repuestop_horizontal_logo.png" alt="RepuesTop" /></span>
          <p>{enlace.replace(/^https?:\/\/(www\.)?/, '')}</p>
        </footer>
      </div>
    </div>
  );
}
