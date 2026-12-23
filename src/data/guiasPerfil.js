import { COMUNIDAD_ACTIVA } from '../config/comunidad';

/**
 * Los textos de las vistas de la cuenta: cómo se llama cada una en el menú, en el celular y en su título, para qué sirve,
 * qué pasos tiene y qué significan sus palabras. Los muestra «¿Qué es esto?» (`components/vista/GuiaVista.jsx`).
 *
 * Para quien nunca ha usado una página así: frases cortas, sin siglas, máximo 4 pasos.
 */

/** Significado de cada palabra difícil. Lo usan el «?» junto al texto (`Palabra`) y la hoja de cada vista. */
export const PALABRAS = {
  salud: ['Salud del auto', 'Un número de 0 a 100: cuánta vida le queda, en promedio, a las piezas que registraste.'],
  patente: ['Patente', 'Las letras y números de la placa de tu auto. Con ella sabemos qué repuestos le sirven.'],
  chasis: ['Número de chasis (VIN)', 'Los 17 caracteres que identifican a tu auto. Están en el padrón y en el permiso de circulación.'],
  oem: ['Código OEM', 'El código que el fabricante del auto le dio a esa pieza. Viene grabado en el repuesto o en su caja.'],
  sku: ['Código interno (SKU)', 'El código con que tu tienda identifica un repuesto. Lo inventas tú.'],
  mediacion: ['Mediación', 'Una persona de RepuesTop revisa el caso cuando comprador y tienda no se ponen de acuerdo, y decide cómo se resuelve.'],
  reclamo: ['Reclamo', 'El aviso de que algo salió mal con una compra: no llegó, llegó dañado o no era el repuesto.'],
  encargo: ['Encargo', 'Un pedido de alguien que busca un repuesto. Las tiendas que lo tienen le mandan su oferta.'],
  oferta: ['Oferta', 'El precio, la marca y la entrega que una tienda propone para un encargo.'],
  cotizacion: ['Cotización', 'Una consulta de precio. La tienda responde con el valor, si lo tiene y cómo lo entrega. No obliga a comprar.'],
  compatible: ['Compatible', 'Que ese repuesto le sirve a ese auto: misma marca, modelo, año y motor.'],
  stock: ['Unidades disponibles', 'Cuántos tienes para vender. Al llegar a cero, el repuesto deja de poder comprarse.'],
  neto: ['Lo que recibes', 'El total de la venta menos la tarifa de RepuesTop y el costo del pago con tarjeta.'],
  porLiberar: ['Se libera pronto', 'Dinero de ventas ya entregadas. La ley le da 10 días al comprador para arrepentirse; después pasa solo a «Puedes retirar».'],
  boleta: ['Boleta de venta', 'El documento tributario que entregas por cada venta. Se sube antes de preparar el pedido.'],
  monedas: ['Monedas', 'El saldo que cargas en RepuesTop para pagar servicios, como promocionar un repuesto.'],
  pin: ['Código de retiro', 'Los 6 números que el comprador te dicta al retirar. Prueban que el repuesto llegó a la persona correcta.'],
  seguimiento: ['Número de seguimiento', 'El código que te da la empresa de envíos para saber por dónde va el paquete.'],
  diagnostico: ['Diagnóstico', 'Tu opinión de qué le pasa al auto, según lo que cuenta el dueño. No obliga a ninguno de los dos.'],
};

const SOPORTE = {
  nombre: 'Hablar con soporte', corto: 'Soporte',
  bajada: 'Escríbenos y sigue aquí la respuesta de cada caso.',
  para: 'Para pedir ayuda a una persona de RepuesTop y ver en qué van tus casos.',
  pasos: ['Cuéntanos qué pasó. Puedes agregar una foto.', 'Te respondemos en el mismo caso.', 'Cuando quede resuelto, el caso se cierra.'],
  palabras: ['reclamo', 'mediacion'],
};
const OPINION = {
  nombre: 'Danos tu opinión', corto: 'Tu opinión',
  bajada: 'Dinos qué te gusta y qué te cuesta usar.',
  para: 'Para contarnos qué mejorar. Lo lee el equipo que construye RepuesTop.',
  pasos: ['Elige de 1 a 5 estrellas.', 'Cuéntanos por qué, con tus palabras.', 'Listo: no necesitas hacer nada más.'],
};
const PLANES = {
  nombre: 'Planes y precios',
  bajada: 'Cuánto cuesta cada plan y qué trae.',
  para: 'Para comparar los planes y saber cuál te conviene.',
  pasos: ['Mueve la barra hasta la cantidad que necesitas.', 'Repuestín te dice qué plan sale más barato.', 'Lo que dice «Pronto» todavía no está disponible.'],
};
const FAVORITOS = {
  nombre: 'Favoritos',
  bajada: 'Lo que guardaste para mirar después.',
  para: 'Para no volver a buscar lo que ya te gustó: repuestos, tiendas, talleres y encargos.',
  pasos: ['Toca el corazón en cualquier repuesto, tienda o taller.', 'Vuelve aquí cuando quieras verlo.', 'Toca de nuevo el corazón para quitarlo.'],
};

const COMPRAS = {
  pedidos: {
    nombre: 'Mis compras', corto: 'Compras',
    bajada: 'Lo que compraste y en qué va cada compra.',
    para: 'Para seguir tus compras desde que pagas hasta que tienes el repuesto en la mano.',
    pasos: ['La tienda prepara tu repuesto.', 'Lo envía, o te avisa que puedes retirarlo.', 'Cuando lo tengas, marca que lo recibiste.', 'Si algo salió mal, abre un reclamo desde la misma compra.'],
    palabras: ['reclamo', 'mediacion', 'pin', 'seguimiento'],
  },
  cotizaciones: {
    nombre: 'Mis cotizaciones', corto: 'Cotizaciones',
    bajada: 'Los precios que pediste y lo que te respondieron.',
    para: 'Para preguntar el precio de un repuesto y comprarlo si te conviene. Cotizar es gratis y no te obliga a nada.',
    pasos: ['Pides el precio desde un repuesto o una tienda.', 'La tienda te responde con precio y entrega.', 'Si te conviene, la aceptas y pagas.'],
    palabras: ['cotizacion', 'patente', 'chasis', 'compatible'],
  },
  subastas: {
    nombre: 'Encargar repuesto', corto: 'Encargar',
    bajada: 'Dinos qué repuesto buscas y las tiendas te mandan su oferta.',
    para: 'Para cuando no encuentras un repuesto. Lo pides una vez y lo ven las tiendas que pueden tenerlo. Pedirlo es gratis.',
    pasos: ['Cuentas qué repuesto buscas y para qué auto.', 'Las tiendas te mandan ofertas con precio y fecha.', 'Comparas y aceptas la que más te convenga.', 'Pagas y la sigues en «Mis compras».'],
    palabras: ['encargo', 'oferta', 'oem', 'patente'],
  },
  mis_preguntas: {
    nombre: 'Mis preguntas', corto: 'Preguntas',
    bajada: 'Lo que preguntaste en los repuestos y lo que te respondieron.',
    para: 'Para resolver una duda de un repuesto antes de comprarlo.',
    pasos: ['Escribes tu pregunta en la página del repuesto.', 'La tienda te responde.', 'La respuesta queda aquí.'],
  },
  chats_vendedor: {
    nombre: 'Chats con tiendas', corto: 'Chats',
    bajada: 'Conversa con las tiendas por tus compras.',
    para: 'Para hablar con la tienda sobre algo que ya compraste. Si no se ponen de acuerdo, puedes pedir que intervenga RepuesTop.',
    pasos: ['Elige la compra de la que quieres hablar.', 'Escribe tu mensaje o manda una foto.', 'Si no llegan a un acuerdo, pide ayuda a RepuesTop.'],
    palabras: ['mediacion', 'reclamo'],
  },
  favoritos: FAVORITOS,
  consultas: SOPORTE,
  feedback: OPINION,
};

// El Garage y lo que se tiene en venta: solo del comprador.
const MI_GARAGE = {
  garage: {
    nombre: 'Mi Garage', corto: 'Garage',
    bajada: 'Tus autos, cómo están y qué les toca.',
    para: 'Para saber siempre cómo está tu auto: qué le toca, qué papeles vencen y qué se le ha hecho.',
    pasos: ['Agrega tu auto con la patente.', 'Dinos el kilometraje y lo último que le cambiaste.', 'Repuestín te avisa antes de que algo falle.'],
    palabras: ['patente', 'salud'],
  },
  mis_ventas: {
    nombre: 'Mis autos en venta', corto: 'En venta',
    bajada: 'Tus avisos, las ofertas que te hacen y tus conversaciones.',
    para: 'Para vender un auto de tu Garage o seguir los que te gustaron.',
    pasos: ['Elige un auto de tu Garage y publícalo.', 'Responde preguntas y ofertas desde aquí.', 'Cuando lo vendas, márcalo y entrega su historial.'],
    palabras: ['oferta'],
  },
};

// La tienda y el taller no venden vehículos: solo siguen los que les interesan.
const AUTOS_QUE_SIGO = {
  mis_ventas: {
    nombre: 'Autos que me interesan', corto: 'Autos',
    bajada: 'Tus ofertas, tus conversaciones y los que guardaste.',
    para: 'Para seguir los autos por los que ofertaste o preguntaste.',
    pasos: ['Busca en «Autos en venta».', 'Guárdalo, pregunta u ofrece.', 'Aquí ves las respuestas.'],
    palabras: ['oferta'],
  },
};

const AUTOMOTORA = {
  resumen: {
    nombre: 'Panel', bajada: 'Cómo va tu automotora hoy.',
    para: 'Es la portada de tu automotora: primero lo que espera una respuesta tuya.',
    pasos: ['Responde lo que está pendiente.', 'Mira qué autos interesan más.', 'Publica los que aún no están a la venta.'],
  },
  flota: {
    nombre: 'Mi flota', corto: 'Flota',
    bajada: 'Todos tus autos, publicados y por publicar.',
    para: 'Para publicar, pausar o marcar vendido cada auto, y ver cómo le va.',
    pasos: ['Agrega el auto con su patente.', 'Ponle precio, fotos y publícalo.', 'Cuando lo vendas, márcalo como vendido.'],
    palabras: ['patente', 'salud'],
  },
  bandeja: {
    nombre: 'Bandeja', bajada: 'Preguntas, ofertas y mensajes en un solo lugar.',
    para: 'Para responder rápido: quien responde primero vende antes.',
    pasos: ['En «Vendo» está lo que te escriben por tus autos.', 'En «Compro», lo que tú preguntaste u ofertaste.', 'Lo que falta responder va primero.'],
    palabras: ['oferta'],
  },
  mi_automotora: {
    nombre: 'Mi automotora', corto: 'Mis datos',
    bajada: 'Los datos de tu empresa y tu verificación.',
    para: 'Para que los compradores sepan que eres una automotora de verdad. Solo con la solicitud aprobada puedes publicar.',
    pasos: ['Completa los datos de la empresa.', 'Adjunta los tres documentos.', 'Los revisamos y te avisamos.'],
  },
  datos: {
    nombre: 'Mi cuenta', bajada: 'Tu nombre, tu contraseña y tus avisos.',
    para: 'Para mantener al día los datos de la persona que administra la cuenta.',
    pasos: ['Toca lo que quieras cambiar.', 'Guarda y listo.'],
  },
  consultas: SOPORTE,
  feedback: OPINION,
};

// Las secciones de la Comunidad: iguales para todas las cuentas (`perfil="comunidad"` en VistaPerfil).
const COMUNIDAD = {
  publicaciones: {
    nombre: 'Comunidad', bajada: 'Pregunta, cuenta tu experiencia y ayuda a otros.',
    para: 'Para preguntar sobre tu auto y que respondan conductores, tiendas y talleres.',
    pasos: ['Escribe tu pregunta o tu dato, con fotos si ayuda.', 'Te responden personas, tiendas y talleres.', 'Marca lo que te sirvió y guarda lo que quieras releer.'],
  },
  concursos: {
    nombre: 'Concursos', bajada: 'Premios para tu auto. Participar es gratis.',
    para: 'Aquí ves los concursos abiertos, sus bases, cuánto queda y quién ganó.',
    pasos: ['Elige un concurso abierto.', 'Lee las bases y cumple lo que pide.', 'Cuando cierre, te avisamos si ganaste.'],
  },
  vehiculos: {
    nombre: 'Autos en venta', bajada: 'De personas y automotoras verificadas.',
    para: 'Para encontrar un auto sabiendo su precio de mercado y cómo está por dentro.',
    pasos: ['Filtra por marca, precio o región.', 'Revisa su estado y pregunta lo que quieras.', 'Haz una oferta o conversa con quien lo vende.'],
    palabras: ['salud', 'oferta'],
  },
  personas: {
    nombre: 'Personas', bajada: 'Conductores, tiendas, talleres y automotoras.',
    para: 'Para encontrar y seguir a quienes publican cosas que te sirven.',
    pasos: ['Busca por nombre, o por marca y modelo de auto.', 'Entra a su perfil y síguelo.', 'Si quieres ver su Garage, pídeselo: esa persona decide.'],
  },
};

export const GUIAS = {
  dealer: AUTOMOTORA,
  comunidad: COMUNIDAD,
  buyer: {
    ...MI_GARAGE,
    resumen: {
      nombre: 'Resumen', bajada: 'Lo que tienes para hoy.',
      para: 'Es la portada de tu cuenta: lo que necesita algo de ti va primero.',
      pasos: ['Arriba ves lo pendiente.', 'Toca una tarjeta para resolverlo.', 'El menú te lleva a todo lo demás.'],
    },
    ...COMPRAS,
    mis_fallas: {
      nombre: 'Fallas de mi auto', corto: 'Mis fallas',
      bajada: 'Cuenta qué le pasa a tu auto y los talleres te orientan.',
      para: 'Para saber qué puede tener tu auto antes de ir a un taller.',
      pasos: ['Cuentas qué le pasa a tu auto. Una foto o un video ayudan.', 'Los talleres te dicen qué puede ser.', 'Eliges uno y le pides hora.'],
      palabras: ['diagnostico', 'patente'],
    },
    mi_taller: {
      nombre: 'Mis citas', corto: 'Citas',
      bajada: 'Tus visitas a talleres.',
      para: 'Para pedir hora en un taller y no olvidarla.',
      pasos: ['Busca un taller y elige día y hora.', 'El taller confirma tu cita.', 'Si no puedes ir, cámbiala o cancélala aquí.'],
    },
    datos: { nombre: 'Mis datos y perfil' },
  },

  workshop: {
    ...AUTOS_QUE_SIGO,
    resumen: {
      nombre: 'Resumen', bajada: 'Lo que tienes para hoy en tu taller.',
      para: 'Es la portada de tu cuenta: tus citas y lo que necesita algo de ti van primero.',
      pasos: ['Arriba ves lo pendiente.', 'Toca una tarjeta para resolverlo.', 'El menú te lleva a todo lo demás.'],
    },
    ...COMPRAS,
    fallas_taller: {
      nombre: 'Mis diagnósticos', corto: 'Diagnósticos',
      bajada: 'Las fallas que respondiste y las que puedes responder.',
      para: 'Para conseguir clientes: el dueño del auto ve tu respuesta y puede pedirte hora.',
      pasos: ['Lee qué le pasa al auto.', 'Escribe qué crees que es y cuánto costaría.', 'Si el cliente te elige, te pide hora.'],
      palabras: ['diagnostico'],
    },
    mural_fallas: { nombre: 'Diagnosticar fallas' },
    mi_taller: { nombre: 'Mi taller: datos y diseño' },
    citas_taller: {
      nombre: 'Citas del taller', corto: 'Citas',
      bajada: 'Quién viene, cuándo y por qué.',
      para: 'Para llevar la agenda de tu taller: aceptar, rechazar o cancelar horas y conversar con cada cliente.',
      pasos: ['Un cliente te pide hora.', 'La aceptas. Si no puedes, la rechazas y le dices por qué.', 'Cuando llega, el auto pasa a tu Espacio de trabajo y ahí registras lo que le hiciste.'],
    },
    espacio_trabajo: {
      nombre: 'Espacio de trabajo', corto: 'Trabajo',
      bajada: 'Los autos que tienes entre manos y lo que falta hacer con cada uno.',
      para: 'Para revisar cada auto que llega, anotar lo que le hiciste y buscarle repuestos sin salir de aquí.',
      pasos: ['El auto aparece cuando confirmas su hora.', 'Cuando llega, marca sus fases: tu cliente ve en qué va desde su Garage.', 'Termina el trabajo: queda registrado en su historial.'],
    },
    clientes_taller: {
      nombre: 'Mis clientes', corto: 'Clientes',
      bajada: 'Las personas que han pedido hora contigo.',
      para: 'Para encontrar a un cliente, ver sus autos y sus visitas anteriores.',
      pasos: ['Busca por nombre, teléfono o auto.', 'Toca «Ver sus citas» para revisar sus visitas.', 'Llámalo o escríbele si hace tiempo que no viene.'],
    },
    invitar_compradores: {
      nombre: 'Invitar clientes', corto: 'Invitar',
      bajada: 'Comparte tu enlace o tu código QR con quienes ya te conocen.',
      para: 'Para traer a tus clientes a RepuesTop. Cada persona que crea su cuenta con tu código suma para tu premio.',
      pasos: ['Comparte tu enlace o muestra el código QR.', 'La persona crea su cuenta con tu código.', 'Aquí ves cuántos llevas y cuánto falta para tu premio.'],
    },
    diagnostico: {
      nombre: 'Mi plan', bajada: 'Tu plan, hasta cuándo dura y tus pagos.',
      para: 'Para aparecer en el buscador de talleres y recibir citas en línea.',
      pasos: ['Elige el plan que te sirve.', 'Actívalo con tu tarjeta.', 'Puedes cambiarlo o cancelarlo aquí.'],
    },
  },

  seller: {
    ...AUTOS_QUE_SIGO,
    resumen: {
      nombre: 'Resumen', bajada: 'Lo que tienes para hoy en tu tienda.',
      para: 'Es la portada de tu tienda: lo que necesita algo de ti va primero.',
      pasos: ['Arriba ves lo pendiente.', 'Toca una tarjeta para resolverlo.', 'El menú te lleva a todo lo demás.'],
    },
    pedidos: {
      nombre: 'Pedidos recibidos', corto: 'Pedidos',
      bajada: 'Lo que te compraron y en qué va cada venta.',
      para: 'Para preparar y entregar tus ventas, una por una.',
      pasos: ['Revisa que tienes el repuesto y confirma el pedido con su boleta.', 'Envíalo, o avisa que está listo para retirar.', 'El comprador marca que lo recibió.', 'Termina la venta y retira tu dinero.'],
      palabras: ['boleta', 'neto', 'pin', 'seguimiento', 'reclamo'],
    },
    productos: {
      nombre: 'Mis repuestos', corto: 'Repuestos',
      bajada: 'Todo lo que tienes a la venta.',
      para: 'Para publicar repuestos, cambiar precios y cuidar que no se te acaben.',
      pasos: ['Publica con foto, precio y unidades.', 'Di para qué autos sirve: así te encuentran.', 'Si no lo tienes por un tiempo, páusalo.'],
      palabras: ['stock', 'compatible', 'oem', 'sku'],
    },
    cotizaciones: {
      nombre: 'Cotizaciones de clientes', corto: 'Cotizaciones',
      bajada: 'Clientes que te preguntan un precio.',
      para: 'Para responder precios. Quien responde primero suele quedarse con la venta.',
      pasos: ['Lee qué repuesto busca y para qué auto.', 'Responde con precio, unidades y entrega.', 'Si el cliente acepta, paga y te llega el pedido.'],
      palabras: ['cotizacion', 'patente', 'chasis', 'compatible'],
    },
    buscan: {
      nombre: 'Atender encargos', corto: 'Encargos',
      bajada: 'Personas que buscan un repuesto ahora mismo.',
      para: 'Para vender algo que alguien ya está buscando, aunque no lo tengas publicado.',
      pasos: ['Elige un encargo que puedas cumplir.', 'Manda tu oferta con precio y fecha de entrega.', 'Si la aceptan y pagan, te llega el pedido.'],
      palabras: ['encargo', 'oferta', 'oem'],
    },
    gestion_subastas: {
      nombre: 'Mis ofertas a encargos', corto: 'Mis ofertas',
      bajada: 'Las ofertas que mandaste y qué pasó con cada una.',
      para: 'Para saber qué ofertas siguen en pie, cuáles ganaste y cuáles no.',
      pasos: ['Mandas tu oferta en «Atender encargos».', 'El cliente compara y elige.', 'Si gana la tuya y paga, queda en «Pedidos recibidos».'],
      palabras: ['encargo', 'oferta'],
    },
    preguntas_productos: {
      nombre: 'Preguntas de clientes', corto: 'Preguntas',
      bajada: 'Dudas que dejaron en tus repuestos.',
      para: 'Para resolver dudas antes de la compra. Tu respuesta la ven todos los que miran ese repuesto.',
      pasos: ['Lee la pregunta y mira de qué repuesto es.', 'Responde corto y claro.', 'La respuesta queda publicada en el repuesto.'],
    },
    chats_compradores: {
      nombre: 'Chats con clientes', corto: 'Chats',
      bajada: 'Conversa con quienes ya te compraron.',
      para: 'Para resolver con el cliente algo de una venta. Si hay un reclamo, también se conversa aquí.',
      pasos: ['Elige la venta de la que quieres hablar.', 'Escribe o manda una foto.', 'Si no llegan a un acuerdo, RepuesTop puede revisar el caso.'],
      palabras: ['mediacion', 'reclamo'],
    },
    tienda_datos: { nombre: 'Mi tienda: datos y diseño' },
    retiros: {
      nombre: 'Retirar dinero', corto: 'Retirar',
      bajada: 'Lo que ganaste y cuándo lo recibes.',
      para: 'Para pasar a tu banco el dinero de tus ventas. Los depósitos se hacen los jueves.',
      pasos: ['Termina tus ventas: así entran a esta cuenta.', 'Espera los días que la ley da para arrepentirse.', 'Pide el depósito de lo que ya puedes retirar.', 'Lo recibes en tu cuenta un jueves.'],
      palabras: ['porLiberar', 'neto'],
    },
    mi_plan: {
      nombre: 'Mi plan', bajada: 'Tu plan, tu próximo cobro y tus pagos.',
      para: 'Para que tu tienda se vea en RepuesTop.',
      pasos: ['Elige el plan que te sirve.', 'Actívalo con tu tarjeta.', 'Puedes cambiarlo o cancelarlo aquí.'],
    },
    ayuda_carga: {
      nombre: 'Ayuda para publicar', corto: 'Ayuda',
      bajada: 'Una persona de RepuesTop publica tus repuestos contigo.',
      para: 'Para que alguien de nuestro equipo te ayude a subir tu catálogo. Solo entra si tú lo autorizas.',
      pasos: ['Autorizas el acceso.', 'Nuestra persona publica tus repuestos.', 'Puedes cortar el acceso cuando quieras.'],
    },
    configuracion: {
      nombre: 'Configuración', bajada: 'Envíos, banco, documentos y tu cuenta.',
      para: 'Para dejar lista tu tienda: cada cuadro es una cosa distinta.',
      pasos: ['Empieza por los que dicen que falta algo.', 'Guarda y vuelve al tablero.'],
    },
    planes: PLANES,
    favoritos: FAVORITOS,
    consultas: SOPORTE,
    feedback: OPINION,
  },
};

export const perfilDeRol = (rol) => (rol === 'SELLER' ? 'seller' : rol === 'WORKSHOP' ? 'workshop' : 'buyer');

/** La cuenta de automotora es de comprador, con su expediente. Con el interruptor apagado sigue siendo comprador. */
export const perfilDeCuenta = (rol, usuario) => {
  const perfil = perfilDeRol(rol);
  return perfil === 'buyer' && usuario?.dealerId && COMUNIDAD_ACTIVA ? 'dealer' : perfil;
};

export const guiaDe = (perfil, vista) => GUIAS[perfil]?.[vista] || GUIAS.buyer[vista] || GUIAS.seller[vista] || null;

/** El mismo nombre en el menú, en el celular y en el título de la vista. */
export const nombreVista = (perfil, vista) => guiaDe(perfil, vista)?.nombre || '';
export const nombreCorto = (perfil, vista) => guiaDe(perfil, vista)?.corto || nombreVista(perfil, vista);
