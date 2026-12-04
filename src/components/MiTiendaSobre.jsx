import React from 'react';
import SearchableDropdown from './SearchableDropdown';
import MiTiendaHorario from './MiTiendaHorario';

const MAX_DESCRIPCION = 500;
// Desde el año en curso hacia atrás; 1900 es el mínimo que acepta el servidor.
const ANIO_ACTUAL = new Date().getFullYear();
const ANIOS = [
  { value: '', label: 'Sin indicar' },
  ...Array.from({ length: ANIO_ACTUAL - 1899 }, (_, i) => ({ value: String(ANIO_ACTUAL - i), label: String(ANIO_ACTUAL - i) })),
];

/** «Sobre la tienda» en el editor: lo que se publica con «Guardar cambios». */
export default function MiTiendaSobre({ datos, campos, onCampo }) {
  const { descripcion, anioInicio, horario, atributos } = campos;
  const lleno = atributos.length >= datos.maximoAtributos;

  const alternar = (valor) => {
    if (atributos.includes(valor)) onCampo('atributos', atributos.filter((x) => x !== valor));
    else if (!lleno) onCampo('atributos', [...atributos, valor]);
  };

  return (
    <section className="pt-bloque">
      <h3>Sobre la tienda</h3>
      <p>Cuéntale al comprador quién eres. Lo que dejes vacío no se muestra. Sin teléfonos, correos ni direcciones web.</p>

      <label className="pt-campo">
        Tu historia
        <textarea rows={4} maxLength={MAX_DESCRIPCION} value={descripcion} onChange={(e) => onCampo('descripcion', e.target.value)}
          placeholder="Qué vendes, para qué vehículos y qué te distingue" />
        <span className="pt-contador">{descripcion.length}/{MAX_DESCRIPCION}</span>
      </label>

      <div className="pt-fila">
        <div className="pt-campo corto">
          En el rubro desde
          <SearchableDropdown value={anioInicio} options={ANIOS} placeholder="Elige el año"
            onChange={(valor) => onCampo('anioInicio', String(valor))} />
        </div>
        <MiTiendaHorario horario={horario} guardado={datos.horario || ''} onChange={(valor) => onCampo('horario', valor)} />
      </div>

      <div className="pt-campo">
        Destaca hasta {datos.maximoAtributos} ({atributos.length} de {datos.maximoAtributos})
        <small className="pt-dato">Los compradores lo ven en tu tienda: marca solo lo que cumples.</small>
        <div className="pt-colores" role="group" aria-label="Atributos de la tienda">
          {datos.atributosDisponibles.map((opcion) => (
            <button key={opcion.valor} type="button" className="pt-color" aria-pressed={atributos.includes(opcion.valor)}
              disabled={lleno && !atributos.includes(opcion.valor)} onClick={() => alternar(opcion.valor)}>
              {opcion.etiqueta}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
