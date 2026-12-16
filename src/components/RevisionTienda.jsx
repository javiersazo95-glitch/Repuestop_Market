import React from 'react';
import { Link } from 'react-router-dom';
import { Check, HelpCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getSellerVerificationStatusApi } from '../services/api';
import { ROUTES } from '../routes/paths';
import { fechaLarga, montoCLP } from '../utils/activacionTienda';
import { PlanMarco } from './MiPlanPartes';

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
    <PlanMarco
      titulo="Estamos revisando tus documentos"
      bajada="Suele tomar entre 24 y 48 horas."
      consejo={{ texto: 'Ya tenemos tus documentos. Por ahora no tienes que hacer nada.' }}
    >
      <section className="vp-caja">
        {tienda && <p className="vd-tienda">{tienda}</p>}
        <p>Te escribiremos{correo ? <> a <strong className="vd-correo">{correo}</strong></> : ' por correo'} cuando haya una respuesta.</p>
        <ol className="vd-recorrido">
          <li className="is-hecho">
            <i><Check size={14} aria-label="Listo" /></i>
            <h4>Cuenta creada</h4>
          </li>
          <li className="is-hecho">
            <i><Check size={14} aria-label="Listo" /></i>
            <h4>Documentos enviados</h4>
            {enviado && <p>{enviado}</p>}
            {documentos.length > 0 && (
              <details>
                <summary>Ver los {documentos.length} documentos</summary>
                <ul>{documentos.map(([campo, nombre]) => <li key={campo}>{nombre}</li>)}</ul>
              </details>
            )}
          </li>
          <li className="actual" aria-current="step">
            <h4>Revisión de nuestro equipo</h4>
            <p>No tienes que hacer nada. Si falta algo, te lo pedimos por correo.</p>
          </li>
          <li>
            <h4>Activas tu tienda</h4>
            {plan && (
              <p>
                {montoCLP(plan.implementacionMonto)} de implementación y {montoCLP(plan.mensualidadMonto)} al mes
                {dentroCupo ? `, con ${plan.mesesGratis} meses sin mensualidad` : ''}. Hasta entonces no pagas nada.
              </p>
            )}
          </li>
        </ol>
        <Link className="vp-enlace" to={ROUTES.helpContact}><HelpCircle size={17} aria-hidden="true" /> Tengo una duda</Link>
      </section>
    </PlanMarco>
  );
}
