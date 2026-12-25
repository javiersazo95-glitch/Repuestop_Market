import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * La pestaña elegida, guardada en la dirección (`?pestana=`): volver desde un detalle la conserva. `inicial` es con cuál parte, o
 * null mientras no se sabe, para no saltar de una a otra; una vez puesta ya no cambia sola.
 */
export function usePestanaEnRuta(ids, inicial) {
  const [params, setParams] = useSearchParams();
  const pedida = ids.includes(params.get('pestana')) ? params.get('pestana') : null;
  const pestana = pedida || inicial;
  const elegir = (valor) => setParams((actual) => { const siguiente = new URLSearchParams(actual); siguiente.set('pestana', valor); return siguiente; }, { replace: true });
  useEffect(() => {
    if (pestana && !pedida) elegir(pestana);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pestana, pedida]);
  return { pestana, elegir };
}
