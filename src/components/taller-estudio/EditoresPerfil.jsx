import React, { useRef, useState } from 'react';
import { BadgeCheck, ImageUp, LayoutTemplate, Loader2, ShieldCheck, Trash2, Wrench } from 'lucide-react';
import { selectTallerCoverTemplate, updateMiTallerPerfil, uploadTallerPhotos } from '../../services/talleresStorage';
import { quitarBannerTallerApi, subirBannerTallerApi } from '../../services/workshopApi';
import { tallerCoverPosition } from '../../services/adapters';
import { useContador, usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { abrirCandado } from '../../utils/permisosTienda';
import ConfirmDialog from '../ConfirmDialog';
import MiTiendaBanner from '../MiTiendaBanner';
import Candado from '../planes/Candado';
import Contador from '../planes/Contador';
import TallerCoverModal from '../talleres/TallerCoverModal';
import ErrorDeCampo from '../ErrorDeCampo';
import { Opciones } from '../tienda-estudio/EstudioConfianza';

// Los topes de `TallerInfoDTOs.Request`.
const MAX_DESCRIPCION = 400;
const MAX_EQUIPAMIENTO = 10;
const COMIENZOS = ['Somos un taller familiar con ', 'Nos especializamos en ', 'Antes de cada trabajo entregamos ', 'Atendemos las marcas '];
const AVISOS = ['Este sábado atendemos hasta las 14:00', 'Revisión de frenos gratis esta semana', 'Cerrado por vacaciones del 1 al 15 de febrero'];

/** Lo que el plan del taller no incluye: abre los planes que lo traen. */
export function DesdePlan({ clave }) {
  return <button type="button" className="tt-cerrado" onClick={() => abrirCandado(clave)}><span>No está en tu plan</span><Candado clave={clave} /></button>;
}

const comoOpciones = (lista) => (lista || []).map((texto) => ({ valor: texto, etiqueta: texto }));

/** «Portada»: solo las oficiales de taller. `onTaller` recibe el perfil ya guardado. */
export function EditorPortada({ taller, onTaller }) {
  const [abierta, setAbierta] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const elegir = async (id) => {
    setGuardando(true);
    setError('');
    try {
      onTaller(await selectTallerCoverTemplate(id), '¡Qué buena portada! Ya se ve en tu perfil.');
      setAbierta(false);
    } catch (err) {
      setError(err?.message || 'No pudimos guardar la portada.');
    }
    setGuardando(false);
  };

  return (
    <>
      <div className="te-portada"><img src={taller.cover} alt="Portada actual de tu taller" style={{ objectPosition: tallerCoverPosition(taller.cover) }} /></div>
      <div className="te-tarjetones">
        <button type="button" onClick={() => setAbierta(true)}>
          <i><LayoutTemplate size={22} aria-hidden="true" /></i><strong>Elegir otra portada</strong><small>Portadas listas de RepuesTop</small>
        </button>
      </div>
      {abierta && <TallerCoverModal currentCover={taller.cover} saving={guardando} error={error} onClose={() => setAbierta(false)} onSave={elegir} />}
    </>
  );
}

/** «Fotos»: cada una se publica al subirla. */
export function EditorFotos({ taller, maximo, onTaller }) {
  const archivoRef = useRef(null);
  const [ocupado, setOcupado] = useState(false);
  const [porQuitar, setPorQuitar] = useState(null);
  const [error, setError] = useState('');
  const { photos: fotos } = taller;
  const { conCupo } = usePermisosCuenta();
  const cupo = useContador('fotos.max');

  const ejecutar = async (accion, mensaje) => {
    setOcupado(true);
    setError('');
    try {
      onTaller(await accion());
    } catch (err) {
      setError(err?.message || mensaje);
    }
    setOcupado(false);
  };

  const subir = (evento) => {
    const archivos = Array.from(evento.target.files || []).slice(0, maximo - fotos.length);
    evento.target.value = '';
    if (!archivos.length) return;
    ejecutar(async () => updateMiTallerPerfil({ photos: [...fotos, ...await uploadTallerPhotos(archivos)] }), 'No pudimos subir la foto.');
  };

  const quitar = async () => {
    await ejecutar(() => updateMiTallerPerfil({ photos: fotos.filter((url) => url !== porQuitar) }), 'No pudimos quitar la foto.');
    setPorQuitar(null);
  };

  return (
    <div className="pt-campo">
      <Contador clave="fotos.max" chico />
      {fotos.length > maximo ? `Tienes ${fotos.length} fotos: tu plan muestra ${maximo}` : !cupo && `${fotos.length} de ${maximo} fotos`}
      <input ref={archivoRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={subir} />
      <ul className="pt-fotos">
        {fotos.map((url, posicion) => (
          <li key={url}>
            <img src={url} alt={`Foto ${posicion + 1} de tu taller`} loading="lazy" />
            <button type="button" onClick={() => setPorQuitar(url)} disabled={ocupado} aria-label={`Quitar foto ${posicion + 1}`}><Trash2 size={16} /></button>
          </li>
        ))}
        {fotos.length < maximo && (
          <li>
            <button type="button" className="pt-foto-libre" disabled={ocupado}
              onClick={() => conCupo('fotos.max', { titulo: 'Agregar fotos a tu galería', boton: 'Elegir fotos', nota: 'Puedes elegir varias: cada foto usa una.', seguir: () => archivoRef.current?.click() })}>
              {ocupado ? <Loader2 size={20} className="spin" /> : <ImageUp size={20} />} Agregar fotos
            </button>
          </li>
        )}
      </ul>
      {error && <p className="pt-mensaje error" role="alert">{error}</p>}
      <ConfirmDialog isOpen={porQuitar !== null} title="¿Quitar esta foto?" message="Deja de verse en tu perfil. Si la quieres de vuelta tendrás que subirla otra vez."
        confirmLabel="Quitar foto" cancelLabel="Conservar" isBusy={ocupado} onConfirm={quitar} onCancel={() => setPorQuitar(null)} />
    </div>
  );
}

/** «Sobre tu taller»: presentación, experiencia y garantía. Se publican juntas. */
export function EditorSobre({ valores, garantias, onCampos, error = '' }) {
  const textoRef = useRef(null);
  const { descripcion, anios, garantia } = valores;

  const empezar = (frase) => {
    const separador = !descripcion || /\s$/.test(descripcion) ? '' : /[.!?]$/.test(descripcion) ? ' ' : '. ';
    onCampos({ descripcion: (descripcion + separador + frase).slice(0, MAX_DESCRIPCION) });
    textoRef.current?.focus();
  };

  return (
    <>
      <div className="te-chips" role="group" aria-label="Ideas para empezar">
        <span>Empieza con</span>
        {COMIENZOS.map((frase) => <button key={frase} type="button" className="te-chip" onClick={() => empezar(frase)}>{frase.trim()}…</button>)}
      </div>
      <label className="pt-campo">
        Presentación
        <textarea ref={textoRef} rows={5} maxLength={MAX_DESCRIPCION} value={descripcion} onChange={(e) => onCampos({ descripcion: e.target.value })}
          placeholder="Quién eres, en qué te especializas y cómo trabajas" />
        <span className="pt-contador">{descripcion.length}/{MAX_DESCRIPCION}</span>
      </label>
      <ErrorDeCampo texto={error} />
      <label className="pt-campo tt-anios">
        Años de experiencia
        <input type="text" inputMode="numeric" maxLength={2} placeholder="10" value={anios} onChange={(e) => onCampos({ anios: e.target.value.replace(/\D/g, '') })} />
      </label>
      <Opciones titulo="Garantía de tus trabajos" opciones={comoOpciones(garantias)} elegidas={garantia ? [garantia] : []} maximo={1} Icono={ShieldCheck}
        onCambio={([valor = '']) => onCampos({ garantia: valor })} />
    </>
  );
}

/** «Lo que te distingue»: los atributos del perfil y el equipamiento. */
export function EditorDistingue({ valores, vitrina, equipos, onCampos, error = '' }) {
  return (
    <>
      <Opciones titulo="Por qué elegirte" opciones={vitrina.atributosDisponibles} elegidas={valores.atributos} maximo={vitrina.maximoAtributos}
        Icono={BadgeCheck} onCambio={(atributos) => onCampos({ atributos })} />
      <Opciones titulo="Equipamiento" opciones={comoOpciones(equipos)} elegidas={valores.equipamiento} maximo={MAX_EQUIPAMIENTO}
        Icono={Wrench} onCambio={(equipamiento) => onCampos({ equipamiento })} />
      <ErrorDeCampo texto={error} />
    </>
  );
}

/** «Aviso y promociones»: la cinta en movimiento (se guarda con lo demás) y el banner (al momento). */
export function EditorAviso({ valores, vitrina, onCampos, onVitrina }) {
  const cinta = valores.aviso.trim() || 'Tu aviso pasará por aquí';
  return (
    <>
      {vitrina.avisoPermitido === false ? <div className="tt-desde"><h4>Aviso</h4><DesdePlan clave="pagina.color_aviso" /></div> : (
        <>
          <div className={`te-cinta ${valores.aviso.trim() ? '' : 'is-vacia'}`} aria-hidden="true"><p><span>{cinta}</span><span>{cinta}</span></p></div>
          <label className="pt-campo">
            Escribe tu aviso
            <textarea rows={3} maxLength={vitrina.maximoAviso} value={valores.aviso} onChange={(e) => onCampos({ aviso: e.target.value })} placeholder={AVISOS[0]} />
            <span className="pt-contador">{valores.aviso.length}/{vitrina.maximoAviso}</span>
          </label>
          <div className="te-chips" role="group" aria-label="Avisos de ejemplo">
            <span>O parte de un ejemplo</span>
            {AVISOS.map((texto) => <button key={texto} type="button" className="te-chip" onClick={() => onCampos({ aviso: texto })}>{texto}</button>)}
          </div>
        </>
      )}
      <div className="te-grupo">
        {vitrina.bannerPermitido
          ? <MiTiendaBanner titulo="Banner de promociones" url={vitrina.banner} hasta={vitrina.bannerHasta} subirApi={subirBannerTallerApi} quitarApi={quitarBannerTallerApi} onCambio={onVitrina} />
          : <><h4>Banner de promociones</h4><DesdePlan clave="pagina.banner" /></>}
      </div>
    </>
  );
}
