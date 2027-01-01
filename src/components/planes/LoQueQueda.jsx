import React from 'react';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { leerCupo } from '../../utils/cupos';
import Contador from './Contador';

/** Lo que cuenta el plan de una tienda. */
export const CONTABLES_TIENDA = ['productos.max', 'promocionados.max', 'promociones.max'];

/** «Lo que te queda» en «Mi plan»: un contador por cada cosa que el plan cuenta; lo que no trae, con su candado. */
export default function LoQueQueda({ claves }) {
  const { plan, permiso, permitido } = usePermisosCuenta();
  if (!plan || plan.sinRestricciones) return null;
  const visibles = claves.filter((clave) => permiso(clave) && (!permitido(clave) || leerCupo(permiso(clave))));
  if (!visibles.length) return null;
  return (
    <section className="vp-caja lq" aria-label="Lo que te queda">
      <h3>Lo que te queda</h3>
      {visibles.map((clave) => <Contador key={clave} clave={clave} />)}
    </section>
  );
}
