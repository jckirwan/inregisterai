/**
 * The measures the gate takes inside the page. Each one is self-contained, so it can be run on a page by itself, which
 * `measures.test.ts` does to prove each still fails on a real fault.
 */
export const helpers = `
    window.__rgba = (c) => { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d', { willReadFrequently: true }); x.clearRect(0,0,1,1); x.fillStyle = '#000'; x.fillStyle = c; x.fillRect(0,0,1,1); const d = x.getImageData(0,0,1,1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    window.__over = (top, bot) => { const a = top[3]; return [0,1,2].map(i => top[i]*a + bot[i]*(1-a)).concat([1]); };
    window.__lum = (c) => { const f = v => { v/=255; return v <= .03928 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); }; return .2126*f(c[0]) + .7152*f(c[1]) + .0722*f(c[2]); };
    window.__cr = (a, b) => { const l1 = __lum(a), l2 = __lum(b); return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05); };
    window.__bg = (el) => { const chain = []; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); const c = __rgba(s.backgroundColor); if (c[3] > 0) chain.push(c); if (c[3] >= 1) break; } let r = [255,255,255,1]; for (const c of chain.reverse()) r = __over(c, r); return r; };
    window.__sel = (e) => { const p = []; for (; e && e.nodeType === 1 && p.length < 4; e = e.parentElement) { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; else if (e.getAttribute('name')) s += '[name=' + e.getAttribute('name') + ']'; else if (e.getAttribute('role')) s += '[role=' + e.getAttribute('role') + ']'; p.unshift(s); } return p.join(' > '); };
    // The best contrast of any drawn side of a box's border against what is behind it. A brand may draw only one side (Brand C's fields have a bottom line only).
    window.__edge = (e, parent, pseudo) => { const s = getComputedStyle(e, pseudo); let best = 0; for (const side of ['Top', 'Right', 'Bottom', 'Left']) { if (parseFloat(s['border' + side + 'Width']) > 0 && s['border' + side + 'Style'] !== 'none') best = Math.max(best, __cr(__over(__rgba(s['border' + side + 'Color']), parent), parent)); } return best; };
    // A brand's size in pixels, as the browser draws it on an element: a brand may write it in rem, or as a sum.
    window.__px = (e, name) => { const probe = document.createElement('span'); probe.style.cssText = 'position:absolute;visibility:hidden;box-sizing:content-box;padding:0;border:0;min-width:0;max-width:none;width:var(' + name + ')'; e.append(probe); const width = parseFloat(getComputedStyle(probe).width); probe.remove(); return width; };
    // Text kept for a screen reader only (1px box): it has no visual layout to break.
    window.__srOnly = (e) => e.clientWidth <= 1 || e.clientHeight <= 1;
    window.__vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
`;

/** Runs in the page: fields, ticks, sliders, icons and marks against the surface behind them (WCAG 1.4.11). */
export const nonText = () => {
        const bad = [];
        const check = (e, what, fg, bg) => { const cr = __cr(__over(fg, bg), bg); if (cr < 3) bad.push({ sel: __sel(e), what, ratio: +cr.toFixed(2) }); };
        for (const e of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea,select')) {
          if (!__vis(e) || e.disabled) continue;
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          // A code in boxes (0117) is one field over the boxes it is written in, so each box is what a person sees.
          const code = e.closest('[data-ir-code]');
          if (code !== null) {
            const boxes = [...code.querySelectorAll(':scope > span')];
            const least = Math.min(...boxes.map((box) => __edge(box, parent)));
            if (boxes.length === 0 || least < 3) bad.push({ sel: __sel(e), what: 'box of a code (border vs surface)', ratio: boxes.length === 0 ? 0 : +least.toFixed(2) });
            continue;
          }
          // A field with no edge (0117) is known by its placeholder while it is empty, which is held as words are (4.5). With words in it, it has a line and is measured as any field.
          if (e.closest('[look=bare]') !== null && e.matches(':placeholder-shown') && e.placeholder.trim() !== '') {
            const hint = getComputedStyle(e, '::placeholder');
            const ink = __rgba(hint.color); ink[3] *= Number(hint.opacity);
            const seen = __cr(__over(ink, parent), parent);
            if (seen < 4.5) bad.push({ sel: __sel(e), what: 'placeholder of a field with no edge', ratio: +seen.toFixed(2) });
            continue;
          }
          // A field of parts (0179) holds its value in a field nobody sees, and the box round its parts has the edge a person sees.
          // So does the box round a field with something at its ends: the input in it has no edge of its own, and the box is what a person sees.
          const framed = e.matches('[data-ir-framed]') && __edge(e, parent) < 3 ? e.closest('[data-ir-field-box]') : null;
          const whole = __srOnly(e) ? e.closest('ir-segment-field')?.querySelector('[data-ir-field-box], [data-ir-segments]') ?? null : framed;
          const under = whole === null ? parent : __bg(whole.parentElement);
          const border = __edge(whole ?? e, under);
          const fill = __cr(__over(__rgba((whole === null ? s : getComputedStyle(whole)).backgroundColor), under), under);
          if (Math.max(border, fill) < 3) bad.push({ sel: __sel(e), what: 'field boundary (border/fill vs surface)', ratio: +Math.max(border, fill).toFixed(2), border: +border.toFixed(2), fill: +fill.toFixed(2) });
        }
        for (const e of document.querySelectorAll('input[type=checkbox],input[type=radio]')) {
          if (!__vis(e) || e.disabled) continue;
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          if (s.appearance === 'auto' || s.webkitAppearance === 'auto') { continue; }
          // A switch draws its track on ::before, so the track is what is measured; the knob and the input itself carry no edge.
          const track = e.getAttribute('role') === 'switch' ? getComputedStyle(e, '::before') : s;
          const border = __edge(e, parent, e.getAttribute('role') === 'switch' ? '::before' : undefined);
          const fill = __cr(__over(__rgba(track.backgroundColor), parent), parent);
          if (Math.max(border, fill) < 3) bad.push({ sel: __sel(e), what: e.getAttribute('role') === 'switch' ? 'switch boundary' : e.type + ' boundary (unchecked)', ratio: +Math.max(border, fill).toFixed(2), border: +border.toFixed(2), fill: +fill.toFixed(2) });
        }
        for (const e of document.querySelectorAll('input[type=range]')) {
          if (!__vis(e)) continue;
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          const ac = __cr(__over(__rgba(s.accentColor === 'auto' ? '#0075ff' : s.accentColor), parent), parent);
          if (ac < 3) bad.push({ sel: __sel(e), what: 'slider accent', ratio: +ac.toFixed(2) });
        }
        // icons and marks
        for (const e of document.querySelectorAll('svg')) {
          if (!__vis(e) || e.getAttribute('aria-hidden') === 'true' && !e.closest('button,a')) { if (!__vis(e)) continue; }
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          const ink = (node) => { const c = getComputedStyle(node); const found = []; if (c.stroke && c.stroke !== 'none') found.push(['stroke', c.stroke]); if (c.fill && c.fill !== 'none') found.push(['fill', c.fill]); return found; };
          // A code is read against its own paper, whatever is behind the paper. A faded one is decoration, hidden from a screen reader.
          if (e.closest('ir-qr-code') !== null) {
            if (e.closest('ir-qr-code[faded]') !== null) continue;
            const paper = e.querySelector('rect'); const code = e.querySelector('path');
            const cr = paper && code ? __cr(__rgba(getComputedStyle(code).fill), __rgba(getComputedStyle(paper).fill)) : 0;
            if (cr < 3) bad.push({ sel: __sel(e), what: 'code ink vs its paper', ratio: +cr.toFixed(2) });
            continue;
          }
          // A watermark is decoration behind the words (0204), hidden from a screen reader. What has to hold is that the words
          // over it can be read: the text colour against its ink.
          if (e.closest('ir-watermark') !== null && e.getAttribute('aria-hidden') === 'true') {
            const words = __rgba(getComputedStyle(e).color);
            for (const one of e.querySelectorAll('text')) {
              const cr = __cr(words, __over(__rgba(getComputedStyle(one).fill), parent));
              if (cr < 4.5) bad.push({ sel: __sel(e), what: 'words over a watermark', ratio: +cr.toFixed(2) });
            }
            continue;
          }
          let paints = ink(e);
          // An svg left at the browser's own paint (black fill, no stroke) shows nothing of it: a drawing whose every shape says
          // its own. Its shapes are measured, and a shape that says nothing inherits that black, so it is measured as before.
          if (s.fill === 'rgb(0, 0, 0)' && s.stroke === 'none') {
            const shapes = (root) => [...root.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon,text')].filter((one) => one.closest('defs') === null || root !== e);
            // A ring's track is measured by its arcs (1.4.11 asks for what carries the value), unless it is all there is.
            const marks = shapes(e).filter((one) => !one.hasAttribute('data-ir-track'));
            paints = (marks.some((one) => ink(one).some(([, c]) => __rgba(c)[3] > 0)) ? marks : shapes(e)).flatMap((one) => ink(one).flatMap(([k, c]) => {
              const tile = /^url\("?#([^")]+)/.exec(c);
              return tile === null ? [[k, c]] : shapes(e.querySelector('#' + CSS.escape(tile[1])) ?? one).flatMap(ink);
            }));
          } else if (!paints.length) paints.push(['color', s.color]);
          for (const [k, c] of paints) { const f = __rgba(c); if (f[3] === 0) continue; const cr = __cr(__over(f, parent), parent); if (cr < 3) { bad.push({ sel: __sel(e), what: 'icon ' + k, ratio: +cr.toFixed(2) }); break; } }
        }
        for (const e of document.querySelectorAll('[role=img]')) {
          // A picture whose meaning is its own words or symbol (an avatar's initials or person icon) needs no visible edge; the words and symbol are held by the brand floors.
          if (!__vis(e) || e.tagName === 'svg' || e.closest('svg') || e.querySelector('svg')) continue;
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          const f = __rgba(s.backgroundColor); if (f[3] === 0) continue;
          const cr = __cr(__over(f, parent), parent);
          if (cr < 3 && !e.textContent.trim()) bad.push({ sel: __sel(e), what: 'mark/dot/avatar fill vs surface', ratio: +cr.toFixed(2) });
        }
        // dividers/hr are decorative; card/tier borders are not required
        return bad;
};

/**
 * Target size 2.5.8, run in the page. A target passes at 24 by 24 CSS px or more (with its labels), as an inline link in a
 * sentence, or by the spacing exception: a 24px circle centred on it does not touch another target.
 */
export function targetSize() {
  const sel = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=tab],[role=menuitem],[role=option],[tabindex]:not([tabindex="-1"])';
  // The 1px input that only sends a value (sr-only, hidden from a screen reader, out of Tab) is nothing anyone can press.
  const els = [...document.querySelectorAll(sel)].filter(__vis).filter((e) => !(e.matches('input[aria-hidden="true"][tabindex="-1"]') && __srOnly(e)));
  const box = (e) => { let r = e.getBoundingClientRect(); const labs = e.labels ? [...e.labels] : []; for (const l of labs) { const lr = l.getBoundingClientRect(); r = { left: Math.min(r.left, lr.left), top: Math.min(r.top, lr.top), right: Math.max(r.right, lr.right), bottom: Math.max(r.bottom, lr.bottom) }; r.width = r.right - r.left; r.height = r.bottom - r.top; } return r; };
  const boxes = els.map((e) => ({ e, r: box(e) }));
  const bad = [];
  for (const { e, r } of boxes) {
    if (r.width >= 23.99 && r.height >= 23.99) continue;
    const st = getComputedStyle(e);
    // inline exception: link inside a running sentence
    if (e.tagName === 'A' && st.display === 'inline') continue;
    // spacing exception: the 24px circle centred on the target (measured by the square around it) must not touch another target
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const c = { l: cx - 12, r: cx + 12, t: cy - 12, b: cy + 12 };
    const clash = boxes.some((o) => o.e !== e && !(o.e.contains(e) || e.contains(o.e)) && !(o.r.right < c.l || o.r.left > c.r || o.r.bottom < c.t || o.r.top > c.b));
    if (!clash) continue;
    bad.push({ sel: __sel(e), size: `${r.width.toFixed(1)}x${r.height.toFixed(1)}`, clash });
  }
  return bad;
}

/** Runs in the page, with the text spaced out: what is clipped or held to a height its words no longer fit (1.4.12). */
export const clippedText = () => { const r = []; for (const e of document.querySelectorAll('*')) { if (!__vis(e) || __srOnly(e) || e.localName === 'progress' || e.localName === 'meter') continue; const s = getComputedStyle(e); const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (e.childNodes.length && (s.overflow !== 'visible' || s.overflowY !== 'visible' || s.overflowX !== 'visible') && !['auto', 'scroll'].includes(s.overflowY) && !['auto','scroll'].includes(s.overflowX) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) r.push({ sel: __sel(e), what: `${s.overflow} clip: scroll ${e.scrollWidth}x${e.scrollHeight} > client ${e.clientWidth}x${e.clientHeight}` }); else if (hasText && s.height && s.maxHeight !== 'none' && e.scrollHeight > e.clientHeight + 1 && s.overflow === 'visible') r.push({ sel: __sel(e), what: 'max-height with overflowing text' }); } return r; };
