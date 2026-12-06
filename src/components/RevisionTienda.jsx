import React from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getSellerVerificationStatusApi } from '../services/api';
import { ROUTES } from '../routes/paths';
import { fechaLarga, montoCLP } from '../utils/activacionTienda';

const DOCUMENTOS = [
  ['representativeDocument', 'Cédula del representante'],
  ['inicioActividadesDoc', 'Inicio de actividades (SII)'],
  ['patenteDoc', 'Patente comercial'],
  ['boletaFacturaDoc', 'Boleta o factura'],
  ['certificadoCumplimientoDoc', 'Certificado de cumplimiento tributario'],
];

/**
 * Tienda postulada y aún sin aprobar: en qué paso va, qué recibimos y qué viene después. Si la
 * verificación no se puede consultar, se muestra el recorrido sin fecha ni lista de documentos.
 */
export default function RevisionTienda({ sellerId, tienda, correo, plan, dentroCupo }) {
  const { data } = useQuery({
    queryKey: ['verificacion-tienda', sellerId],
    queryFn: () => getSellerVerificationStatusApi(sellerId),
    enabled: Boolean(sellerId),
    retry: false,
  });
  const documentos = DOCUMENTOS.filter(([campo]) => data?.[campo]);
  const enviado = data?.submittedAt ? fechaLarga(String(data.submittedAt).slice(0, 10)) : null;

  return (
    <main className="at-pagina">
      <section className="at-rev">
        <header className="at-rev-cabecera">
          {tienda && <p className="at-rev-tienda">{tienda}</p>}
          <h1>Estamos revisando tus documentos</h1>
          <p>
            Suele tomar entre 24 y 48 horas. Te escribiremos{correo ? <> a <strong>{correo}</strong></> : ' por correo'} cuando
            haya una respuesta.
          </p>
        </header>

        <ol className="at-rev-pasos">
          <li className="hecho">
            <span className="at-rev-marca"><Check size={14} aria-label="Listo" /></span>
            <h2>Cuenta creada</h2>
          </li>
          <li className="hecho">
            <span className="at-rev-marca"><Check size={14} aria-label="Listo" /></span>
            <h2>Documentos enviados</h2>
            {enviado && <p>{enviado}</p>}
            {documentos.length > 0 && (
              <details>
                <summary>Ver los {documentos.length} documentos</summary>
                <ul>{documentos.map(([campo, nombre]) => <li key={campo}>{nombre}</li>)}</ul>
              </details>
            )}
          </li>
          <li className="actual" aria-current="step">
            <span className="at-rev-marca" />
            <h2>Revisión de nuestro equipo</h2>
            <p>No tienes que hacer nada. Si falta algo, te lo pedimos por correo.</p>
          </li>
          <li>
            <span className="at-rev-marca" />
            <h2>Activas tu tienda</h2>
            {plan && (
              <p>
                {montoCLP(plan.implementacionMonto)} de implementación y {montoCLP(plan.mensualidadMonto)} al mes
                {dentroCupo ? `, con ${plan.mesesGratis} meses sin mensualidad` : ''}. Hasta entonces no pagas nada.
              </p>
            )}
          </li>
        </ol>

        <footer className="at-rev-pie">
          <Link className="at-boton at-boton-principal" to={ROUTES.profile}>Ir a mi perfil</Link>
          <Link className="at-rev-ayuda" to={ROUTES.helpContact}>Tengo una duda</Link>
        </footer>
      </section>
    </main>
  );
}
