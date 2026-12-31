/** Where a point sits on a circle, with the angle in turns, clockwise from the top. */
export function onCircle(cx: number, cy: number, radius: number, turn: number): readonly [number, number] {
  const angle = (turn - 0.25) * 2 * Math.PI;
  return [round(cx + radius * Math.cos(angle)), round(cy + radius * Math.sin(angle))];
}

/** A number as a path writes it: short, so a server and a browser write the same one. */
export const round = (value: number): number => Math.round(value * 100) / 100;

/** The path of an arc from one turn to a later one. A whole circle is drawn as two halves, since one arc cannot close on itself. */
export function arcPath(cx: number, cy: number, radius: number, from: number, to: number): string {
  const sweep = Math.min(Math.max(to - from, 0), 1);
  if (sweep === 0) return '';
  const steps = sweep > 0.5 ? 2 : 1;
  let path = `M${onCircle(cx, cy, radius, from).join(' ')}`;
  for (let step = 1; step <= steps; step += 1) path += ` A${radius} ${radius} 0 0 1 ${onCircle(cx, cy, radius, from + (sweep * step) / steps).join(' ')}`;
  return path;
}
