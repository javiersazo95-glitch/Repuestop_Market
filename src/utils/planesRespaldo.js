/**
 * La copia de los planes y permisos del 31-dic-2026, para cuando no hay conexión: los mismos datos de las migraciones
 * (`V2026123101` a `V2026123104` del mono-repo). Lo que rige lo dice el servidor (`planesServidor`).
 */
export const PERMISO_COMISION = 'comision.porcentaje';
export const PERMISO_REPUESTOS = 'productos.max';
export const SIN_LIMITE = 'SIN_LIMITE';

const permisosDe = (perfil, filas) => filas.map(([orden, clave, nombre, descripcion, animacion]) => ({ perfil, clave, nombre, descripcion, animacion, orden }));

const TIENDA = permisosDe('TIENDA', [
  [10, PERMISO_COMISION, 'Comisión por venta', 'Lo que cobra RepuesTop solo cuando vendes, más IVA. El cargo de la pasarela de pago va aparte.', 'comision'],
  [20, PERMISO_REPUESTOS, 'Repuestos publicados', 'Cuántos repuestos con stock puedes tener a la vista. Los agotados y pausados no cuentan.', 'repuestos'],
  [30, 'panel.acceso', 'Panel del vendedor', 'Entra desde el computador a cargar y ordenar tu inventario completo.', 'panel'],
  [40, 'perfil.editar', 'Editar el perfil de tu tienda', 'Cambia tu portada, tus fotos, tu descripción y lo que destacas en tu página.', 'perfil'],
  [50, 'encargos.ofertar', 'Ofertar en encargos', 'Envía tu oferta cuando un comprador encarga un repuesto que no encontró.', 'encargos'],
  [60, 'retiros.dias_minimos', 'Retiro de tu dinero', 'Cada cuántos días puedes pedir el pago de tus ventas. Los depósitos salen los jueves.', 'retiros'],
  [70, 'promocionados.max', 'Repuestos destacados', 'Cuántos repuestos puedes promocionar a la vez para que salgan primero en las búsquedas.', 'destacados'],
  [80, 'cotizaciones.usar', 'Modo cotizar', 'Publica repuestos sin precio y envía cotizaciones a quienes te preguntan.', 'cotizar'],
  [90, 'repuestin.configurar', 'Configurar Repuestín', 'Dile a Repuestín en qué marcas y repuestos te especializas.', 'configurar'],
  [100, 'repuestin.recomendado', 'Repuestín te recomienda', 'Repuestín sugiere tu tienda a los compradores que buscan lo que vendes.', 'recomendado'],
  [110, 'repuestin.prioridad', 'Primero en Repuestín', 'Entre las tiendas que sirven, Repuestín muestra primero la tuya.', 'recomendado'],
  [120, 'carga.asistida', 'Ayuda con la carga', 'Pide a soporte que te ayude a subir tus repuestos.', 'carga'],
  [130, 'garage.clientes', 'Garage de tus clientes', 'Con permiso del dueño, revisa los datos de su auto para vender la pieza correcta.', 'garage'],
  [140, 'promociones.max', 'Promociones a la vez', 'Cuántas promociones con precio rebajado puedes tener activas en tu perfil.', 'promociones'],
  [150, 'promociones.productos_max', 'Repuestos por promoción', 'Cuántos repuestos puedes sumar a cada promoción.', 'promociones'],
  [160, 'atencion.prioritaria', 'Soporte prioritario', 'Tus consultas a soporte se atienden primero.', 'soporte'],
]);

const TALLER = permisosDe('TALLER', [
  [10, 'citas.max_mes', 'Citas al mes', 'Cuántas citas nuevas puedes confirmar cada mes desde RepuesTop.', 'citas'],
  [20, 'garage.clientes', 'Garage del cliente', 'Con permiso del dueño, revisa el historial de su auto y deja registrado tu trabajo.', 'garage-taller'],
  [30, 'espacio.trabajo', 'Espacio de trabajo', 'Sigue cada auto por etapas, y tu cliente ve el avance desde su teléfono.', 'espacio'],
  [40, 'contacto.telefono', 'Teléfono en tu perfil', 'Muestra tu teléfono para que te llamen directo. Tu correo se ve siempre.', 'contacto'],
  [50, 'contacto.whatsapp', 'WhatsApp en tu perfil', 'Muestra un botón para que te escriban por WhatsApp.', 'contacto'],
  [60, 'diagnosticos.registrar', 'Registrar diagnósticos', 'Responde con tu diagnóstico las fallas que publican los conductores. Comentar es gratis.', 'diagnostico'],
  [70, 'sugerido.prioridad', 'Primero para instalar', 'Cuando alguien compra un repuesto, tu taller sale primero entre los que se lo instalan.', 'sugerido'],
  [80, 'atencion.prioritaria', 'Soporte prioritario', 'Tus consultas a soporte se atienden primero.', 'soporte'],
  [90, 'servicios.max', 'Servicios publicados', 'Cuántos servicios puedes mostrar, con su precio y lo que incluyen.', 'servicios'],
  [100, 'fotos.max', 'Fotos de tu taller', 'Cuántas fotos puedes mostrar en tu perfil.', 'perfil-taller'],
  [110, 'servicios.destacados', 'Servicios destacados', 'Elige cuáles de tus servicios van primero en tu perfil.', 'servicios'],
  [120, 'pagina.banner', 'Tu portada propia', 'Pon tu propia imagen de portada en el perfil.', 'perfil-taller'],
  [130, 'pagina.color_aviso', 'Color y aviso', 'Elige el color de tu perfil y deja un aviso para tus clientes.', 'perfil-taller'],
  [140, 'recordatorios.mantencion', 'Recordatorios de mantención', 'Le avisamos a tu cliente cuando le toca volver, a nombre de tu taller.', 'citas'],
  [150, 'portada.destacada', 'En la portada de RepuesTop', 'Tu taller se turna con otros en el inicio de la app y la web.', 'perfil-taller'],
]);

const AUTOMOTORA = permisosDe('AUTOMOTORA', [
  [10, 'autos.max', 'Autos publicados', 'Cuántos autos puedes tener a la venta a la vez. Los pausados y vendidos no cuentan.', 'publicaciones'],
  [20, 'flota.max', 'Vehículos en tu flota', 'Cuántos autos puedes guardar con sus papeles y mantenciones, publicados o no.', 'flota'],
  [30, 'informes.mes', 'Informes al mes', 'Revisa multas, robo y revisión técnica de un auto antes de comprarlo.', 'informes'],
  [40, 'garage.consultas_mes', 'Consultas a Garage al mes', 'Mira las mantenciones y el kilometraje de un auto en venta. Volver a ver el mismo auto en el mes no descuenta.', 'consultas'],
]);

const GARAGE = permisosDe('GARAGE', [
  [10, 'garage.acceso', 'Mi Garage', 'Guarda tu auto con sus mantenciones, documentos y compras, y recibe avisos a tiempo.', 'mi-garage'],
  [20, 'vehiculos.max', 'Autos en tu Garage', 'Cuántos autos puedes tener activos en tu Garage.', 'autos'],
  [30, 'venta.avisos', 'Vender tu auto', 'Cuántos autos puedes publicar a la venta, con su historial a la vista.', 'vender'],
  [40, 'avisos.multas_robo', 'Avisos de multas y robo', 'Te avisamos si tu auto tiene una multa nueva o un encargo por robo.', 'multas'],
  [50, 'valor.estimado', 'Valor de tu auto', 'Cuánto vale hoy según autos parecidos a la venta.', 'valor'],
  [60, 'viajes.mes', 'Viajes guiados al mes', 'Planifica tu ruta con peajes, bencina y paradas, y Repuestín te acompaña.', 'viajes'],
  [70, 'viajes.km_mes', 'Kilómetros guiados al mes', 'Cuántos kilómetros suman tus viajes guiados cada mes.', 'viajes'],
  [80, 'repuestin.mes', 'Consultas a Repuestín al mes', 'Pregúntale por tu auto: responde con sus datos y sus mantenciones.', 'repuestin'],
  [90, 'informes.autos_mes', 'Autos nuevos revisados al mes', 'Cuántos autos que agregas revisamos cada mes en registros oficiales.', 'informes'],
  [100, 'informes.mes', 'Informes de otros autos al mes', 'Revisa multas, robo y revisión técnica de un auto antes de comprarlo.', 'informes'],
]);

export const PERMISOS_RESPALDO = [...TIENDA, ...TALLER, ...AUTOMOTORA, ...GARAGE];

/** Los planes de un perfil; los valores van en el orden de sus permisos. */
const planesDe = (permisos, planes) => planes.map(([codigo, nombre, descripcion, mensualidad, valores, mas]) => ({
  codigo, nombre, descripcion, perfil: permisos[0].perfil, mensualidad, disponible: true, ...mas,
  beneficios: Object.fromEntries(permisos.map((x, i) => [x.clave, valores[i]])),
}));
const INGRESO = { implementacion: 50000, mesesGratis: 1 };
/** Lo que traen todos los planes de taller: servicios, fotos, destacados, portada, color, recordatorios e inicio. */
const PERFIL_TALLER = ['30', '12', '3', 'SI', 'SI', 'SI', 'SI'];

export const PLANES_RESPALDO = [
  ...planesDe(TIENDA, [
    ['GRATIS', 'Gratis', 'Para probar RepuesTop: publica y vende tus primeros repuestos sin pagar mensualidad.', 0,
      ['7', '50', 'NO', 'NO', 'NO', '30', '0', 'NO', 'NO', 'NO', '0', 'NO', 'NO', '0', '0', 'NO'], { implementacion: 0, mesesGratis: 0 }],
    ['BASICO', 'Básico', 'Hasta 500 repuestos, tu perfil propio y ofertas en los encargos.', 9990,
      ['7', '500', 'SI', 'SI', 'SI', '14', '2', 'NO', 'NO', 'NO', '0', 'NO', 'NO', '0', '0', 'NO'], INGRESO],
    ['MEDIO', 'Medio', 'Cotizaciones, Repuestín te recomienda y ayuda con la carga. Hasta 20.000 repuestos.', 49990,
      ['5', '20000', 'SI', 'SI', 'SI', '7', '5', 'SI', 'SI', 'SI', '1', 'SI', 'SI', '1', '10', 'NO'], INGRESO],
    ['AVANZADO', 'Avanzado', 'Sin límite de repuestos ni promociones, y primero en Repuestín.', 99990,
      ['3', SIN_LIMITE, 'SI', 'SI', 'SI', '7', '10', 'SI', 'SI', 'SI', '2', 'SI', 'SI', SIN_LIMITE, SIN_LIMITE, 'SI'], INGRESO],
  ]),
  ...planesDe(TALLER, [
    ['TALLER_GRATIS', 'Gratis', 'Tu taller en el directorio, con tus servicios, fotos y opiniones. Te escriben por correo.', 0,
      ['0', 'NO', 'NO', 'NO', 'NO', 'NO', '0', 'NO', ...PERFIL_TALLER]],
    ['TALLER_BASICO', 'Básico', 'Recibe citas, organiza el trabajo del día y registra lo que haces en el Garage de tu cliente.', 14990,
      ['20', 'SI', 'SI', 'SI', 'NO', 'NO', '0', 'NO', ...PERFIL_TALLER]],
    ['TALLER_MEDIO', 'Medio', 'Más citas, WhatsApp en tu perfil y tus diagnósticos en las fallas que publican los conductores.', 49990,
      ['35', 'SI', 'SI', 'SI', 'SI', 'SI', '0', 'NO', ...PERFIL_TALLER]],
    ['TALLER_AVANZADO', 'Avanzado', 'Citas sin límite, soporte prioritario y primero cuando un comprador busca quién le instale.', 99990,
      [SIN_LIMITE, 'SI', 'SI', 'SI', 'SI', 'SI', '2', 'SI', ...PERFIL_TALLER]],
  ]),
  ...planesDe(AUTOMOTORA, [
    ['AUTOMOTORA_GRATIS', 'Gratis', 'Tu perfil de automotora, un auto a la venta y las ofertas de los interesados.', 0, ['1', '3', '1', '0']],
    ['AUTOMOTORA_BASICO', 'Básico', 'Para una automotora que parte: publica, revisa informes y consulta Garages.', 49990, ['10', '15', '8', '8']],
    ['AUTOMOTORA_MEDIO', 'Medio', 'Más autos, más informes y más consultas cada mes.', 99990, ['20', '40', '20', '15']],
    ['AUTOMOTORA_AVANZADO', 'Avanzado', 'Flota, publicaciones y consultas sin límite.', 249990, [SIN_LIMITE, SIN_LIMITE, '50', SIN_LIMITE]],
  ]),
  ...planesDe(GARAGE, [
    ['GARAGE_BASICO', 'Gratis', 'Compra, encarga, cotiza, agenda en talleres, publica fallas y participa en la Comunidad.', 0,
      ['NO', '0', '0', 'NO', 'NO', '0', '0', '0', '0', '0']],
    ['GARAGE_MEDIO', 'Garage', 'Tu auto al día: mantenciones, viajes guiados, multas y su valor. Y puedes venderlo.', 9990,
      ['SI', '2', '2', 'SI', 'SI', '10', '2500', '100', '2', '0']],
    ['GARAGE_AVANZADO', 'Garage Avanzado', 'Para más autos, más viajes y más consultas.', 19990,
      ['SI', '3', '3', 'SI', 'SI', '15', '5000', '300', '3', '1']],
  ]),
];
