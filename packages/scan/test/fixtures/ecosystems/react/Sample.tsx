export function Sample({ open, label, go }: { open: boolean; label: string; go: () => void }) {
  return (
    <section>
      <div onClick={go}>Open</div>
      <div onClick={go} onKeyDown={go} tabIndex={0}>Press</div>
      {open && <button>Save</button>}
      {[1, 2].map(n => <li key={n}>{n}</li>)}
      <input type="text" aria-label={label} />
      <input type="text" />
    </section>
  );
}
