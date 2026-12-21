import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ScanSearch } from 'lucide-react';
import { listarRegistros, marcarMantencion } from '../../services/garageApi';
import { saludDePiezas, vehiculoTitulo } from '../../utils/garage/garage';
import { colorPorVida, piezaDe, zonasDelVehiculo } from '../../utils/garage/piezas';
import { saludoRepuestin } from '../../utils/garage/repuestin';
import { Anillo, Aviso, Confeti } from '../vista';
import Auto3D from './Auto3D';
import { AYUDA_INSPECCION_ESCRITORIO } from '../../utils/garage/ayudas';
import { Ayuda, K, MarcoAuto, useAccion, useRefrescar } from './comun';
import { fechaHaceMeses, HojaCambie } from './Hojas';
import { FilaPieza, PanelPieza } from './Pieza';
import { useAcciones, usePermisos } from './useAcciones';

function Escena({ id, detalle }) {
  const [parametros, setParametros] = useSearchParams();
  const { vehiculo, mantenciones } = detalle;
  const zonas = useMemo(() => zonasDelVehiculo(mantenciones), [mantenciones]);
  const pieza = mantenciones.find((m) => m.codigo === parametros.get('pieza')) || null;
  const zona = zonas.find((z) => z.zona.id === (pieza ? piezaDe(pieza.codigo).zona : parametros.get('zona'))) || null;
  const actual = pieza || zona?.principal || null;
  const [cambiando, setCambiando] = useState(null);
  const [fiesta, setFiesta] = useState(null);
  const refrescar = useRefrescar();
  const rapido = useAccion();
  const permisos = usePermisos();
  const { ejecutar, capas } = useAcciones(vehiculo);
  const panel = useRef(null);
  const registros = useQuery({ queryKey: K.de(id, 'registros-0'), queryFn: () => listarRegistros(id, 0) });
  const salud = saludDePiezas(mantenciones);
  const conDato = mantenciones.filter((m) => m.estado !== 'SIN_DATO').length;

  useEffect(() => {
    if (!fiesta) return undefined;
    const fin = setTimeout(() => setFiesta(null), 3500);
    return () => clearTimeout(fin);
  }, [fiesta]);

  const elegir = (cambio) => {
    setParametros(cambio, { replace: true, preventScrollReset: true });
    if (window.innerWidth < 900) setTimeout(() => panel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const celebrar = (m) => { setParametros({ pieza: m.codigo }, { replace: true, preventScrollReset: true }); setFiesta({ clave: Date.now(), nombre: m.nombre }); };
  const responder = (m, meses) => rapido.correr(async () => { refrescar(id, await marcarMantencion(id, m.codigo, { ultimaFecha: fechaHaceMeses(meses) })); celebrar(m); });

  return (
    <div className="ga-inspeccion">
      <div className="ga-inspeccion-auto">
        <Auto3D auto={vehiculo} zonas={zonas} zona={zona?.zona.id} onZona={(z) => elegir({ zona: z })} />
        <div className="ga-inspeccion-resumen">
          <Anillo valor={salud} color={colorPorVida(salud)} tamano={72} etiqueta={salud == null ? 'Salud sin datos' : `Salud ${salud} de 100`} />
          <p><strong>{conDato === mantenciones.length ? 'Conocemos todas sus piezas' : `Conocemos ${conDato} de ${mantenciones.length} piezas`}</strong><span>{conDato === mantenciones.length ? 'Vamos a avisarte antes de que toque cada una.' : 'Toca las que tienen un «?» y cuéntanos cuándo se cambiaron.'}</span></p>
          {fiesta && <span className="ga-celebra" role="status">¡Listo! {fiesta.nombre} quedó anotada</span>}
        </div>
      </div>
      <div className="ga-inspeccion-lado" ref={panel}>
        {rapido.error && <Aviso tono="rojo">{rapido.error}</Aviso>}
        {zona && zona.mantenciones.length > 1 && (
          <div className="ga-zona-piezas"><h3>{zona.zona.nombre}</h3>{zona.mantenciones.map((m) => <FilaPieza key={m.codigo} pieza={m} elegida={actual?.codigo === m.codigo} onElegir={() => elegir({ pieza: m.codigo })} />)}</div>
        )}
        {actual ? <PanelPieza key={actual.codigo} id={id} pieza={actual} registros={registros.data} acciones={ejecutar} permisos={permisos} ocupado={rapido.ocupado} onCambie={setCambiando} onRapido={responder} /> : (
          <div className="ga-zona-piezas"><h3>Elige una zona del auto</h3>
            {zonas.map((z) => z.principal && <FilaPieza key={z.zona.id} pieza={z.principal} onElegir={() => elegir({ zona: z.zona.id })} />)}</div>
        )}
      </div>
      {cambiando && <HojaCambie id={id} pieza={cambiando} onCerrar={() => setCambiando(null)} onListo={celebrar} />}
      <Confeti clave={fiesta?.clave} />
      {capas}
    </div>
  );
}

export default function Inspeccion({ id }) {
  return (
    <MarcoAuto id={id} vista="inspeccion" icono={ScanSearch} titulo="Inspecciona tu auto" bajada={({ vehiculo }) => `Gira tu ${vehiculoTitulo(vehiculo)} y toca una zona para ver cómo está.`}
      accion={<Ayuda seccion="inspeccion_completa" titulo="Inspección del auto" parrafos={AYUDA_INSPECCION_ESCRITORIO} />}
      consejo={({ vehiculo, mantenciones }) => ({ texto: saludoRepuestin(vehiculo, mantenciones) })}>
      {(detalle) => <Escena id={id} detalle={detalle} />}
    </MarcoAuto>
  );
}
