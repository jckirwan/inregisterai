/**
 * A value a record holds as its own, never one every object inherits. Names come from pages, brands, answers and visitors, so
 * a name such as "constructor" or "__proto__" must find nothing, not a built-in function. Look a name up with this and not
 * with brackets.
 */
export function ownValue<T>(record: Readonly<Record<string, T>> | undefined, key: string): T | undefined {
  return record !== undefined && Object.hasOwn(record, key) ? record[key] : undefined;
}

/** Sets a record's own field, whatever its name: assigning to `__proto__` would set the record's prototype instead. */
export function setOwn<T>(record: Record<string, T>, name: string, value: T): void {
  Object.defineProperty(record, name, { value, enumerable: true, writable: true, configurable: true });
}
