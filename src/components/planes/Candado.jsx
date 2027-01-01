import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Lock } from 'lucide-react';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import '../../styles/candado-plan.css';

/**
 * El candado que va al costado de una función que el plan no trae, con el plan que la abre: «🔒 Medio». Al pasar por encima de la
 * función (o llegar con el teclado) dice qué plan hay que contratar. No se ve si la función está abierta. El clic lo maneja el
 * botón que lo lleva (`conCandado`). `corto`: solo el ícono, donde no cabe el nombre.
 */
export default function Candado({ clave, corto = false }) {
  const { permitido, permiso } = usePermisosCuenta();
  const ref = useRef(null);
  const [globo, setGlobo] = useState(null);
  const cerrado = !permitido(clave);

  useEffect(() => {
    if (!cerrado || !ref.current) return undefined;
    // Se muestra al pasar por toda la función, no solo por el ícono.
    const zona = ref.current.closest('button, a, [data-con-candado]') || ref.current;
    const mostrar = () => {
      const caja = (ref.current || zona).getBoundingClientRect();
      const abajo = caja.top < 90;
      setGlobo({ left: Math.min(Math.max(caja.left + caja.width / 2, 140), window.innerWidth - 140), top: abajo ? caja.bottom + 8 : caja.top - 8, abajo });
    };
    const ocultar = () => setGlobo(null);
    const eventos = [['mouseenter', mostrar], ['mouseleave', ocultar], ['focusin', mostrar], ['focusout', ocultar], ['click', ocultar]];
    eventos.forEach(([e, f]) => zona.addEventListener(e, f));
    window.addEventListener('scroll', ocultar, true);
    return () => {
      eventos.forEach(([e, f]) => zona.removeEventListener(e, f));
      window.removeEventListener('scroll', ocultar, true);
    };
  }, [cerrado]);

  if (!cerrado) return null;
  const suyo = permiso(clave);
  const plan = suyo?.abreEn?.[0]?.nombre;
  const texto = plan ? `Suscríbete al plan ${plan} para tener «${suyo.nombre}».` : 'No está en tu plan.';
  return (
    <span ref={ref} className="cnd">
      <Lock size={13} aria-hidden="true" />{plan && !corto && <b aria-hidden="true">{plan}</b>}
      <span className="cnd-lector">{texto}</span>
      {globo && createPortal(<span className={`cnd-globo ${globo.abajo ? 'es-abajo' : ''}`} aria-hidden="true" style={{ left: globo.left, top: globo.top }}>{texto}</span>, document.body)}
    </span>
  );
}
