import React, { useState } from 'react';
import { ChevronRight, FileSearch } from 'lucide-react';
import { useContador } from '../../hooks/usePermisosCuenta';
import { useInformeDisponible } from '../../hooks/useInformeDisponible';
import { datosInforme, frase } from '../../utils/datosInforme';
import { dinero } from '../tiendita/catalogo';
import ContadorInformes from './ContadorInformes';
import HojaInforme from './HojaInforme';

/**
 * La invitación a revisar un auto ajeno, en el mismo lugar donde se está mirando. `auto`: { ventaId } o { patente }. `forma`:
 * «tarjeta» en el aviso y el Garage de otro auto; «fila» donde ya hay mucho en pantalla. Apagado o para un negocio, no se ve.
 */
export default function AccesoInforme({ auto, forma = 'tarjeta', titulo = '¿Está limpio este auto?', precio }) {
  const disponible = useInformeDisponible();
  const [abierta, setAbierta] = useState(false);
  // Sin informes en el plan se puede pagar uno: la hoja lo explica.
  const cupo = useContador('informes.mes');
  if (!disponible) return null;
  const abrir = () => setAbierta(true);
  const incluye = frase(datosInforme().hay);
  return (
    <div className="vp inf">
      {forma === 'tarjeta' ? (
        <section className="inf-tarjeta">
          <header><i><FileSearch size={24} aria-hidden="true" /></i><div><h3>{titulo}</h3><p>{incluye ? `${incluye}.` : 'Revisa sus antecedentes antes de comprarlo.'}</p></div></header>
          {cupo && <ContadorInformes />}
          <button type="button" className="pg-boton" onClick={abrir}>{precio ? `Informe del auto · ${dinero(precio)}` : 'Ver informe del auto'}</button>
        </section>
      ) : <button type="button" className="inf-linea" onClick={abrir}><FileSearch size={20} aria-hidden="true" /><span>{titulo}{cupo && <small>{cupo.texto}</small>}</span><ChevronRight size={18} aria-hidden="true" /></button>}
      {abierta && <HojaInforme auto={auto} onCerrar={() => setAbierta(false)} />}
    </div>
  );
}
