import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  createSellerWithdrawalApi, getSellerBankAccountApi, getSellerPendingWithdrawalsApi, getSellerWithdrawalDetailApi, getSellerWithdrawalsApi,
} from '../services/api';
import { formatCLP, formatDate, isCompleteBankAccount } from '../components/retiros/formato';
import { qk } from '../services/queryKeys';
import { yaSeAvisoDelPlan } from '../utils/limitePlan';

const EMPTY_PENDING = { pedidos: [], totalARetirar: 0, retenidos: [], totalRetenido: 0, cargos: [], totalCargos: 0, fondosRetenidos: false, motivoRetencion: null, proximoRetiroDesde: null };

/** Los montos y las acciones de «Retirar dinero». La vista (`SellerWithdrawalsPanel`) solo los muestra. */
export function useRetiros(sellerId) {
  const [showHistory, setShowHistory] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'historial');
  const [pending, setPending] = useState(EMPTY_PENDING);
  const [history, setHistory] = useState([]);
  const [bankAccount, setBankAccount] = useState(null);
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [showBankModal, setShowBankModal] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadWithdrawals = useCallback(async () => {
    if (!sellerId) return;
    setLoading(true);
    setLoadError('');
    try {
      const [pendingData, historyData] = await Promise.all([
        getSellerPendingWithdrawalsApi(sellerId),
        getSellerWithdrawalsApi(sellerId),
      ]);

      // Si la consulta falla, api.js responde un molde en cero sin `pedidos`: decir «$0» sería falso.
      if (!Array.isArray(pendingData?.pedidos)) throw new Error('No pudimos consultar tu dinero. Inténtalo otra vez.');

      const historyList = Array.isArray(historyData) ? historyData : [];

      // Filtro de seguridad: excluir cualquier pedido que ya esté asociado a un retiro solicitado o pagado
      const pedidosFiltrados = (pendingData?.pedidos || []).filter((p) => {
        if (p.retiroId || p.solicitado) return false;
        const estadoUpper = String(p.estado || '').toUpperCase();
        return estadoUpper !== 'SOLICITADO' && estadoUpper !== 'PAGADO' && estadoUpper !== 'RETIRADO';
      });

      const retenidosFiltrados = (pendingData?.retenidos || []).filter((p) => {
        if (p.retiroId || p.solicitado) return false;
        const estadoUpper = String(p.estado || '').toUpperCase();
        return estadoUpper !== 'SOLICITADO' && estadoUpper !== 'PAGADO' && estadoUpper !== 'RETIRADO';
      });

      // U9: reembolsos totales por veredicto; se descuentan del proximo retiro.
      const cargos = (pendingData?.cargos || []).filter((p) => !p.retiroId && !p.solicitado);
      const totalCargos = cargos.reduce((acc, p) => acc + Number(p.valor || 0), 0);
      const totalARetirar = pedidosFiltrados.reduce((acc, p) => acc + Number(p.valor || 0), 0) + totalCargos;
      const totalRetenido = retenidosFiltrados.reduce((acc, p) => acc + Number(p.valor || 0), 0);

      setPending({
        pedidos: pedidosFiltrados,
        totalARetirar,
        retenidos: retenidosFiltrados,
        totalRetenido,
        cargos,
        totalCargos,
        // H59 fase 4: tienda suspendida. El backend rechaza el retiro y explica por que.
        fondosRetenidos: Boolean(pendingData?.fondosRetenidos),
        motivoRetencion: pendingData?.motivoRetencion || null,
        // Los días que su plan pide entre un retiro y otro.
        proximoRetiroDesde: pendingData?.proximoRetiroDesde || null,
      });
      setHistory(historyList);
    } catch (err) {
      setLoadError(err.message || 'No se pudo cargar la información de retiros.');
    } finally {
      setLoading(false);
    }
  }, [sellerId]);

  useEffect(() => { loadWithdrawals(); }, [loadWithdrawals]);

  // La alerta de retiro fallido del header llega con ?corregir=datos-bancarios: abre el formulario
  // de datos bancarios para que el vendedor los corrija antes de volver a pedir el retiro.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('corregir') !== 'datos-bancarios' || !sellerId) return;
    const next = new URLSearchParams(searchParams);
    next.delete('corregir');
    setSearchParams(next, { replace: true });
    setNotice({ type: 'warning', message: 'Tu último retiro no pudo depositarse. Corrige tus datos bancarios y vuelve a solicitarlo.' });
    // El formulario toma los datos actuales al montarse: hay que tenerlos antes de abrirlo.
    getSellerBankAccountApi(sellerId)
      .then(setBankAccount)
      .catch(() => setBankAccount(null))
      .finally(() => setShowBankModal(true));
  }, [searchParams, setSearchParams, sellerId]);

  const withdrawalInProgress = useMemo(
    () => history.find((withdrawal) => String(withdrawal.estado || '').toUpperCase() === 'SOLICITADO'),
    [history]
  );

  // Lo que se libera antes, primero.
  const heldByRelease = useMemo(
    () => [...pending.retenidos].sort((a, b) => String(a.disponibleDesde || '').localeCompare(String(b.disponibleDesde || ''))),
    [pending.retenidos]
  );
  // Misma consulta que el menú y el Resumen: la cuenta sale de lo ya cargado.
  const cuentaQuery = useQuery({
    queryKey: qk.sellerBankAccount(sellerId),
    queryFn: () => getSellerBankAccountApi(sellerId),
    enabled: Boolean(sellerId),
    staleTime: 5 * 60 * 1000,
  });

  const openBank = async () => {
    try {
      setBankAccount(await getSellerBankAccountApi(sellerId));
    } catch {
      setBankAccount(null);
    }
    setShowBankModal(true);
  };
  const bankSaved = (account) => {
    setBankAccount(account);
    queryClient.invalidateQueries({ queryKey: qk.sellerBankAccount(sellerId) });
    setShowBankModal(false);
    setNotice({ type: 'success', message: 'Tus datos bancarios se guardaron correctamente.' });
  };

  const closeHistory = () => {
    setShowHistory(false);
    if (searchParams.get('tab') === 'historial') {
      const next = new URLSearchParams(searchParams);
      next.delete('tab');
      setSearchParams(next, { replace: true });
    }
  };

  const startWithdrawal = async () => {
    setError('');
    try {
      const account = await getSellerBankAccountApi(sellerId);
      setBankAccount(account);
      if (!isCompleteBankAccount(account)) {
        setNotice({ type: 'warning', message: 'Debes completar tus datos bancarios antes de solicitar un retiro.' });
        setShowBankModal(true);
        return;
      }
      setShowConfirmation(true);
    } catch (accountError) {
      setError(accountError.message || 'No se pudieron verificar tus datos bancarios.');
    }
  };

  const submitWithdrawal = async () => {
    setSubmitting(true);
    setError('');
    try {
      const withdrawal = await createSellerWithdrawalApi(sellerId);
      setShowConfirmation(false);
      setNotice({
        type: 'success',
        message: `Solicitud registrada por ${formatCLP(withdrawal.montoTotal)}. El depósito se efectuará el ${formatDate(withdrawal.fechaEfectiva)}.`,
      });
      // Limpiar pedidos disponibles localmente de inmediato para evitar cualquier desfase visual
      setPending((prev) => ({ ...prev, pedidos: [], totalARetirar: 0 }));
      // Un retiro nuevo despues de un rechazo apaga la alerta de retiro fallido del header.
      queryClient.invalidateQueries({ queryKey: qk.sellerWithdrawalAlert(sellerId) });
      await loadWithdrawals();
    } catch (submitError) {
      if (yaSeAvisoDelPlan(submitError)) {
        setShowConfirmation(false);
        await loadWithdrawals();
      } else setError(submitError.message || 'No se pudo solicitar el retiro.');
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = async (withdrawalId) => {
    setDetailLoading(true);
    setError('');
    try {
      setDetail(await getSellerWithdrawalDetailApi(sellerId, withdrawalId));
    } catch (detailError) {
      setError(detailError.message || 'No se pudo cargar el detalle del retiro.');
    } finally {
      setDetailLoading(false);
    }
  };

  return {
    pending, heldByRelease, history, withdrawalInProgress, loading, loadError, reload: loadWithdrawals,
    error, setError, notice, setNotice,
    cuenta: cuentaQuery.data, cuentaLeida: cuentaQuery.isSuccess, bankAccount, showBankModal, setShowBankModal, openBank, bankSaved,
    showConfirmation, setShowConfirmation, startWithdrawal, submitWithdrawal, submitting,
    showHistory, setShowHistory, closeHistory, detail, setDetail, detailLoading, openDetail,
  };
}
