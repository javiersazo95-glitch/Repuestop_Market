import React from 'react';
import { ArrowDown } from 'lucide-react';
import { REPUESTIN_SALUDA, SALUDOS } from '../../data/repuestinPlanes';

/** Portada: el azul en diagonal sobre la escena. Repuestín atiende entre el fondo y el mesón, que van en capas; o sobre una `foto`. */
export default function PlanesPortada({ perfil, vista, cta, onCta }) {
  return (
    <header className={`pl-portada is-${perfil.clave}`}>
      {vista.foto ? (
        <div className="pl-escena"><img className="pl-escena-capa es-foto" src={vista.foto} alt={vista.fotoAlt} /><img className="pl-escena-repuestin" src={REPUESTIN_SALUDA} width="658" height="693" alt="" /></div>
      ) : (
      <div className="pl-escena">
        <img className="pl-escena-capa" src={`/planes/${vista.escena}-fondo.svg`} alt="" />
        <img className="pl-escena-repuestin" src={REPUESTIN_SALUDA} width="658" height="693" alt={vista.escenaAlt} />
        <img className="pl-escena-capa" src={`/planes/${vista.escena}-frente.svg`} alt="" />
      </div>
      )}
      <span className="pl-portada-franja" aria-hidden="true" />
      <div className="pl-globo is-portada"><small>Repuestín</small><p>{perfil.saludo || SALUDOS[perfil.clave]}</p></div>
      <div className="pl-ancho">
        <div className="pl-portada-texto">
          <h1>{perfil.titulo} <em>{perfil.tituloFuerte}</em></h1>
          <i aria-hidden="true" />
          <p>{perfil.subtitulo}</p>
          <div className="pl-acciones">
            <a className="pl-boton" href="#planes">Ver planes <ArrowDown size={19} aria-hidden="true" /></a>
            {onCta && <button type="button" className="pl-boton is-vidrio" onClick={onCta}>{cta}</button>}
          </div>
        </div>
      </div>
    </header>
  );
}
