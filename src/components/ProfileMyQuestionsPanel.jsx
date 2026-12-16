import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, MessageCircleQuestion, Package, Search } from 'lucide-react';
import { getBuyerProductQuestionsApi, resolveMediaUrl } from '../services/api';
import { qk } from '../services/queryKeys';
import { ROUTES, productPath } from '../routes/paths';
import { consejoPreguntas } from '../utils/consejosPerfil';
import { BarraBuscar, Cargando, Contadores, ErrorVista, Estado, Ficha, SinResultados, Vacio, VistaPerfil, usePerfil } from './vista';
import { Cara, Globo, fechaCorta } from './conversacion/Conversacion';

const respuestaDe = (q) => q.respuesta || q.answer || '';
const preguntaDe = (q) => q.pregunta || q.texto || q.question || '';
const repuestoDe = (q) => q.productoNombre || q.productName || q.producto?.nombrePublicado || 'Repuesto';

/** «Mis preguntas»: lo que preguntó esta cuenta en los repuestos y lo que le respondieron. Es de solo lectura. */
export default function ProfileMyQuestionsPanel({ effectiveUserId }) {
  const navigate = useNavigate();
  const perfil = usePerfil();
  const [filtro, setFiltro] = useState('todas');
  const [buscar, setBuscar] = useState('');
  // También para la tienda: son las preguntas que hizo ELLA en repuestos de otras tiendas (el backend las saca del JWT),
  // distintas de las que recibe en los suyos.
  const consulta = useQuery({ queryKey: qk.buyerProductQuestions(effectiveUserId), queryFn: ({ signal }) => getBuyerProductQuestionsApi({ signal }), enabled: Boolean(effectiveUserId), staleTime: 60 * 1000 });

  const preguntas = consulta.data || [];
  const pendientes = preguntas.filter((q) => !respuestaDe(q)).length;
  const texto = buscar.trim().toLowerCase();
  const visibles = preguntas.filter((q) => (
    (filtro === 'todas' || (filtro === 'pendientes') === !respuestaDe(q))
    && (!texto || [repuestoDe(q), q.tiendaNombre, preguntaDe(q), respuestaDe(q)].some((valor) => String(valor || '').toLowerCase().includes(texto)))
  ));
  const consejo = consulta.isLoading || consulta.isError ? null : consejoPreguntas({ total: preguntas.length, pendientes }, false);

  return (
    <VistaPerfil vista="mis_preguntas" perfil={perfil === 'seller' ? 'buyer' : undefined} icono={MessageCircleQuestion} consejo={consejo && { ...consejo, alTocar: () => navigate(ROUTES.catalog) }}>
      {consulta.isLoading ? <Cargando texto="Cargando tus preguntas…" /> : consulta.isError && !consulta.data ? <ErrorVista onReintentar={() => consulta.refetch()} /> : preguntas.length === 0 ? (
        <Vacio icono={MessageCircleQuestion} titulo="Aún no has hecho preguntas" accion={<button type="button" className="vp-boton" onClick={() => navigate(ROUTES.catalog)}><Search size={18} aria-hidden="true" /> Buscar repuestos</button>}>
          En la página de cada repuesto puedes preguntarle a la tienda. Su respuesta queda aquí.
        </Vacio>
      ) : (
        <>
          <Contadores
            activo={filtro} onElegir={setFiltro} etiqueta="Filtrar preguntas"
            items={[
              { id: 'respondidas', valor: preguntas.length - pendientes, texto: 'Respondidas', icono: CheckCircle2, tono: 'verde' },
              { id: 'pendientes', valor: pendientes, texto: 'Esperando respuesta', icono: Clock, tono: 'azul' },
              { id: 'todas', valor: preguntas.length, texto: 'Todas', icono: MessageCircleQuestion, tono: 'gris' },
            ]}
          />
          <BarraBuscar valor={buscar} onCambio={setBuscar} placeholder="Busca por repuesto, tienda o palabra" />
          {visibles.length === 0 ? <SinResultados que="preguntas" onLimpiar={() => { setFiltro('todas'); setBuscar(''); }} /> : (
            <div className="vp-lista">
              {visibles.map((q, i) => {
                const respuesta = respuestaDe(q);
                const enlace = q.productoId ? productPath({ id: q.productoId, titulo: q.productoNombre }) : null;
                return (
                  <Ficha
                    key={q.id || i} className="vc-pregunta" icono={Package} foto={resolveMediaUrl(q.productoImagenUrl) || undefined}
                    arriba={q.tiendaNombre} titulo={enlace ? <Link to={enlace}>{repuestoDe(q)}</Link> : repuestoDe(q)}
                    estado={<Estado tono={respuesta ? 'verde' : 'azul'}>{respuesta ? 'Te respondieron' : 'Esperando respuesta'}</Estado>}
                    acciones={enlace && <Link className={`vp-boton ${respuesta ? '' : 'is-suave'}`} to={enlace}>Ver el repuesto</Link>}
                  >
                    <div className="vc-preguntas">
                      <Globo mio hora={fechaCorta(q.fechaPregunta || q.createdAt)}>{preguntaDe(q)}</Globo>
                      {respuesta
                        ? <Globo autor={`Respuesta de ${q.tiendaNombre || 'la tienda'}`} cara={<Cara tienda chica />} hora={fechaCorta(q.fechaRespuesta)}>{respuesta}</Globo>
                        : <p>La tienda aún no responde. Te avisaremos cuando lo haga.</p>}
                    </div>
                  </Ficha>
                );
              })}
            </div>
          )}
        </>
      )}
    </VistaPerfil>
  );
}
