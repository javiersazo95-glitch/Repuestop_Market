import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../routes/paths';
import { usePublicacion } from '../../comunidad/Conversa';
import { useDecir } from '../../comunidad/Piezas';
import { useMarcar } from '../../comunidad/usarComunidad';
import { Cargando, Fallo, PantallaApp, Vacio } from '../ui';
import Conversa from './Conversa';
import { Tarjeta } from './Muro';

/** Una publicación con sus comentarios (`app/comunidad/publicacion/[id]`). A ella llegan los avisos y los enlaces. */
export default function Publicacion({ id }) {
  const numero = Number(id);
  const ir = useNavigate();
  const { decir, nodo } = useDecir();
  const marcar = useMarcar(decir);
  const { data, isPending, isError, error, refetch } = usePublicacion(numero);
  return (
    <PantallaApp titulo="Publicación" volver={ROUTES.community} className="ac ac-detalle">
      {!(numero > 0) ? <Vacio icono="chatbubbles-outline" titulo="No encontramos esta publicación" /> : isPending ? <Cargando filas={2} alto={160} />
        : isError ? <Fallo titulo="No pudimos abrir la publicación" onReintentar={refetch}>{error.message}</Fallo> : (
          <>
            <Tarjeta completa publicacion={data.publicacion} marcar={marcar} decir={decir} onListo={() => ir(ROUTES.community, { replace: true })} />
            <Conversa id={numero} decir={decir} />
          </>
        )}
      {nodo}
    </PantallaApp>
  );
}
