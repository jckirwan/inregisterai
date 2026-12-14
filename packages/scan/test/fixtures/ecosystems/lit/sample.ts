import { LitElement, html, nothing } from 'lit';

export class Sample extends LitElement {
  open = true;
  label = 'Name';
  go(): void {}

  render() {
    return html`
      <section>
        <div @click=${this.go}>Open</div>
        <div @click=${this.go} @keydown=${this.go} tabindex="0">Press</div>
        ${this.open ? html`<button>Save</button>` : nothing}
        ${[1, 2].map(n => html`<li>${n}</li>`)}
        <input type="text" aria-label=${this.label} />
        <input type="text" />
      </section>
    `;
  }
}
