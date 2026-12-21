import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, CheckCircle2, FileText, Loader2, Lock, PackageSearch, ShieldCheck, Sparkles, Store, Truck, User,
} from 'lucide-react';
import '../styles/auction-purchase.css';
import '../styles/compra-vivo.css';
import { useIsMobile } from '../hooks/useIsMobile';
import PortadaVista from '../components/vivo/PortadaVista';
import { dichoPago } from '../data/repuestinMarket';
import { useQueryClient } from '@tanstack/react-query';
import { useMarketplace } from '../context/MarketplaceContext';
import { qk } from '../services/queryKeys';
import { useAuth } from '../context/AuthContext';
import {
  checkoutCartApi, checkoutConversationQuoteApi, confirmOrderPaymentApi, createAddressApi, getAddressesApi, getProfileApi,
  getBuyerConversationsApi, getConversationQuoteApi, getPublicProductApi, getQuoteRequestApi, resolveMediaUrl,
  searchVehicleByPatenteApi,
} from '../services/api';
import { formatVehicleLabel, isValidPlate, lookupVehicleByPlate, normalizePlate } from '../utils/vehicleLookup';
import { adaptProduct, formatRut, isValidRut } from '../services/adapters';
import { deliveryTermsLabel, isQuoteExpired, quantityFromLabel, quoteShippingCost } from '../utils/quoteFlow';
import { normalizeOrderStatus } from '../data/orderStatusFlow';
import EncargoTimeNotice from '../components/EncargoTimeNotice';
import { checkoutFallbackShippingMethod, resolveShippingService } from '../data/shippingMethods';
import { buyerProfilePath, profilePath, ROUTES } from '../routes/paths';
import { useSellerBlocked } from '../hooks/useSellerBlocked';
import { useBuyerBlocked } from '../hooks/useBuyerBlocked';
import BuyerAddressBook from '../components/BuyerAddressBook';
import CheckoutSummaryPanel from '../components/CheckoutSummaryPanel';
import CheckoutItemDelivery from '../components/CheckoutItemDelivery';
import CheckoutStoreShipment from '../components/CheckoutStoreShipment';
import EntregaTaller from '../components/EntregaTaller';
import { listarDiagnosticos, obtenerEntregaTaller } from '../services/garageApi';
import CheckoutVehicleDialog from '../components/CheckoutVehicleDialog';
import { manualVehicleMissing } from '../utils/cartVehicleForm';
import { useCompatibilityCheck } from '../hooks/useCompatibilityCheck';
import { useFlag } from '../remoteConfig/hooks';
import { COMPAT, compatCacheKey, mismatchCountText } from '../utils/compatibilityCheck';
import {
  cartStoreKey, defaultAddressForMethod, deliveryKind, diagnosticoDeLosItems, envioHacia, isDispatch,
  offeredMethodsForItem, pendingDeliveryReason, shippingFees, withStoreShipment,
} from '../utils/cartDelivery';
import { ConditionBadge } from '../components/ProductCondition';
import { isPreOwned } from '../data/productConditions';

const LAST_SUCCESSFUL_ORDER_KEY = 'repuestop_last_successful_order';


/**
 * ¿Se ofrece el método de pago "Simulación" en este ambiente?
 *
 * Es un método de PRUEBAS: no cobra nada, solo pide al backend que confirme el pedido.
 * En los ambientes de desarrollo el backend levanta con la pasarela en modo mock y esa
 * confirmación aprueba el pago, que es justo lo que se quiere para probar el flujo
 * completo sin tarjeta. En producción el modo mock está apagado a propósito
 * (`FlowPasarelaPago`, que aborta el arranque si faltan las llaves de Flow), así que
 * elegirlo deja el pedido sin pagar. Por eso la opción solo existe fuera de `main`.
 *
 * `__DEPLOY_BRANCH__` lo inyecta vite.config.js con la rama del deploy y es el respaldo.
 * Desde el Mantenedor comun (2026-10-20) manda el flag `market.checkout.pago-simulado`: el
 * dueno puede apagarlo en dev o, a conciencia, encenderlo en otro ambiente. Ojo: encenderlo
 * en produccion deja pedidos sin pagar (ver arriba); sin bootstrap, `main` nunca lo ofrece.
 */
const SIMULATED_PAYMENT_FALLBACK = __DEPLOY_BRANCH__ !== 'main';

function formatCLP(value) {
  return `$${Number(value || 0).toLocaleString('es-CL')}`;
}

/**
 * El vehículo como lo espera el backend (VehiculoCompradorDTO). Lo usan el carrito (por producto)
 * y el checkout de una cotización: antes la cotización no mandaba versión ni origen y la tienda
 * veía menos datos que en una compra del carro. 19-oct: también motor y chasis (a mano).
 */
function toCheckoutVehiculo(vehicle) {
  if (!vehicle) return null;
  return {
    patente: vehicle.patente || null,
    vehiculoCatalogoId: vehicle.catalogoId || null,
    marca: vehicle.marca || null,
    modelo: vehicle.modelo || null,
    anio: Number(vehicle.anio) || null,
    version: vehicle.version || null,
    motor: vehicle.motor || null,
    chasis: vehicle.chasis || null,
    // Patente o búsqueda manual (8-oct): a la tienda le llega lo ingresado a mano.
    origen: vehicle.origen || (vehicle.patente ? 'PATENTE' : 'MANUAL'),
  };
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const esCelular = useIsMobile();
  const { isBlocked: isSellerBlockedAccount } = useSellerBlocked();
  const { isBlocked: isBuyerBlockedAccount } = useBuyerBlocked();
  const isBlockedAccount = isSellerBlockedAccount || isBuyerBlockedAccount;
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const isSeller = user?.role === 'SELLER';
  const buyerQuotesPath = buyerProfilePath(user, 'quotes');
  const queryClient = useQueryClient();
  const { activeVehicle, cartItems, cartCount, cartTotals, clearCart, removeFromCart } = useMarketplace();
  const userId = user?.userId ?? user?.id;

  const location = useLocation();

  // Modo cotización: `/checkout?cotizacion=ID`. El pago de una cotización cerrada vivía
  // dentro del chat con su propia copia de dirección, documento y totales; ahora usa
  // este mismo checkout y esa copia se eliminó.
  const conversacionId = searchParams.get('cotizacion');
  const isQuoteMode = Boolean(conversacionId);
  // El chat pasa los datos de display por `state` para pintar la vista al instante; si
  // se entra por URL directa se recuperan del listado de conversaciones.
  const [quoteContext, setQuoteContext] = useState(location.state?.quoteContext || null);
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(isQuoteMode);
  const [quoteError, setQuoteError] = useState('');

  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [addressBookOpen, setAddressBookOpen] = useState(false);

  const [documentType, setDocumentType] = useState(user?.facturaRut ? 'FACTURA' : 'BOLETA');
  const [invoice, setInvoice] = useState({
    rut: user?.facturaRut || '',
    razonSocial: user?.facturaRazonSocial || '',
    giro: user?.facturaGiro || '',
  });
  // El perfil se revalida al montar y puede llegar después (8-oct: con la tienda comprando trae el
  // RUT y giro de su tienda): completa solo lo que la persona no escribió.
  useEffect(() => {
    if (!user?.facturaRut) return;
    setInvoice((current) => ({
      rut: current.rut || formatRut(user.facturaRut),
      razonSocial: current.razonSocial || user.facturaRazonSocial || '',
      giro: current.giro || user.facturaGiro || '',
    }));
  }, [user?.facturaRut, user?.facturaRazonSocial, user?.facturaGiro]);

  const [error, setError] = useState('');
  // `placing` sobrevive al vaciado del carrito: sin él, el clearCart posterior al pedido
  // dispararía la guarda de "carrito vacío" y devolvería al usuario a /carrito en vez de
  // dejarlo llegar a la confirmación.
  const [placing, setPlacing] = useState(false);
  // Flow es el método por defecto en TODOS los ambientes: es el único que cobra de
  // verdad. En desarrollo tampoco hace falta elegir "Simulación" para probar, porque el
  // backend en modo mock devuelve un `urlPago` con token `mock_flow_token_` y más abajo
  // `isMockToken` ya dispara la confirmación simulada igual.
  const [paymentMethod, setPaymentMethod] = useState('FLOW');
  const SIMULATED_PAYMENT_ENABLED = useFlag('market.checkout.pago-simulado', SIMULATED_PAYMENT_FALLBACK);
  // Si el flag se apaga con la simulacion ya elegida (llega un bootstrap nuevo), se vuelve a Flow.
  useEffect(() => {
    if (!SIMULATED_PAYMENT_ENABLED && paymentMethod === 'SIMULACION') setPaymentMethod('FLOW');
  }, [SIMULATED_PAYMENT_ENABLED, paymentMethod]);
  const [paymentProcessingStatus, setPaymentProcessingStatus] = useState('');
  const submittingRef = useRef(false);

  // Espejo de `quoteContext` para leerlo dentro del efecto sin ponerlo en sus
  // dependencias: el propio efecto lo escribe, y tenerlo ahí lo hacía dispararse de
  // nuevo y pedir la cotización dos veces.
  const quoteContextRef = useRef(quoteContext);
  useEffect(() => { quoteContextRef.current = quoteContext; }, [quoteContext]);

  useEffect(() => {
    if (!isQuoteMode || !userId) return undefined;
    const contextoActual = quoteContextRef.current;

    let active = true;
    setQuoteLoading(true);
    setQuoteError('');

    Promise.all([
      getConversationQuoteApi(conversacionId),
      contextoActual ? Promise.resolve(null) : getBuyerConversationsApi(userId),
      // 19-oct: el vehiculo con que se pidio la cotizacion (la tienda cotizo contra ese).
      getQuoteRequestApi(conversacionId).catch(() => null),
    ])
      .then(([savedQuote, conversations, solicitud]) => {
        if (!active) return;
        setQuoteSolicitud(solicitud || null);
        if (!savedQuote) {
          setQuoteError('Esta conversación todavía no tiene una cotización para pagar.');
          return;
        }
        if (isQuoteExpired(savedQuote)) {
          setQuoteError('La cotización venció. Pídele al vendedor que la actualice.');
          return;
        }
        // Pediste una modificación y la tienda aún no responde: la cotización no se puede pagar.
        if (savedQuote.enPausa) {
          setQuoteError('Esta cotización está en pausa porque pediste una modificación. Espera la respuesta de la tienda o cancela tu solicitud desde el chat para pagarla.');
          return;
        }
        setQuote(savedQuote);
        if (!contextoActual && Array.isArray(conversations)) {
          const found = conversations.find((item) => String(item.id) === String(conversacionId));
          if (found) {
            setQuoteContext({
              conversacionId: found.id,
              productoId: found.productoId,
              productoNombre: found.productoNombre,
              productoCondicion: found.productoCondicion,
              productoImagenUrl: resolveMediaUrl(found.productoImagenUrl),
              proveedorId: found.proveedorId,
              tiendaNombre: found.otroParticipanteNombre || found.participante || found.proveedorNombre,
            });
          }
        }
      })
      .catch((loadError) => {
        if (active) setQuoteError(loadError.message || 'No pudimos cargar la cotización.');
      })
      .finally(() => { if (active) setQuoteLoading(false); });

    return () => { active = false; };
  }, [isQuoteMode, conversacionId, userId]);

  /**
   * En modo cotización el checkout trabaja con una sola línea armada desde la propuesta
   * del vendedor: precio acordado, cantidad acordada y las condiciones de entrega que él
   * definió (que reemplazan al selector de envío del carrito).
   */
  const quoteLine = useMemo(() => {
    if (!quote) return null;
    const cantidad = quantityFromLabel(quote.cantidad) || 1;
    const total = Number(quote.precioFinal ?? quote.precio ?? 0);
    const unitario = Number(quote.precioUnitario ?? (cantidad ? total / cantidad : total));
    return {
      id: quoteContext?.productoId || conversacionId,
      titulo: quoteContext?.productoNombre || 'Producto cotizado',
      condicion: quoteContext?.productoCondicion || '',
      imagen: quoteContext?.productoImagenUrl || '',
      vendedor: quoteContext?.tiendaNombre || 'Tienda RepuesTop',
      proveedorId: quoteContext?.proveedorId,
      precio: unitario,
      quantity: cantidad,
      total,
      shippingMethod: quote.condicionesEntrega || '',
      // El mismo despacho que cobrara el backend (`costoDespacho` de la cotizacion).
      shippingFee: quoteShippingCost(quote),
    };
  }, [quote, quoteContext, conversacionId]);

  // Si el producto cotizado es universal. La cotizacion no lo trae, asi que se pregunta a
  // su ficha; mientras no se sepa (o si falla) se asume que no lo es y se pide el vehiculo.
  const [quoteProductUniversal, setQuoteProductUniversal] = useState(false);
  const quoteProductId = quoteContext?.productoId;
  useEffect(() => {
    if (!isQuoteMode || !quoteProductId) return undefined;
    const controller = new AbortController();
    getPublicProductApi(quoteProductId, { signal: controller.signal })
      .then((dto) => setQuoteProductUniversal(Boolean(adaptProduct(dto).esUniversal)))
      .catch(() => setQuoteProductUniversal(false));
    return () => controller.abort();
  }, [isQuoteMode, quoteProductId]);

  const lineItems = useMemo(
    () => (isQuoteMode ? (quoteLine ? [quoteLine] : []) : cartItems),
    [isQuoteMode, quoteLine, cartItems]
  );
  const itemCount = isQuoteMode ? (quoteLine?.quantity || 0) : cartCount;
  // El backend fija el costo local desde los métodos de la tienda y lo devuelve dentro
  // de `condicionesEntrega`; aquí se desglosa para que el resumen coincida con el pedido.
  // O84: `rawTotals` cuenta el envío de TODAS las tiendas; el resumen usa `totals` (más abajo),
  // que descuenta el de las entregas que quedaron por revisar.
  const rawTotals = isQuoteMode
    ? { subtotal: quoteLine?.total || 0, costoEnvio: quoteLine?.shippingFee || 0, total: (quoteLine?.total || 0) + (quoteLine?.shippingFee || 0) }
    : cartTotals;

  // Retiro en tienda no necesita dirección de despacho. Un ítem sin método todavía
  // elegido no cuenta para ningún lado: recién se sabe si hace falta dirección cuando
  // el comprador termina de elegir cómo recibe cada tienda.
  const needsAddress = useMemo(() => lineItems.some((item) => (
    item.shippingMethod && resolveShippingService(item.shippingMethod).name !== 'Retiro en tienda'
  )), [lineItems]);

  const groups = useMemo(() => {
    const byStore = new Map();
    lineItems.forEach((item) => {
      const key = String(item.proveedorId || item.vendedor || item.id);
      if (!byStore.has(key)) {
        byStore.set(key, { key, vendedor: item.vendedor, shippingMethod: item.shippingMethod || '', items: [] });
      }
      byStore.get(key).items.push(item);
    });
    return [...byStore.values()];
  }, [lineItems]);

  // La cotización trae su entrega acordada; el carrito la elige por producto (más abajo).
  const allShippingChosen = isQuoteMode || groups.every((group) => Boolean(group.shippingMethod));
  const totals = rawTotals;

  const shippingLabel = useMemo(() => {
    const services = lineItems
      .map((item) => item.shippingMethod)
      .filter(Boolean)
      .map((method) => resolveShippingService(method).name);
    if (services.length === 0) return 'Por definir';
    if (services.every((name) => name === 'Retiro en tienda')) return 'Retiro en tienda';
    if (services.some((name) => name === 'Envío fuera de la comuna')) return 'Por pagar';
    // El despacho dentro de la comuna tiene costo: decir "Sin costo" junto a un total que lo
    // incluye contradecia el propio resumen.
    if (Number(totals.costoEnvio) > 0) return formatCLP(totals.costoEnvio);
    return 'Sin costo';
  }, [lineItems, totals.costoEnvio]);

  // `silent` es para cuando la libreta embebida avisa un cambio: sin el estado de carga
  // la libreta no se desmonta a mitad de camino (se oculta mientras carga) y la
  // dirección recién creada aparece seleccionada en la lista.
  const loadAddresses = useCallback(({ silent = false } = {}) => {
    if (!userId) return;
    if (!silent) setAddressesLoading(true);
    getAddressesApi(userId)
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setAddresses(list);
        const principal = list.find((address) => address.esPrincipal);
        // La selección actual se conserva solo si sigue existiendo: pudo borrarse desde la libreta.
        setSelectedAddressId((current) => (
          list.some((address) => String(address.id) === String(current))
            ? current
            : String(principal?.id || list[0]?.id || '')
        ));
      })
      .catch(() => setAddresses([]))
      .finally(() => setAddressesLoading(false));
  }, [userId]);

  // 8-oct: la tienda que compra sin direcciones guardadas usa la de su tienda con un clic (igual
  // que la app). Se toma de /users/perfil, se guarda en su libreta y queda elegida, así se ofrecen
  // los envíos que corresponden a esa comuna.
  const [usingStoreAddress, setUsingStoreAddress] = useState(false);
  const [storeAddressError, setStoreAddressError] = useState('');
  const applyStoreAddress = async () => {
    if (!userId || usingStoreAddress) return;
    setUsingStoreAddress(true);
    setStoreAddressError('');
    try {
      const profile = await getProfileApi();
      const calle = String(profile?.address || '').trim();
      if (!calle || profile?.comunaId == null) {
        throw new Error('Tu tienda no tiene una dirección con comuna registrada. Agrega una dirección a mano.');
      }
      const created = await createAddressApi(userId, {
        calleYNumero: calle, comunaId: Number(profile.comunaId), codigoPostal: null, tipoDireccion: 'PERSONAL',
      });
      if (created?.id != null) setSelectedAddressId(String(created.id));
      loadAddresses({ silent: true });
    } catch (err) {
      setStoreAddressError(err?.message || 'No pudimos usar la dirección de tu tienda.');
    } finally {
      setUsingStoreAddress(false);
    }
  };

  // Se cargan desde el inicio, no recien cuando hace falta direccion: la comuna de la direccion
  // elegida decide que metodos de despacho se ofrecen (dentro/fuera de la comuna).
  useEffect(() => {
    if (userId) loadAddresses();
  }, [userId, loadAddresses]);

  // Checkout por producto (2026-10-02, igual que la app): los vehículos de la compra (el propio,
  // el de un familiar) y la entrega de cada producto: método, dirección y vehículo.
  const [cartVehicles, setCartVehicles] = useState(() => (
    activeVehicle?.marca || activeVehicle?.patente
      ? [{
        key: 'v-activo',
        patente: normalizePlate(activeVehicle.patente || ''),
        marca: activeVehicle.marca || '',
        modelo: activeVehicle.modelo || '',
        anio: activeVehicle.anio ? String(activeVehicle.anio) : '',
        catalogoId: activeVehicle.catalogoId || null,
      }]
      : []
  ));
  const [identifiedPlates, setIdentifiedPlates] = useState(() => new Set(
    activeVehicle?.patente && activeVehicle?.marca ? [normalizePlate(activeVehicle.patente)] : [],
  ));
  const [deliveries, setDeliveries] = useState({});
  const [vehicleDialog, setVehicleDialog] = useState(null);
  const deliveryPlateCache = useRef(new Map());

  // Cada producto parte con el método que eligió al agregarlo (el carro solo lo confirma: no lo
  // cambia ni lo borra), una dirección donde ese método sirve (la principal si calza) y el primer
  // vehículo de la compra. Los productos de una misma tienda comparten el envío del primero
  // (8-oct: un envío por tienda); el vehículo sí es de cada uno.
  useEffect(() => {
    if (isQuoteMode) return;
    setDeliveries((current) => {
      const next = {};
      const shipmentByStore = new Map();
      let changed = Object.keys(current).length !== cartItems.length;
      cartItems.forEach((item) => {
        const previous = current[item.id];
        const storeShipment = shipmentByStore.get(cartStoreKey(item));
        // El envío es uno por tienda: el método con que se agregó (si la tienda lo publica) y una
        // dirección que ese método alcance (dentro o fuera de la comuna de la tienda).
        const published = offeredMethodsForItem(item, addresses);
        const wanted = previous?.method ?? (item.shippingMethod || null);
        const method = storeShipment
          ? storeShipment.method
          : wanted && published.includes(wanted) ? wanted : (published.length === 1 ? published[0] : wanted);
        const principalId = addresses.find((address) => address.esPrincipal)?.id ?? null;
        const addressId = storeShipment
          ? storeShipment.addressId
          : defaultAddressForMethod(item, method, addresses, previous?.addressId ?? principalId);
        if (!storeShipment) shipmentByStore.set(cartStoreKey(item), { method, addressId });
        const vehicleKey = item.esUniversal
          ? null
          : previous?.vehicleKey && cartVehicles.some((vehicle) => vehicle.key === previous.vehicleKey)
            ? previous.vehicleKey
            : cartVehicles[0]?.key ?? null;
        next[item.id] = { method, addressId, vehicleKey };
        if (!previous || previous.method !== method || previous.addressId !== addressId || previous.vehicleKey !== vehicleKey) changed = true;
      });
      return changed ? next : current;
    });
  }, [isQuoteMode, cartItems, addresses, cartVehicles]);

  // Método y dirección son del envío de la tienda y valen para todos sus productos; al cambiar
  // el método, la dirección pasa a una que ese método alcance (dentro o fuera de la comuna de la
  // tienda). El vehículo es de cada producto.
  const updateDelivery = (item, patch) => {
    setDeliveries((current) => {
      const merged = { method: null, addressId: null, vehicleKey: null, ...current[item.id], ...patch };
      if (!('method' in patch) && !('addressId' in patch)) return { ...current, [item.id]: merged };
      merged.addressId = defaultAddressForMethod(item, merged.method, addresses, merged.addressId);
      return withStoreShipment(cartItems, { ...current, [item.id]: merged }, item, merged);
    });
  };

  // Repuestos que pidió un taller en su diagnóstico: pueden llegar directo a él (como en la app). Las cuentas de taller
  // no tienen diagnósticos como clientes.
  const [diagnosticosCarro, setDiagnosticosCarro] = useState([]);
  const [direccionesTaller, setDireccionesTaller] = useState({});
  // La del taller se reconoce también por su texto («Calle 123 (Taller X)»): tras recargar seguía marcada «A mi domicilio».
  const esDireccionTaller = (id) => {
    if (!id) return false;
    if (direccionesTaller[String(id)]) return true;
    const guardada = addresses.find((a) => String(a.id) === String(id));
    return Boolean(guardada && /\(Taller [^)]+\)$/.test(guardada.calleYNumero || ''));
  };
  const [enviandoAlTaller, setEnviandoAlTaller] = useState(null);
  const [errorTaller, setErrorTaller] = useState({});
  useEffect(() => {
    if (!userId || isQuoteMode || user?.role === 'WORKSHOP') return undefined;
    let activo = true;
    listarDiagnosticos()
      .then((lista) => { if (activo && Array.isArray(lista)) setDiagnosticosCarro(lista.filter((d) => d.esCliente)); })
      .catch(() => {});
    return () => { activo = false; };
  }, [userId, isQuoteMode, user?.role]);
  /** Pone el envío de la tienda hacia una dirección, con un despacho que llegue a su comuna. */
  const enviarA = (item, address) => {
    const method = envioHacia(item, address);
    if (!method) {
      setErrorTaller((actual) => ({ ...actual, [item.id]: `${item.storeName || 'Esta tienda'} no publica un envío que llegue a ${address.comunaNombre || 'esa comuna'}.` }));
      return;
    }
    setErrorTaller((actual) => ({ ...actual, [item.id]: '' }));
    const patch = { method, addressId: String(address.id) };
    setDeliveries((current) => withStoreShipment(cartItems, { ...current, [item.id]: { vehicleKey: null, ...current[item.id], ...patch } }, item, patch));
  };
  const enviarAlTaller = async (item, diagnostico) => {
    if (!userId || enviandoAlTaller) return;
    setEnviandoAlTaller(item.id);
    setErrorTaller((actual) => ({ ...actual, [item.id]: '' }));
    try {
      const entrega = await obtenerEntregaTaller(diagnostico.id);
      const calle = `${entrega.calleYNumero} (Taller ${entrega.tallerNombre})`.slice(0, 250);
      const existente = addresses.find((a) => String(a.comunaId) === String(entrega.comunaId) && a.calleYNumero === calle);
      const creada = existente || await createAddressApi(userId, { calleYNumero: calle, comunaId: Number(entrega.comunaId), codigoPostal: null, tipoDireccion: 'DESPACHO', esPrincipal: false });
      const lista = existente ? addresses : await getAddressesApi(userId);
      if (!existente && Array.isArray(lista)) setAddresses(lista);
      const address = (Array.isArray(lista) ? lista : []).find((a) => String(a.id) === String(creada?.id))
        || { ...creada, comunaId: entrega.comunaId, comunaNombre: entrega.comunaNombre };
      setDireccionesTaller((actual) => ({ ...actual, [String(address.id)]: entrega.tallerNombre }));
      // Con la libreta recién recargada, el envío se pone después de que se rearmen las entregas: si no, ese rearme
      // vuelve al método con que se agregó el producto.
      if (!existente) await new Promise((listo) => { setTimeout(listo, 0); });
      enviarA(item, address);
    } catch (err) {
      setErrorTaller((actual) => ({ ...actual, [item.id]: err?.message || 'No pudimos usar la dirección del taller. Inténtalo nuevamente.' }));
    } finally {
      setEnviandoAlTaller(null);
    }
  };

  const saveCartVehicle = (vehicle, plateIdentified) => {
    setCartVehicles((current) => (current.some((entry) => entry.key === vehicle.key)
      ? current.map((entry) => (entry.key === vehicle.key ? vehicle : entry))
      : [...current, vehicle]));
    setIdentifiedPlates((current) => {
      const next = new Set(current);
      if (plateIdentified && vehicle.patente) next.add(vehicle.patente);
      else next.delete(vehicle.patente);
      return next;
    });
    const itemId = vehicleDialog?.itemId;
    if (itemId != null) {
      setDeliveries((current) => ({ ...current, [itemId]: { method: null, addressId: null, ...current[itemId], vehicleKey: vehicle.key } }));
    }
    setVehicleDialog(null);
  };

  const cartShipping = useMemo(() => shippingFees(cartItems, deliveries), [cartItems, deliveries]);
  const entregaPendiente = isQuoteMode ? '' : pendingDeliveryReason(cartItems, deliveries, cartVehicles, identifiedPlates, addresses);

  // Compatibilidad de cada producto con SU vehículo (el backend la evalúa). No bloquea la
  // compra: si alguno "no figura como compatible", el comprador lo confirma con una casilla y el
  // pedido viaja con `aceptaAvisoCompatibilidad`. Si la consulta falla, no se muestra nada.
  const compatEntries = useMemo(() => (isQuoteMode ? [] : cartItems.map((item) => ({
    productoId: item.id,
    esUniversal: Boolean(item.esUniversal),
    vehicle: item.esUniversal ? null : (cartVehicles.find((vehicle) => vehicle.key === deliveries[item.id]?.vehicleKey) || null),
  }))), [isQuoteMode, cartItems, cartVehicles, deliveries]);
  const { statusOf: compatStatusOf, retryFailed: retryCompatibility } = useCompatibilityCheck(compatEntries, { enabled: !isQuoteMode });
  const compatStatusFor = (entry) => compatStatusOf(entry.productoId, entry.vehicle, entry.esUniversal);
  const compatMismatches = compatEntries.filter((entry) => compatStatusFor(entry) === COMPAT.NO_COINCIDE);
  const compatLoading = compatEntries.some((entry) => compatStatusFor(entry) === 'loading');
  // La casilla confirma ESTE conjunto de avisos: si aparece uno nuevo (otro vehículo, otro
  // producto), hay que volver a marcarla; si ya no queda ninguno, desaparece y no se manda nada.
  const mismatchSignature = compatMismatches.map((entry) => compatCacheKey(entry.productoId, entry.vehicle)).join(',');
  const [compatAckSignature, setCompatAckSignature] = useState('');
  const compatAcknowledged = Boolean(mismatchSignature) && compatAckSignature === mismatchSignature;
  const compatBlockReason = isQuoteMode ? '' : compatLoading
    ? 'Estamos revisando la compatibilidad de tus repuestos…'
    : compatMismatches.length > 0 && !compatAcknowledged
      ? `${mismatchCountText(compatMismatches.length)} con el vehículo elegido. Revísalo o marca «Entiendo y quiero comprarlo igual» para continuar.`
      : '';
  // En el carrito el envío se cobra por destino de cada tienda (la regla del backend).
  const checkoutTotals = isQuoteMode
    ? totals
    : { subtotal: rawTotals.subtotal, costoEnvio: cartShipping.total, total: rawTotals.subtotal + cartShipping.total };
  const checkoutShippingLabel = (() => {
    if (isQuoteMode) return shippingLabel;
    const methods = cartItems.map((item) => deliveries[item.id]?.method).filter(Boolean);
    if (methods.length < cartItems.length) return 'Por definir';
    if (methods.every((method) => deliveryKind(method) === 'pickup')) return 'Retiro en tienda';
    if (cartShipping.total > 0) {
      return cartShipping.shipments > 1 ? `${formatCLP(cartShipping.total)} (${cartShipping.shipments} despachos)` : formatCLP(cartShipping.total);
    }
    if (methods.some((method) => deliveryKind(method) === 'courier')) return 'Por pagar';
    return 'Sin costo';
  })();
  // Las direcciones se agregan y editan en "Mis datos y perfil", no en el carrito (igual que la
  // app, que lleva a Mis direcciones). Al volver, el carrito las vuelve a cargar.
  const openAddressBook = () => navigate('/perfil/mis_direcciones');

  // Vehiculo del comprador. Si llego al checkout desde una busqueda por patente, el
  // vehiculo ya esta en el contexto y solo se confirma; si no, lo declara a mano. Es lo
  // que el vendedor usa para confirmar la compatibilidad antes de preparar el pedido
  // (docs/planes/plan_validacion_compatibilidad_pedido.md), asi que es obligatorio en
  // cuanto hay un repuesto que no es universal. El backend aplica la misma regla.
  // 19-oct: sin patente identificada, el vehículo se ingresa a mano con el mismo modal del carrito
  // (CheckoutVehicleDialog): marca, modelo, año, versión y motor, y el chasis opcional.
  const [useActiveVehicle, setUseActiveVehicle] = useState(true);
  const [vehicleForm, setVehicleForm] = useState({ patente: '' });
  const [quoteManualVehicle, setQuoteManualVehicle] = useState(null);
  // 19-oct: si la solicitud ya trae patente o chasis, el pago usa ese vehiculo y no lo vuelve a
  // pedir: el backend lo toma de la solicitud cuando el checkout no manda otro, y es contra ese
  // vehiculo que la tienda cotizo y valido el chasis.
  const [quoteSolicitud, setQuoteSolicitud] = useState(null);
  const vehiculoDeLaSolicitud = isQuoteMode && Boolean(quoteSolicitud?.patente || quoteSolicitud?.chasis);
  const hasActiveVehicle = Boolean(activeVehicle?.marca || activeVehicle?.patente);
  const vehicleRequired = isQuoteMode
    ? Boolean(quoteLine) && !quoteProductUniversal && !vehiculoDeLaSolicitud
    : cartItems.some((item) => !item.esUniversal);
  // El formulario va siempre abierto, aunque sea opcional: plegado tras un "+ Agregar", el
  // comprador lo pasaba de largo y el pedido le llegaba al vendedor sin vehiculo contra el
  // cual revisar la compatibilidad (su checklist de confirmacion).
  const showVehicleForm = !hasActiveVehicle || !useActiveVehicle;

  // H26 (pruebas de lanzamiento, 25-sep, decisión del usuario): la patente escrita en el
  // checkout se identifica como en el home, para que el pedido lleve marca, modelo y año y el
  // vendedor pueda revisar la compatibilidad. Una sola consulta por patente (caché local) y solo
  // con la patente completa: con 6 caracteres al escribir, con 5 (motos) al salir del campo, para
  // no consultar por el camino "AB123" mientras se escribe "AB1234" (cada patente nueva tiene
  // costo). Si no se identifica, se piden marca, modelo y año.
  const [plateLookup, setPlateLookup] = useState({ patente: '', status: 'idle', vehicle: null });
  const plateLookupCache = useRef(new Map());
  const identifyPlate = useCallback(async (raw) => {
    const patente = normalizePlate(raw);
    if (!isValidPlate(patente)) return;
    if (plateLookupCache.current.has(patente)) {
      const cached = plateLookupCache.current.get(patente);
      setPlateLookup({ patente, status: cached ? 'found' : 'notfound', vehicle: cached });
      return;
    }
    setPlateLookup({ patente, status: 'loading', vehicle: null });
    let vehicle = null;
    let status = 'notfound';
    try {
      vehicle = await lookupVehicleByPlate(patente, { searchVehicleByPatenteApi });
      status = vehicle ? 'found' : 'notfound';
      plateLookupCache.current.set(patente, vehicle);
    } catch {
      // 429 (tope de patentes nuevas) o red: no se cachea, se piden los datos a mano.
      status = 'error';
    }
    // Si mientras tanto se escribió otra patente, esta respuesta ya no aplica.
    setPlateLookup((current) => (current.patente === patente ? { patente, status, vehicle } : current));
  }, []);
  useEffect(() => {
    const patente = normalizePlate(vehicleForm.patente);
    if (patente.length !== 6 || !isValidPlate(patente) || plateLookup.patente === patente) return undefined;
    const timer = setTimeout(() => { identifyPlate(patente); }, 500);
    return () => clearTimeout(timer);
  }, [vehicleForm.patente, plateLookup.patente, identifyPlate]);
  const lookupForCurrentPlate = plateLookup.patente && plateLookup.patente === normalizePlate(vehicleForm.patente)
    ? plateLookup
    : null;

  // Cotización: el modal guarda el vehículo a mano; si ahí se identificó una patente, pasa al campo
  // de patente (comparten la caché, así que no se vuelve a consultar).
  const saveQuoteVehicle = (vehicle, plateIdentifiedInDialog) => {
    if (vehicle.origen === 'PATENTE' && plateIdentifiedInDialog) {
      setVehicleForm({ patente: vehicle.patente });
      setQuoteManualVehicle(null);
      identifyPlate(vehicle.patente);
    } else {
      setQuoteManualVehicle(vehicle);
      if (vehicle.patente) setVehicleForm({ patente: vehicle.patente });
    }
    setVehicleDialog(null);
  };

  const plateIdentified = lookupForCurrentPlate?.status === 'found' && Boolean(lookupForCurrentPlate.vehicle);
  const checkoutVehicle = useMemo(() => {
    if (vehiculoDeLaSolicitud) return null;
    if (hasActiveVehicle && useActiveVehicle) {
      return toCheckoutVehiculo({
        patente: activeVehicle.patente,
        catalogoId: activeVehicle.catalogoId,
        marca: activeVehicle.marca,
        modelo: activeVehicle.modelo,
        anio: activeVehicle.anio,
        version: activeVehicle.version,
      });
    }
    const patente = normalizePlate(vehicleForm.patente);
    // La patente identificada manda: sus datos los completa el backend con la consulta guardada.
    if (plateIdentified) {
      const identificado = lookupForCurrentPlate.vehicle;
      return toCheckoutVehiculo({
        patente,
        catalogoId: identificado.catalogoId,
        marca: identificado.marca,
        modelo: identificado.modelo,
        anio: identificado.anio > 0 ? identificado.anio : null,
        version: identificado.version,
        origen: 'PATENTE',
      });
    }
    // Ingresado a mano: va con la patente escrita que no se pudo identificar (le sirve a la tienda).
    if (quoteManualVehicle) {
      return toCheckoutVehiculo({ ...quoteManualVehicle, patente: isValidPlate(patente) ? patente : '', origen: 'MANUAL' });
    }
    // Sin ningun dato no se manda nada: el backend lo registra como NO_INFORMADO.
    return patente ? toCheckoutVehiculo({ patente }) : null;
  }, [vehiculoDeLaSolicitud, activeVehicle, hasActiveVehicle, useActiveVehicle, vehicleForm, lookupForCurrentPlate, plateIdentified, quoteManualVehicle]);
  // Basta una patente identificada, o el vehículo a mano completo (marca, modelo, año, versión y
  // motor, 19-oct). Una patente que no se pudo identificar (o que se está consultando) no alcanza:
  // el vendedor no tendría contra qué revisar la compatibilidad (H26).
  const vehicleComplete = Boolean(checkoutVehicle) && (
    (hasActiveVehicle && useActiveVehicle
      && String(checkoutVehicle.patente || '').replace(/[^A-Za-z0-9]/g, '').length >= 5)
    || plateIdentified
    || (Boolean(quoteManualVehicle) && !manualVehicleMissing(quoteManualVehicle))
  );
  const quoteManualMissing = quoteManualVehicle ? manualVehicleMissing(quoteManualVehicle) : '';

  // Cada vez que se llega al paso de pago la pagina baja sola hasta el vehiculo y lo hace
  // parpadear: es opcional, pero el comprador lo pasaba de largo. El ref de callback se
  // dispara al montar el bloque, que solo existe en el paso de pago, asi que corre una vez
  // por llegada (tambien al volver desde "Entrega").
  const vehicleSectionNode = useRef(null);
  const plateInputRef = useRef(null);
  const [vehicleAttention, setVehicleAttention] = useState(0);
  const focusVehicleSection = useCallback(() => {
    const node = vehicleSectionNode.current;
    if (!node) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    setVehicleAttention((current) => current + 1);
    // Con mouse se deja el cursor en la patente; en celular no, para no abrir el teclado
    // encima del resumen.
    const input = plateInputRef.current;
    if (input && !input.value && window.matchMedia?.('(pointer: fine)').matches) {
      input.focus({ preventScroll: true });
    }
  }, []);
  // Todo el checkout es una sola página: el bloque del vehículo ya no se abre con scroll automático,
  // solo se enfoca cuando se intenta pagar sin vehículo.
  const vehicleSectionRef = useCallback((node) => { vehicleSectionNode.current = node; }, []);
  // Pagar sin vehiculo (cuando es opcional) pide un segundo clic: el primero lleva al bloque.
  const [vehicleSkipWarned, setVehicleSkipWarned] = useState(false);
  const vehicleSkipPending = isQuoteMode && !vehicleRequired && !checkoutVehicle && !vehiculoDeLaSolicitud;

  const rutValid = isValidRut(invoice.rut);
  // Un vendedor sin ninguna direccion propia guardada no queda trabado aca: el backend
  // ya sabe usar la direccion de su tienda como respaldo al armar el pedido
  // (PedidoCheckoutCarritoSupport/CotizacionSupport), asi que no hace falta forzarlo a
  // agregar una direccion solo para destrabar el boton.
  const sellerWithoutSavedAddress = isSeller && !addressesLoading && addresses.length === 0;
  const deliveryComplete = isQuoteMode
    ? allShippingChosen && (!needsAddress || Boolean(selectedAddressId) || sellerWithoutSavedAddress)
    : !entregaPendiente && !compatBlockReason && (addressesLoading || addresses.length > 0);
  // En el carrito el vehículo ya va en cada producto; en la cotización va en su propio bloque.
  const paymentComplete = Boolean(paymentMethod) && (documentType !== 'FACTURA' || rutValid)
    && (!isQuoteMode || !vehicleRequired || vehicleComplete)
    && !compatBlockReason;
  const canPay = deliveryComplete && paymentComplete;

  // Lo que falta para pagar, dicho antes de que la persona haga clic: el botón se
  // deshabilita, pero un botón apagado sin explicación es igual de frustrante.
  const missingDelivery = !isQuoteMode
    ? ((!addressesLoading && addresses.length === 0 ? 'Para ver los métodos de envío, primero registra una dirección.' : '') || entregaPendiente || compatBlockReason)
    : !allShippingChosen
      ? 'Elige cómo recibir los productos de cada tienda para continuar.'
      : 'Selecciona una dirección de entrega para continuar.';
  const missingPayment = documentType === 'FACTURA' && !rutValid
    ? 'Ingresa un RUT válido para emitir la factura.'
    : isQuoteMode && vehicleRequired && !vehicleComplete
      ? (lookupForCurrentPlate?.status === 'loading'
        ? 'Estamos identificando tu patente…'
        : quoteManualMissing
          ? `Completa los datos de tu vehículo: ${quoteManualMissing.charAt(0).toLowerCase()}${quoteManualMissing.slice(1)}`
          : (lookupForCurrentPlate?.status === 'notfound' || lookupForCurrentPlate?.status === 'error')
            ? 'No pudimos identificar la patente: ingresa los datos de tu vehículo a mano.'
            : 'Indica la patente o ingresa a mano la marca, modelo, año, versión y motor de tu vehículo para continuar.')
      : compatBlockReason;
  const missingToPay = !deliveryComplete ? missingDelivery : missingPayment;

  const pay = async () => {
    if (submittingRef.current) return;
    const ownStoreItem = isQuoteMode ? null : cartItems.find((item) => item.ownStore);
    if (ownStoreItem) {
      setError(`"${ownStoreItem.titulo}" es de tu propia tienda y no puedes comprarlo. Quítalo del carrito para continuar.`);
      return;
    }
    submittingRef.current = true;
    setPlacing(true);
    setError('');
    setPaymentProcessingStatus('Generando el pedido…');
    try {
      const order = isQuoteMode
        ? await checkoutConversationQuoteApi(userId, {
          productoId: quoteContext?.productoId,
          precioUnitario: quoteLine.precio,
          cantidad: quoteLine.quantity,
          metodoEnvio: quoteLine.shippingMethod,
          conversacionId,
          tipoDocumentoTributario: documentType,
          facturaRut: documentType === 'FACTURA' ? invoice.rut.trim() : null,
          facturaRazonSocial: documentType === 'FACTURA' ? invoice.razonSocial.trim() : null,
          facturaGiro: documentType === 'FACTURA' ? invoice.giro.trim() : null,
          direccionId: needsAddress && selectedAddressId ? Number(selectedAddressId) : null,
          vehiculo: checkoutVehicle,
        })
        : await (() => {
          // Entrega de cada producto: su método, su dirección (si se despacha) y su vehículo.
          const toVehiculo = toCheckoutVehiculo;
          // El comprador marcó "Entiendo y quiero comprarlo igual": los productos que no figuran
          // como compatibles con su vehículo van con `aceptaAvisoCompatibilidad` (si no, el
          // backend rechaza el pedido). Solo esos: al resto no se le manda el flag.
          const acceptedIds = new Set(compatAcknowledged ? compatMismatches.map((entry) => String(entry.productoId)) : []);
          const rows = cartItems.map((item) => {
            const delivery = deliveries[item.id] || {};
            const vehicle = item.esUniversal ? null : cartVehicles.find((entry) => entry.key === delivery.vehicleKey);
            const accepted = Boolean(vehicle) && acceptedIds.has(String(item.id));
            const vehiculo = toVehiculo(vehicle);
            return {
              vehicleKey: vehicle?.key ?? null,
              accepted,
              entrega: {
                productoId: Number(item.id),
                metodoEnvio: delivery.method || item.shippingMethod || null,
                direccionId: isDispatch(delivery.method) && delivery.addressId ? Number(delivery.addressId) : null,
                vehiculo: vehiculo && accepted ? { ...vehiculo, aceptaAvisoCompatibilidad: true } : vehiculo,
              },
            };
          });
          const entregas = rows.map((row) => row.entrega);
          // El vehículo general es el del primer producto con vehículo; si ese mismo vehículo va
          // en algún producto aceptado, el general lleva el flag también.
          const generalRow = rows.find((row) => row.entrega.vehiculo);
          const generalAccepted = Boolean(generalRow) && rows.some((row) => row.accepted && row.vehicleKey === generalRow.vehicleKey);
          const vehiculoGeneral = generalRow
            ? { ...toVehiculo(cartVehicles.find((entry) => entry.key === generalRow.vehicleKey)), ...(generalAccepted ? { aceptaAvisoCompatibilidad: true } : {}) }
            : null;
          const principalDireccion = entregas.find((entrega) => entrega.direccionId)?.direccionId;
          return checkoutCartApi(userId, {
            direccionId: principalDireccion ? String(principalDireccion) : '',
            metodoEnvio: checkoutFallbackShippingMethod(cartItems),
            tipoDocumentoTributario: documentType,
            facturaRut: documentType === 'FACTURA' ? invoice.rut.trim() : '',
            facturaRazonSocial: documentType === 'FACTURA' ? invoice.razonSocial.trim() : '',
            facturaGiro: documentType === 'FACTURA' ? invoice.giro.trim() : '',
            vehiculo: vehiculoGeneral,
            entregas,
          });
        })();
      // Una cotización no toca el carrito: vaciarlo acá borraría productos que la
      // persona dejó guardados para después.
      if (!isQuoteMode) clearCart();

      // ¿Debe simularse el pago?
      // Se simula si el usuario eligió SIMULACION o si el urlPago contiene token mock de prueba
      const isMockToken = Boolean(order?.urlPago && /mock_flow_token_/i.test(order.urlPago));
      const shouldSimulate = (SIMULATED_PAYMENT_ENABLED && paymentMethod === 'SIMULACION') || isMockToken;

      if (shouldSimulate && order?.id) {
        setPaymentProcessingStatus('Simulando confirmación de pago…');
        let finalOrder = order;
        try {
          const confirmed = await confirmOrderPaymentApi(userId, order.id);
          if (confirmed) finalOrder = confirmed;
        } catch (confirmErr) {
          // El pedido ya existe; que la confirmación falle no lo invalida. La pantalla de
          // confirmación vuelve a pedirla sola cuando el pedido sigue PENDIENTE.
          console.warn('No se pudo confirmar el pago simulado:', confirmErr);
        }

        // Quién decide si está pagado es el backend contra la pasarela, nunca el cliente.
        // Antes se escribía `estado: 'PAGADO'` a mano cuando la confirmación no llegaba, y
        // el comprador terminaba con un comprobante "Pagado" sobre un pedido que nunca se
        // cobró y que el job de expiración iba a cancelar.
        const pagoConfirmado = normalizeOrderStatus(finalOrder) !== 'PENDIENTE';
        if (pagoConfirmado) finalOrder = { ...finalOrder, isSimulatedPayment: true };

        try {
          sessionStorage.setItem(LAST_SUCCESSFUL_ORDER_KEY, JSON.stringify(finalOrder));
        } catch {
          // El state de navegación mantiene la confirmación disponible en esta sesión.
        }

        setPaymentProcessingStatus(pagoConfirmado ? '¡Pago aprobado con éxito!' : 'El pedido quedó pendiente de pago');
        navigate(ROUTES.purchaseSuccess, { state: { order: finalOrder, isSimulated: pagoConfirmado } });
        return;
      }

      // Si no es simulación y trae urlPago de Flow real, redirige a la pasarela
      try {
        sessionStorage.setItem(LAST_SUCCESSFUL_ORDER_KEY, JSON.stringify(order));
      } catch {
        // El state de navegación mantiene la confirmación disponible en esta sesión.
      }
      if (order?.urlPago) {
        window.location.href = order.urlPago;
        return;
      }
      navigate(ROUTES.purchaseSuccess, { state: { order } });
    } catch (submitError) {
      setError(submitError.message || 'No se pudo generar el pedido. Intenta nuevamente.');
      // El backend rechazó por compatibilidad: si la revisión de esta página había fallado en
      // silencio, se vuelve a pedir para que aparezca el aviso y la casilla para confirmarlo.
      if (!isQuoteMode && /no figura como compatible/i.test(submitError.message || '')) retryCompatibility();
      // Terminó o cambió la oferta de un repuesto: se traen los precios de hoy.
      if (!isQuoteMode && /Cambió la oferta/i.test(submitError.message || '')) queryClient.invalidateQueries({ queryKey: qk.cart(userId) });
      submittingRef.current = false;
      setPlacing(false);
      setPaymentProcessingStatus('');
    }
  };

  const goToCompatIssue = () => {
    const target = compatMismatches[0];
    if (!target) return;
    const node = document.getElementById(`compat-${target.productoId}`);
    if (!node) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  };

  const advance = () => {
    if (!canPay) {
      setError(missingToPay);
      return;
    }
    if (vehicleSkipPending && !vehicleSkipWarned) {
      setVehicleSkipWarned(true);
      focusVehicleSection();
      return;
    }
    pay();
  };

  // Cuenta bloqueada: el backend responde 403 a todo el lado comprador. Se corta antes
  // de que el usuario llene la direccion y el pago falle al final.
  if (isBlockedAccount) {
    return (
      <main className="checkout-page">
        <div className="cart-page-shell">
          <div className="checkout-block">
            <p className="checkout-error">
              <Lock size={15} /> Tu cuenta está bloqueada: no puedes completar compras mientras se revisa tu caso.
            </p>
            <button type="button" className="checkout-summary-back" onClick={() => navigate(profilePath('resumen'))}>
              <ArrowLeft size={15} /> Ir a mi perfil
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!isQuoteMode && cartItems.length === 0 && !placing) return <Navigate to={ROUTES.cart} replace />;

  if (isQuoteMode && (quoteLoading || quoteError || !quoteLine)) {
    return (
      <main className="checkout-page">
        <div className="cart-page-shell">
          {quoteLoading ? (
            <p className="checkout-block-loading"><Loader2 size={16} className="spin-icon" /> Cargando la cotización…</p>
          ) : (
            <div className="checkout-block">
              <p className="checkout-error"><AlertTriangle size={15} /> {quoteError || 'No encontramos esta cotización.'}</p>
              <button type="button" className="checkout-summary-back" onClick={() => navigate(buyerQuotesPath)}>
                <ArrowLeft size={15} /> Volver a mis cotizaciones
              </button>
            </div>
          )}
        </div>
      </main>
    );
  }

  const money = formatCLP;
  const methodShort = (method) => (method || '').replace(/\s*\(.*\)\s*$/, '').trim();
  const vehicleNo = 2;
  const addressNo = 3;
  const documentNo = isQuoteMode ? 4 : 2;
  const paymentNo = documentNo + 1;

  // Una tarjeta por tienda, igual que el pago de un encargo: nombre con su icono, productos con
  // cantidad y precio, el envío y cómo se recibe. Lo mismo para compra directa y cotización.
  const renderStoreCard = (group, groupIndex) => {
    const first = group.items[0];
    const storeName = first?.storeName || group.vendedor || 'Tienda RepuesTop';
    const subtotal = group.items.reduce((sum, item) => sum + item.precio * item.quantity, 0);
    const delivery = isQuoteMode ? null : (deliveries[first.id] || { method: null, addressId: null });
    const shippingCost = isQuoteMode
      ? Number(first.shippingFee || 0)
      : group.items.reduce((sum, item) => sum + (cartShipping.perItem[item.id] || 0), 0);
    const method = isQuoteMode ? first.shippingMethod : delivery.method;
    const kind = deliveryKind(method);
    const shippingText = !method && !isQuoteMode
      ? 'Por definir'
      : shippingCost > 0
        ? money(shippingCost)
        : kind === 'courier' || (isQuoteMode && shippingLabel === 'Por pagar')
          ? 'Por pagar al recibir'
          : 'Sin costo';
    const methodText = isQuoteMode
      ? (deliveryTermsLabel(method) || 'A coordinar con la tienda')
      : (methodShort(method) || 'Elige cómo recibirlo');
    const commune = first?.storeComuna;
    return (
      <article key={group.key} className="ap-store" style={{ marginBottom: 12 }}>
        <header className="ap-store-head">
          <span className="ap-store-icon" aria-hidden="true"><Store size={18} /></span>
          <div>
            {groups.length > 1 && <small className="ap-store-sub">Tienda {groupIndex + 1} de {groups.length}</small>}
            <strong>{storeName}</strong>
            <small><Truck size={12} /> {methodText}</small>
            {commune && <small>Tienda en {commune}</small>}
          </div>
          <strong className="ap-store-total">{money(subtotal + shippingCost)}</strong>
        </header>
        <table className="ap-lines">
          <tbody>
            {group.items.map((item) => (
              <React.Fragment key={item.id}>
                <tr>
                  <td>
                    <strong>{item.titulo}</strong>
                    {isPreOwned(item.condicion) && <ConditionBadge condition={item.condicion} compact />}
                    {!isQuoteMode && item.marca && <small>{item.marca}</small>}
                  </td>
                  <td className="is-num">{item.quantity} × {money(item.precio)}</td>
                  <td className="is-num">{money(item.precio * item.quantity)}</td>
                </tr>
                {!isQuoteMode && (
                  <tr className="apc-line-extra">
                    <td colSpan={3}>
                      <CheckoutItemDelivery
                        item={item}
                        delivery={deliveries[item.id] || { method: null, addressId: null, vehicleKey: null }}
                        vehicles={cartVehicles}
                        compatibility={compatStatusOf(
                          item.id,
                          cartVehicles.find((vehicle) => vehicle.key === deliveries[item.id]?.vehicleKey) || null,
                          Boolean(item.esUniversal),
                        )}
                        onRemove={() => removeFromCart(item.id)}
                        onChange={(patch) => updateDelivery(item, patch)}
                        onAddVehicle={() => setVehicleDialog({ vehicle: null, itemId: item.id })}
                        onEditVehicle={(vehicle) => setVehicleDialog({ vehicle, itemId: item.id })}
                      />
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={2}>Envío</td><td className="is-num">{shippingText}</td></tr>
          </tfoot>
        </table>
        {/* Un envío por tienda: método y dirección se eligen una vez, bajo sus productos. */}
        {!isQuoteMode && (
          <div className="apc-store-shipping">
            {diagnosticoDeLosItems(diagnosticosCarro, group.items) && (
              <EntregaTaller
                taller={diagnosticoDeLosItems(diagnosticosCarro, group.items).tallerNombre || 'el taller'}
                alTaller={esDireccionTaller(delivery.addressId)}
                cargando={enviandoAlTaller === first.id}
                error={errorTaller[first.id] || ''}
                onTaller={() => enviarAlTaller(first, diagnosticoDeLosItems(diagnosticosCarro, group.items))}
                onDomicilio={() => {
                  const libres = addresses.filter((a) => !esDireccionTaller(a.id));
                  const casa = libres.find((a) => a.esPrincipal) || libres[0];
                  if (casa) enviarA(first, casa); else openAddressBook();
                }}
              />
            )}
            <CheckoutStoreShipment
              item={first}
              productCount={group.items.length}
              delivery={delivery}
              addresses={addresses}
              onChange={(patch) => updateDelivery(first, patch)}
              onManageAddresses={openAddressBook}
              onUseStoreAddress={isSeller && addresses.length === 0 ? applyStoreAddress : undefined}
              usingStoreAddress={usingStoreAddress}
              storeAddressError={storeAddressError}
              addressesLoading={addressesLoading}
            />
          </div>
        )}
        {kind === 'courier' && <p className="apc-note apc-note-warn"><AlertTriangle size={14} /> Despacho a domicilio por pagar: el costo del envío no está incluido, lo pagas aparte al recibirlo.</p>}
      </article>
    );
  };

  return (
    <main className={`checkout-page apc-page${esCelular ? '' : ' es-vivo'}`}>
      <div className="cart-page-shell">
        {esCelular ? (
          <header className="cart-page-head checkout-shopify-header">
            {isQuoteMode
              ? <Link className="apc-back" to={buyerQuotesPath}><ArrowLeft size={15} /> Volver a mis cotizaciones</Link>
              : <Link className="apc-back" to={ROUTES.cart}><ArrowLeft size={15} /> Volver al carrito</Link>}
            <h1 className="apc-title">Pagar pedido</h1>
            <p className="apc-sub">
              {isQuoteMode ? 'Cotización' : 'Compra'} de {groups.length} {groups.length === 1 ? 'tienda' : 'tiendas'}, un solo pago.
            </p>
          </header>
        ) : (
          <PortadaVista
            tono="carrito"
            id="pago-titulo"
            etiqueta="Pago protegido"
            icono={ShieldCheck}
            compacta
            titulo="Pagar pedido"
            fuerte={`${isQuoteMode ? 'Cotización' : 'Compra'} de ${groups.length} ${groups.length === 1 ? 'tienda' : 'tiendas'}, un solo pago`}
            repuestin={dichoPago(paymentMethod === 'FLOW' ? 'pago' : 'general')}
            acciones={isQuoteMode
              ? <Link className="hb-btn is-vidrio" to={buyerQuotesPath}><ArrowLeft size={18} aria-hidden="true" /> Volver a mis cotizaciones</Link>
              : <Link className="hb-btn is-vidrio" to={ROUTES.cart}><ArrowLeft size={18} aria-hidden="true" /> Volver al carrito</Link>}
          />
        )}

        <div className="cart-page-layout">
          <div className="checkout-main">
            <section className="apc-card">
              <h2><span>1</span> Tu pedido por tienda</h2>
              {/* 28-nov: cotización por encargo. El pago es la reserva y la tienda manda a pedir la pieza. */}
              {isQuoteMode && Number(quote?.tiempoEncargoDias) > 0 && (
                <>
                  <p className="apc-note encargo-note">
                    <PackageSearch size={16} />
                    <span><strong>Reserva por encargo.</strong> Al pagar reservas la pieza y la tienda la manda a pedir a su proveedor.</span>
                  </p>
                  <EncargoTimeNotice dias={quote.tiempoEncargoDias} margen={quote.encargoMargenDias} stage="quote" />
                </>
              )}
              {groups.map(renderStoreCard)}
              <p className="checkout-contact-note" style={{ margin: 0 }}>
                <User size={13} /> Recibirás la confirmación y el comprobante en <strong>{user?.email || user?.nombreCompleto || 'tu cuenta RepuesTop'}</strong>.
              </p>
            </section>

            {isQuoteMode && (
                <section ref={vehicleSectionRef} className="apc-card checkout-vehicle-block">
                  {vehicleAttention > 0 && <span key={vehicleAttention} className="checkout-vehicle-pulse" aria-hidden="true" />}
                  <h2>
                    <span>{vehicleNo}</span> ¿Para qué vehículo es?
                    <span className={`checkout-vehicle-badge ${vehicleRequired ? 'is-required' : ''}`}>
                      {vehicleRequired ? 'Obligatorio' : 'Importante'}
                    </span>
                  </h2>
                  <p className="shopify-section-subtitle">
                    {vehicleRequired
                      ? 'El vendedor revisa que el repuesto calce con tu vehículo antes de enviarlo. Escribe tu patente y completamos el resto por ti.'
                      : 'Escribe tu patente y completamos los datos por ti: el vendedor confirma que la pieza calza con tu auto antes de enviarla y evitas devoluciones.'}
                  </p>
                  <small className="checkout-vehicle-privacy" style={{ display: 'block', color: '#64748b', marginTop: 4 }}>Compartimos con la tienda solo el chasis y el modelo de tu vehículo (la patente, parcial) para validar la compatibilidad.</small>
                  

                  {vehiculoDeLaSolicitud ? (
                    <p className="checkout-vehicle-from-request">
                      Es el vehículo con que pediste la cotización:{' '}
                      <strong>
                        {[quoteSolicitud.patente && `Patente ${quoteSolicitud.patente}`, quoteSolicitud.chasis && `Chasis ${quoteSolicitud.chasis}`]
                          .filter(Boolean).join(' · ')}
                      </strong>
                      . La tienda ya validó el repuesto con estos datos.
                    </p>
                  ) : (<>
                  {hasActiveVehicle && (
                    <label className="checkout-vehicle-active">
                      <input
                        type="checkbox"
                        checked={useActiveVehicle}
                        onChange={(event) => setUseActiveVehicle(event.target.checked)}
                      />
                      <span>
                        <strong>
                          {[activeVehicle.marca, activeVehicle.modelo, activeVehicle.anio].filter(Boolean).join(' ')}
                        </strong>
                        {activeVehicle.patente && <small>Patente {activeVehicle.patente}</small>}
                      </span>
                    </label>
                  )}

                  {showVehicleForm && (
                    <div className="cart-invoice-fields">
                      <label>
                        <span>Patente</span>
                        <input
                          ref={plateInputRef}
                          className="checkout-plate-input"
                          autoComplete="off"
                          value={vehicleForm.patente}
                          onChange={(event) => setVehicleForm((current) => ({ ...current, patente: event.target.value.toUpperCase() }))}
                          onBlur={(event) => identifyPlate(event.target.value)}
                          placeholder="ABCD12"
                          maxLength={12}
                        />
                        {lookupForCurrentPlate?.status === 'loading' && (
                          <small className="checkout-plate-status"><Loader2 size={12} className="spin-icon" /> Identificando patente…</small>
                        )}
                        {lookupForCurrentPlate?.status === 'found' && (
                          <small className="checkout-plate-status is-found"><CheckCircle2 size={12} /> Identificado: <strong>{formatVehicleLabel(lookupForCurrentPlate.vehicle)}</strong></small>
                        )}
                        {(lookupForCurrentPlate?.status === 'notfound' || lookupForCurrentPlate?.status === 'error') && !quoteManualVehicle && (
                          <small className="checkout-plate-status is-missing">No pudimos identificarla: ingresa los datos de tu vehículo a mano.</small>
                        )}
                      </label>
                      {!plateIdentified && (
                        quoteManualVehicle ? (
                          <div className="checkout-plate-status is-found">
                            <CheckCircle2 size={12} />
                            <span>
                              Ingresado a mano:{' '}
                              <strong>
                                {[
                                  [quoteManualVehicle.marca, quoteManualVehicle.modelo, quoteManualVehicle.anio].filter(Boolean).join(' '),
                                  quoteManualVehicle.version,
                                  quoteManualVehicle.motor,
                                  quoteManualVehicle.chasis ? `Chasis ${quoteManualVehicle.chasis}` : '',
                                ].filter(Boolean).join(' · ')}
                              </strong>{' '}
                              <button type="button" className="checkout-item-link" onClick={() => setVehicleDialog({ quote: true, vehicle: quoteManualVehicle })}>Editar</button>
                              {' · '}
                              <button type="button" className="checkout-item-link" onClick={() => setQuoteManualVehicle(null)}>Quitar</button>
                            </span>
                          </div>
                        ) : (
                          <small className="checkout-plate-status">
                            ¿Sin patente o no la identificamos?{' '}
                            <button type="button" className="checkout-item-link" onClick={() => setVehicleDialog({ quote: true, vehicle: null })}>Ingresar los datos a mano</button>
                          </small>
                        )
                      )}
                    </div>
                  )}
                  </>)}

                  {vehicleSkipPending && vehicleSkipWarned && (
                    <p className="checkout-vehicle-skip-note" role="status">
                      <AlertTriangle size={14} />
                      <span>
                        Sin tu vehículo el vendedor no puede confirmar que el repuesto calce antes de enviarlo.
                        Si no tienes la patente a mano, vuelve a pulsar <strong>Pagar</strong> para continuar sin ella.
                      </span>
                    </p>
                  )}
                </section>
            )}

            {isQuoteMode && (
                <section className="apc-card">
                  <h2><span>{addressNo}</span> ¿Dónde recibes tu pedido?</h2>

                  {!allShippingChosen ? (
                    <p className="checkout-block-note">
                      Elige primero, arriba, cómo recibes los productos de cada tienda.
                    </p>
                  ) : needsAddress ? (
                    <>
                      {addressesLoading ? (
                        <p className="checkout-block-loading"><Loader2 size={15} className="spin-icon" /> Cargando tus direcciones…</p>
                      ) : addresses.length > 0 ? (
                        <div className="checkout-address-list" role="radiogroup" aria-label="Direcciones guardadas">
                          {addresses.map((address) => (
                            <label key={address.id} className={String(address.id) === String(selectedAddressId) ? 'is-selected' : ''}>
                              <input
                                type="radio"
                                name="checkout-address"
                                value={address.id}
                                checked={String(address.id) === String(selectedAddressId)}
                                onChange={(event) => setSelectedAddressId(event.target.value)}
                              />
                              <span className="checkout-address-body">
                                <strong>{address.calleYNumero}</strong>
                                <small>{address.comunaNombre}{address.regionNombre ? `, ${address.regionNombre}` : ''}</small>
                              </span>
                              {address.esPrincipal && (
                                <em
                                  className="checkout-address-tag"
                                  style={isSeller ? { background: '#dbeafe', color: '#0052cc', border: '1px solid #bfdbfe' } : undefined}
                                >
                                  {isSeller ? 'Dirección de tu tienda' : 'Principal'}
                                </em>
                              )}
                            </label>
                          ))}
                        </div>
                      ) : (
                        <p className="checkout-block-empty"><AlertTriangle size={15} /> Todavía no tienes direcciones guardadas.</p>
                      )}

                      <button
                        type="button"
                        className="checkout-inline-link"
                        onClick={() => setAddressBookOpen((open) => !open)}
                      >
                        {addressBookOpen
                          ? 'Ocultar opciones de dirección'
                          : (isSeller ? '+ Enviar a otra dirección' : 'Agregar o editar direcciones')}
                      </button>

                      {(addressBookOpen || (!addressesLoading && addresses.length === 0)) && (
                        <div className="checkout-address-book"><BuyerAddressBook usuarioId={userId} onChange={() => loadAddresses({ silent: true })} /></div>
                      )}
                    </>
                  ) : (
                    <p className="checkout-block-note">
                      Todos los productos son retiro en tienda, así que no necesitamos una dirección de despacho.
                      Coordina el retiro con cada vendedor desde el detalle del pedido.
                    </p>
                  )}

                  {isQuoteMode && (
                    <p className="checkout-block-note checkout-quote-terms">
                      <FileText size={14} /> La entrega ya está acordada en la cotización:
                      {' '}<strong>{deliveryTermsLabel(quoteLine.shippingMethod) || 'a coordinar con la tienda'}</strong>.
                    </p>
                  )}
                </section>
            )}

            <section className="apc-card">
              <h2><span>{documentNo}</span> Documento tributario</h2>
              <div className="apc-options">
                {[['BOLETA', 'Boleta', 'Para personas.'], ['FACTURA', 'Factura', 'Para empresas: requiere RUT, razón social y giro.']].map(([value, label, hint]) => (
                  <label key={value} className={`apc-option ${documentType === value ? 'is-selected' : ''}`}>
                    <input type="radio" name="checkout-document" value={value} checked={documentType === value} onChange={() => setDocumentType(value)} />
                    <span><strong>{label}</strong><small>{hint}</small></span>
                  </label>
                ))}
              </div>
              {documentType === 'FACTURA' && (
                <div className="apc-fields">
                  <label>
                    RUT empresa *
                    <input
                      value={invoice.rut}
                      onChange={(event) => setInvoice((current) => ({ ...current, rut: formatRut(event.target.value) }))}
                      placeholder="76.123.456-7"
                      inputMode="text"
                      maxLength={12}
                    />
                    {invoice.rut && !rutValid && <small className="checkout-field-error">El RUT no es válido.</small>}
                  </label>
                  <label>
                    Giro
                    <input
                      value={invoice.giro}
                      onChange={(event) => setInvoice((current) => ({ ...current, giro: event.target.value }))}
                      placeholder="Actividad comercial"
                      maxLength={150}
                    />
                  </label>
                  <label className="is-wide">
                    Razón social
                    <input
                      value={invoice.razonSocial}
                      onChange={(event) => setInvoice((current) => ({ ...current, razonSocial: event.target.value }))}
                      placeholder="Nombre de la empresa"
                      maxLength={180}
                    />
                  </label>
                </div>
              )}
            </section>

                <section className="apc-card">
                  <h2><span>{paymentNo}</span> Método de pago</h2>
                  <p className="shopify-section-subtitle">
                    <Lock size={13} /> Todas las transacciones son seguras y están encriptadas.
                  </p>

                  <div className="checkout-payment-options-grid" role="radiogroup" aria-label="Métodos de pago">
                    {SIMULATED_PAYMENT_ENABLED && (
                      <label className={`checkout-payment-card-option ${paymentMethod === 'SIMULACION' ? 'is-selected' : ''}`}>
                        <input
                          type="radio"
                          name="paymentMethod"
                          value="SIMULACION"
                          checked={paymentMethod === 'SIMULACION'}
                          onChange={() => setPaymentMethod('SIMULACION')}
                        />
                        <div className="checkout-payment-card-body">
                          <div className="checkout-payment-card-header">
                            <strong>Simulación de Pago</strong>
                            <span className="checkout-badge-test"><Sparkles size={12} /> Modo Pruebas</span>
                          </div>
                          <p>Simula la confirmación y aprobación instantánea del pago sin cobro real, ideal para pruebas completas.</p>
                        </div>
                      </label>
                    )}

                    <label className={`checkout-payment-card-option ${paymentMethod === 'FLOW' ? 'is-selected' : ''}`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="FLOW"
                        checked={paymentMethod === 'FLOW'}
                        onChange={() => setPaymentMethod('FLOW')}
                      />
                      <div className="checkout-payment-card-body">
                        <div className="checkout-payment-card-header">
                          <strong>Pasarela Flow</strong>
                          <span className="checkout-badge-flow">Webpay / Tarjetas</span>
                        </div>
                        <p>Redirige a Flow para pago con tarjetas bancarias (crédito, débito o sandbox).</p>
                      </div>
                    </label>
                  </div>

                  {SIMULATED_PAYMENT_ENABLED && paymentMethod === 'SIMULACION' && (
                    <div className="checkout-simulation-alert">
                      <Sparkles size={16} />
                      <span>
                        <strong>Modo simulación activo:</strong> Al pagar, el pedido se confirmará y pasará al estado <strong>PAGADO</strong> automáticamente para verificar el flujo de compra y preparación.
                      </span>
                    </div>
                  )}
                </section>

            <p className="checkout-terms-note">
              Al pagar aceptas los <Link to={ROUTES.terms} target="_blank" rel="noreferrer">Términos y Condiciones</Link> y
              la <Link to={ROUTES.privacy} target="_blank" rel="noreferrer">Política de Privacidad</Link> de RepuesTop.
            </p>

            {error && <p className="checkout-error"><AlertTriangle size={15} /> {error}</p>}
          </div>

          <CheckoutSummaryPanel
            itemCount={itemCount}
            subtotal={checkoutTotals.subtotal}
            costoEnvio={checkoutTotals.costoEnvio}
            total={checkoutTotals.total}
            shippingLabel={checkoutShippingLabel}
            ctaLabel={paymentProcessingStatus || (paymentMethod === 'SIMULACION' ? `Simular y pagar ${formatCLP(checkoutTotals.total)}` : isQuoteMode && Number(quote?.tiempoEncargoDias) > 0 ? `Pagar y reservar ${formatCLP(checkoutTotals.total)}` : `Pagar ${formatCLP(checkoutTotals.total)}`)}
            onCta={advance}
            beforeCta={!isQuoteMode && compatMismatches.length > 0 ? (
              <div className="checkout-compat-summary">
                <p className="checkout-compat-summary-text">
                  <AlertTriangle size={14} aria-hidden="true" />
                  <span>
                    {mismatchCountText(compatMismatches.length)}
                    {' '}
                    <button type="button" onClick={goToCompatIssue}>
                      {compatMismatches.length === 1 ? 'Ver el repuesto' : 'Ver el primero'}
                    </button>
                  </span>
                </p>
                <label className="checkout-compat-ack">
                  <input
                    type="checkbox"
                    checked={compatAcknowledged}
                    onChange={(event) => setCompatAckSignature(event.target.checked ? mismatchSignature : '')}
                  />
                  <span>Entiendo y quiero comprarlo igual</span>
                </label>
              </div>
            ) : null}
            stickyAviso={!isQuoteMode && !compatLoading && compatMismatches.length > 0 && !compatAcknowledged ? {
              texto: mismatchCountText(compatMismatches.length),
              onIr: () => document.querySelector('.checkout-compat-ack')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
            } : undefined}
            ctaDisabled={!canPay || placing}
            ctaLoading={placing}
            warning={canPay
              ? (vehicleSkipPending && vehicleSkipWarned ? 'No indicaste tu vehículo. Si igual quieres pagar sin él, vuelve a pulsar Pagar.' : '')
              : missingToPay}
          />
        </div>
      </div>

      {vehicleDialog && (
        <CheckoutVehicleDialog
          vehicle={vehicleDialog.vehicle}
          plateCache={vehicleDialog.quote ? plateLookupCache.current : deliveryPlateCache.current}
          initialMode={vehicleDialog.quote ? 'manual' : undefined}
          onClose={() => setVehicleDialog(null)}
          onSave={vehicleDialog.quote ? saveQuoteVehicle : saveCartVehicle}
        />
      )}

    </main>
  );
}
