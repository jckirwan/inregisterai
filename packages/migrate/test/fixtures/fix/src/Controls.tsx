import { go } from './go';

export const Controls = () => (
  <div>
    <button onClick={() => go()}>{label}</button>
    <button className="x" onClick={go}>{label}</button>
    <input type="email" id="mail" value={v} onChange={set} aria-label="Mail" />
    <input type="checkbox" id="tick" aria-label="Tick" />
  </div>
);
