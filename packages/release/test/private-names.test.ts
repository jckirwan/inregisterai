import { describe, expect, test } from 'bun:test';
import { renameReservedPrivateNames, reservedPrivateNames } from '../src/private-names.ts';

describe('the private name #_', () => {
  test('is renamed in every class, and a #_ in a string or a comment is left alone', () => {
    const code = 'class A{static x=[1];#_(){return"#_"}run(){return this.#_()}}/* #_ */class B{#_=1;get v(){return #_ in this?this.#_:0}}';
    const renamed = renameReservedPrivateNames(code);
    expect(renamed).toBe('class A{static x=[1];#_ir(){return"#_"}run(){return this.#_ir()}}/* #_ */class B{#_ir=1;get v(){return #_ir in this?this.#_ir:0}}');
    expect(reservedPrivateNames(renamed)).toEqual([]);
  });

  test('takes a name the file does not use yet', () => {
    expect(renameReservedPrivateNames('class A{#_ir=1;#_(){return this.#_ir}}')).toBe('class A{#_ir=1;#_ir2(){return this.#_ir}}');
  });

  test('leaves a file without it as it was', () => {
    const code = 'class A{#a=1;#__=2}';
    expect(renameReservedPrivateNames(code)).toBe(code);
  });
});
