import React from 'react';
import ICONOS from './iconosApp';

/** Un icono de la app por su nombre (`chevron-forward`; con `m:` los de Material Community Icons). Decorativo: el nombre lo pone quien lo usa. */
export default function Ico({ n, s = 24, c, className, style }) {
  return <svg className={className} width={s} height={s} viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" focusable="false" style={{ flex: '0 0 auto', color: c, ...style }}><path d={ICONOS[n]} /></svg>;
}
