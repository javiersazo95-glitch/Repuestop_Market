import { describe, expect, it } from 'vitest';
import { leerMensaje } from './reproductor';

const dice = (m, largo) => leerMensaje(JSON.stringify(m), largo);

describe('lo que dice el reproductor de YouTube', () => {
  it('recuerda la duración, que llega una sola vez', () => {
    const primero = dice({ event: 'initialDelivery', info: { duration: 20, currentTime: 0 } });
    expect(primero).toMatchObject({ largo: 20, avance: 0 });
    expect(dice({ event: 'infoDelivery', info: { currentTime: 5 } }, primero.largo)).toMatchObject({ largo: 20, avance: 0.25 });
  });
  it('sabe cuándo terminó, por cualquiera de las dos vías', () => {
    expect(dice({ event: 'onStateChange', info: 0 }).termino).toBe(true);
    expect(dice({ event: 'infoDelivery', info: { playerState: 0 } }).termino).toBe(true);
    expect(dice({ event: 'infoDelivery', info: { playerState: 1 } }).termino).toBe(false);
    expect(dice({ event: 'onReady' }).termino).toBe(false);
  });
  it('avisa si el video ya no está y no se cae con otros mensajes', () => {
    expect(dice({ event: 'onError', info: 150 }).falla).toBe(true);
    expect(leerMensaje('hola')).toBeNull();
    expect(leerMensaje('null')).toBeNull();
  });
});
