import React from 'react';
import {
  Award, BadgeCheck, CalendarCheck, Check, CircleDollarSign, Factory, FileText, PackageSearch, RefreshCcw, ShieldCheck, Store, Truck, Wrench,
} from 'lucide-react';

// El mantenedor puede sumar opciones: sin icono propio usan el del grupo.
const ICONOS = {
  COMPATIBILIDAD_CONFIRMADA: BadgeCheck, DESPACHO_MISMO_DIA: Truck, RETIRO_MISMO_DIA: Store, REPUESTOS_ORIGINALES: Award,
  ALTERNATIVAS_ECONOMICAS: CircleDollarSign, REPUESTOS_DIFICILES: PackageSearch, PRECIOS_TALLER: Wrench, FACTURA_EMPRESAS: FileText,
  FABRICANTE: Factory, CAMBIO_INCOMPATIBLE: RefreshCcw, CAMBIO_15_DIAS: CalendarCheck, CAMBIO_30_DIAS: CalendarCheck,
};

/** Opciones en tarjetas de un toque, hasta `maximo`. */
export function Opciones({ titulo, ayuda, opciones, elegidas, maximo, Icono, onCambio }) {
  const alternar = (valor) => {
    if (elegidas.includes(valor)) onCambio(elegidas.filter((x) => x !== valor));
    // Con un solo espacio, elegir otra la reemplaza.
    else if (maximo === 1) onCambio([valor]);
    else if (elegidas.length < maximo) onCambio([...elegidas, valor]);
  };
  return (
    <div className="te-grupo" role="group" aria-label={titulo}>
      <h4>{titulo} {maximo > 1 && <small>{elegidas.length} de {maximo}</small>}</h4>
      {ayuda && <p>{ayuda}</p>}
      <div className="te-opciones">
        {opciones.map(({ valor, etiqueta }) => {
          const puesta = elegidas.includes(valor);
          const Propio = ICONOS[valor] || Icono;
          return (
            <button key={valor} type="button" aria-pressed={puesta} onClick={() => alternar(valor)}
              disabled={!puesta && maximo > 1 && elegidas.length >= maximo}>
              <i><Propio size={20} aria-hidden="true" /></i>
              <span>{etiqueta}</span>
              {puesta && <Check className="te-visto" size={16} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Lo que da confianza para comprar: atributos, garantía y cambios. */
export default function EstudioConfianza({ datos, borrador, onCampo }) {
  return (
    <>
      <Opciones titulo="Lo que te distingue" opciones={datos.atributosDisponibles} elegidas={borrador.atributos}
        maximo={datos.maximoAtributos} Icono={BadgeCheck} onCambio={(v) => onCampo('atributos', v)} />
      {datos.garantiasDisponibles?.length > 0 && (
        <Opciones titulo="Garantía de tu tienda" ayuda="Se suma a la garantía legal, que siempre aplica." opciones={datos.garantiasDisponibles}
          elegidas={borrador.garantia ? [borrador.garantia] : []} maximo={1} Icono={ShieldCheck} onCambio={(v) => onCampo('garantia', v[0] || '')} />
      )}
      {datos.cambiosDisponibles?.length > 0 && (
        <Opciones titulo="Cambios que aceptas" ayuda="Aparte de los 10 días de arrepentimiento que ya tiene el comprador." opciones={datos.cambiosDisponibles}
          elegidas={borrador.cambios} maximo={datos.maximoCambios} Icono={RefreshCcw} onCambio={(v) => onCampo('cambios', v)} />
      )}
    </>
  );
}
