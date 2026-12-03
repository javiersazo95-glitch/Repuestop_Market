import React from 'react';
import '../styles/activar-tienda.css';

/**
 * Pantalla simple del plan (confirmaciones, estados y el año sin mensualidad): cabecera azul, cuerpo
 * blanco y las acciones en una franja al pie, igual que «Mi plan», la revisión y la activación.
 */
export default function PlanVista({ tienda, titulo, estado, children, pie }) {
  return (
    <main className="at-pagina">
      <section className="at-rev">
        <header className="at-rev-cabecera">
          {tienda && <p className="at-rev-tienda">{tienda}</p>}
          <h1>{titulo}</h1>
          {estado && <p role="status">{estado}</p>}
        </header>
        {children && <div className="at-vista-cuerpo">{children}</div>}
        {pie && <footer className="at-act-pie">{pie}</footer>}
      </section>
    </main>
  );
}
