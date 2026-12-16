import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, Loader2, MessageCircleQuestion, Package, Send } from 'lucide-react';
import { resolveMediaUrl, answerProductQuestionApi } from '../services/api';
import { productPath, profilePath } from '../routes/paths';
import { consejoPreguntas } from '../utils/consejosPerfil';
import { Aviso, BarraBuscar, Cargando, Contadores, ErrorVista, Estado, Ficha, SinResultados, Vacio, VistaPerfil } from './vista';
import { Cara, Globo, fechaCorta } from './conversacion/Conversacion';

function questionProductId(question) {
  return String(question.productoId ?? question.productId ?? question.product?.id ?? question.producto?.id ?? '');
}

function questionText(question) {
  return question.pregunta || question.texto || question.question || question.message || 'Pregunta sin detalle';
}

function questionAnswer(question) {
  return question.respuesta || question.answer || question.sellerResponse || '';
}

export default function SellerProductQuestionsPanel({
  questions = [],
  products = [],
  loading,
  error,
  initialProductId,
  onClearProduct,
  onQuestionAnswered,
  onReintentar,
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [draftAnswers, setDraftAnswers] = useState({});
  const [submittingIds, setSubmittingIds] = useState({});
  const [actionError, setActionError] = useState(null);
  const selectedProductId = initialProductId ? String(initialProductId) : '';

  const productsById = useMemo(() => new Map(products.map((product) => [String(product.id), product])), [products]);
  const normalized = useMemo(() => questions.map((question) => {
    const productId = questionProductId(question);
    const embeddedProduct = question.product || question.producto || {};
    const product = productsById.get(productId) || embeddedProduct;
    return {
      ...question,
      productId,
      product,
      text: questionText(question),
      answer: questionAnswer(question),
    };
  }), [questions, productsById]);

  const filtered = normalized.filter((question) => {
    if (selectedProductId && question.productId !== selectedProductId) return false;
    if (status === 'pending' && question.answer) return false;
    if (status === 'answered' && !question.answer) return false;
    const query = search.trim().toLocaleLowerCase('es');
    if (!query) return true;
    const productName = question.product?.nombrePublicado || question.product?.repuestoNombre || question.product?.nombre || question.productName || question.productoNombre || '';
    return `${productName} ${question.text} ${question.answer}`.toLocaleLowerCase('es').includes(query);
  });

  const groups = useMemo(() => {
    const result = new Map();
    filtered.forEach((question) => {
      const key = question.productId || `unknown-${question.id}`;
      if (!result.has(key)) result.set(key, { product: question.product, questions: [] });
      result.get(key).questions.push(question);
    });
    return [...result.entries()];
  }, [filtered]);

  const pendingCount = normalized.filter((question) => !question.answer).length;
  const answeredCount = normalized.length - pendingCount;
  const selectedProduct = selectedProductId ? productsById.get(selectedProductId) : null;

  const handleSendAnswer = async (productId, questionId) => {
    const text = (draftAnswers[questionId] || '').trim();
    if (!text) return;
    setSubmittingIds((prev) => ({ ...prev, [questionId]: true }));
    setActionError(null);
    try {
      await answerProductQuestionApi(productId, questionId, { respuesta: text });
      setDraftAnswers((prev) => ({ ...prev, [questionId]: '' }));
      if (onQuestionAnswered) onQuestionAnswered();
    } catch (err) {
      setActionError(err.message || 'No se pudo enviar la respuesta.');
    } finally {
      setSubmittingIds((prev) => ({ ...prev, [questionId]: false }));
    }
  };

  const nombreElegido = selectedProduct?.nombrePublicado || selectedProduct?.repuestoNombre || selectedProduct?.nombre || 'un repuesto';
  const consejo = loading || error ? null : consejoPreguntas({ total: normalized.length, pendientes: pendingCount }, true);

  return (
    <VistaPerfil vista="preguntas_productos" icono={MessageCircleQuestion} consejo={consejo && { ...consejo, alTocar: () => setStatus(consejo.filtro) }}>
      {loading ? <Cargando texto="Cargando las preguntas…" /> : error && normalized.length === 0 ? <ErrorVista onReintentar={onReintentar}>{error}</ErrorVista> : normalized.length === 0 ? (
        <Vacio icono={MessageCircleQuestion} titulo="Aún no te hacen preguntas" accion={<button type="button" className="vp-boton is-suave" onClick={() => navigate(profilePath('productos'))}>Ir a mis repuestos</button>}>
          Cuando alguien pregunte en uno de tus repuestos, podrás responderle desde aquí.
        </Vacio>
      ) : (
        <>
          <Contadores
            activo={status} onElegir={setStatus} etiqueta="Filtrar preguntas"
            items={[
              { id: 'pending', valor: pendingCount, texto: 'Por responder', icono: Clock, tono: 'ambar' },
              { id: 'answered', valor: answeredCount, texto: 'Respondidas', icono: CheckCircle2, tono: 'verde' },
              { id: 'all', valor: normalized.length, texto: 'Todas', icono: MessageCircleQuestion, tono: 'gris' },
            ]}
          />
          {selectedProductId && <Aviso tono="azul" icono={Package} titulo={`Solo las preguntas de ${nombreElegido}`} accion={<button type="button" className="vp-boton is-suave" onClick={onClearProduct}>Ver todas</button>} />}
          <BarraBuscar valor={search} onCambio={setSearch} placeholder="Busca por repuesto o palabra" />
          {(error || actionError) && <Aviso tono="rojo" icono={AlertTriangle}>{error || actionError}</Aviso>}
          {groups.length === 0 ? <SinResultados que="preguntas" onLimpiar={() => { setStatus('all'); setSearch(''); if (selectedProductId) onClearProduct?.(); }} /> : (
            <div className="vp-lista">
              {groups.map(([productId, group]) => {
                const product = group.product || productsById.get(productId) || {};
                // La pregunta ya trae nombre, SKU y foto del repuesto, por si no está entre los cargados.
                const firstQuestion = group.questions[0] || {};
                const name = product.nombrePublicado || product.repuestoNombre || product.nombre || firstQuestion.productName || firstQuestion.productoNombre || 'Repuesto publicado';
                const rawPhoto = product.imageUrls?.[0] || product.imagenUrl || product.photoUri || firstQuestion.productoImagenUrl;
                const sku = product.skuProveedor || product.sku || firstQuestion.productoSku;
                const faltan = group.questions.filter((question) => !question.answer).length;
                return (
                  <Ficha
                    key={productId} className="vc-pregunta" icono={Package} foto={resolveMediaUrl(rawPhoto) || undefined} tono={faltan ? 'ambar' : undefined}
                    titulo={productId.startsWith('unknown-') ? name : <Link to={productPath({ id: productId, titulo: name })} title="Ver el repuesto publicado">{name}</Link>}
                    datos={[sku && `Código: ${sku}`]}
                    estado={<Estado tono={faltan ? 'ambar' : 'verde'}>{faltan ? `${faltan} por responder` : 'Todo respondido'}</Estado>}
                  >
                    {group.questions.map((question, index) => {
                      const qId = question.id || index;
                      const enviando = submittingIds[qId];
                      const nombre = question.compradorNombre || question.userName || question.usuarioNombre || question.authorName || 'Cliente';
                      return (
                        <div className="vc-preguntas" key={qId}>
                          <Globo autor={nombre} cara={<Cara chica />} hora={fechaCorta(question.fechaPregunta || question.createdAt || question.fechaCreacion)}>{question.text}</Globo>
                          {question.answer ? <Globo mio hora={fechaCorta(question.fechaRespuesta)}>{question.answer}</Globo> : (
                            <form className="vc-responder" onSubmit={(event) => { event.preventDefault(); handleSendAnswer(question.productId, question.id); }}>
                              <textarea rows="2" value={draftAnswers[qId] || ''} onChange={(event) => setDraftAnswers((prev) => ({ ...prev, [qId]: event.target.value }))} placeholder="Escribe tu respuesta" aria-label={`Tu respuesta a ${nombre}`} disabled={enviando} />
                              <button type="submit" className="vp-boton" disabled={!draftAnswers[qId]?.trim() || enviando}>{enviando ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />} Responder</button>
                              <small>La verán todos los que miren este repuesto.</small>
                            </form>
                          )}
                        </div>
                      );
                    })}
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
