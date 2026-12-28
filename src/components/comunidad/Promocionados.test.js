import { describe, expect, it } from 'vitest';
import { trasPublicacion } from './Promocionados';

describe('negocios promocionados entre las publicaciones', () => {
  const lugares = (total) => Array.from({ length: total }, (_, i) => trasPublicacion(['a', 'b'], i, total));

  it('va uno cada 6 publicaciones', () => {
    const doce = lugares(13);
    expect(doce[5]).toBe('a');
    expect(doce[11]).toBe('b');
    expect(doce.filter(Boolean)).toHaveLength(2);
  });

  it('con menos de 6, quien pagó igual sale al final', () => {
    expect(lugares(3)).toEqual([null, null, 'a']);
    expect(trasPublicacion([], 2, 3)).toBeNull();
  });
});
