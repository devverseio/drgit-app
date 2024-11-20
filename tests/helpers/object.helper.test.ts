/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'vitest';
import { merge } from '../../src/helpers';

describe('merge', () => {
  it('should merge two objects with non-overlapping keys', () => {
    const obj1 = { a: 1 } as any;
    const obj2 = { b: 2 } as any;
    const result = merge(obj1, obj2);

    expect(result).toEqual({ a: 1, b: 2 });
  });

  it('should overwrite values with the same key', () => {
    const obj1 = { a: 1, b: 2 } as any;
    const obj2 = { b: 3, c: 4 } as any;
    const result = merge(obj1, obj2);

    expect(result).toEqual({ a: 1, b: 3, c: 4 });
  });

  it('should recursively merge nested objects', () => {
    const obj1 = { a: { x: 1 }, b: 2 } as any;
    const obj2 = { a: { y: 2 }, c: 3 } as any;
    const result = merge(obj1, obj2);

    expect(result).toEqual({ a: { x: 1, y: 2 }, b: 2, c: 3 });
  });

  it('should handle multiple objects', () => {
    const obj1 = { a: 1 } as any;
    const obj2 = { b: 2 } as any;
    const obj3 = { c: 3 } as any;
    const result = merge(obj1, obj2, obj3);

    expect(result).toEqual({ a: 1, b: 2, c: 3 });
  });

  it('should handle merging multiple objects with overlapping keys', () => {
    const obj1 = { a: 1, b: { x: 1 } } as any;
    const obj2 = { b: { y: 2 }, c: 3 } as any;
    const obj3 = { b: { z: 3 }, d: 4 } as any;
    const result = merge(obj1, obj2, obj3);

    expect(result).toEqual({
      a: 1,
      b: { x: 1, y: 2, z: 3 },
      c: 3,
      d: 4
    });
  });

  it('should return an empty object when no objects are provided', () => {
    const result = merge();

    expect(result).toEqual({});
  });

  it('should handle merging with empty objects', () => {
    const obj1 = {} as any;
    const obj2 = { a: 1 } as any;
    const result = merge(obj1, obj2);

    expect(result).toEqual({ a: 1 });
  });

  it('should not mutate the original objects', () => {
    const obj1 = { a: 1 } as any;
    const obj2 = { b: 2 } as any;
    const copy1 = { ...obj1 };
    const copy2 = { ...obj2 };
    merge(obj1, obj2);

    expect(obj1).toEqual(copy1);
    expect(obj2).toEqual(copy2);
  });

  it('should correctly merge deeply nested objects', () => {
    const obj1 = { a: { b: { c: 1 } } } as any;
    const obj2 = { a: { b: { d: 2 } } } as any;
    const result = merge(obj1, obj2);

    expect(result).toEqual({ a: { b: { c: 1, d: 2 } } });
  });

  it('should overwrite non-object values with objects when necessary', () => {
    const obj1 = { a: 1 } as any;
    const obj2 = { a: { b: 2 } } as any;
    const result = merge(obj1, obj2);

    expect(result).toEqual({ a: { b: 2 } });
  });

  it('should handle arrays by overwriting them', () => {
    const obj1 = { a: [1, 2, 3] } as any;
    const obj2 = { a: [4, 5] } as any;
    const result = merge(obj1, obj2);

    expect(result).toEqual({ a: [4, 5] });
  });
});
