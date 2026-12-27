import { IrBlock, reflect } from './base.ts';
import { monthOf, readDay, readMonth } from './dates.ts';
import { formatWith } from '../format.ts';

const SHOWS = ['date', 'time', 'both', 'month'] as const;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * `ir-date-time`: a date or time, written the way the page's language writes it. Props: `value`, `show`, and the look and words settings of text.
 *
 * It takes a value, never words. The browser's own `Intl` writes it out for the language of the page.
 * It draws a real `<time>` that keeps the value in its standard form for other programs to read.
 * A value that is a date with no time is a calendar day, so it is the same day everywhere. With
 * `show: month` a day or a month, such as `2026-12`, is written as the month and its year.
 */
export class IrDateTime extends IrBlock {
  static readonly observedAttributes = ['value', 'show', 'size', 'weight', 'face', 'tone', 'align', 'clamp', 'truncate', 'numbers'] as const;

  declare value: string;
  declare show: string;
  declare size: string;
  declare weight: string;
  declare face: string;
  declare tone: string;
  declare align: string;
  declare clamp: string;
  declare truncate: string;
  declare numbers: string;

  protected override update(): void {
    this.paint('ir:inline');
    const time = this.inner('time');
    time.className = `ir:font-ir-body ${this.scaleStep('tone', '') === '' ? 'ir:text-ir-ink' : ''} ${this.looks()} ${this.behave()}`;
    const value = this.getAttribute('value') ?? '';
    const dateOnly = DATE_ONLY.test(value);
    const asked = this.choice('show', SHOWS, 'date');
    const show = dateOnly ? 'date' : asked;
    const month = asked === 'month' ? readMonth(value) || monthOf(readDay(value)) : '';
    if (month !== '') {
      time.dateTime = month;
      // The `month` formatter writes it (0067), so the atom and a page's words read the same.
      this.setText(time, formatWith({ kind: 'date', shows: 'month' }, month, {}, { locale: this.language(), words: {} }));
      return;
    }
    const moment = new Date(value);
    if (value === '' || Number.isNaN(moment.getTime())) {
      time.removeAttribute('datetime');
      time.textContent = '';
      return;
    }
    time.dateTime = value;
    time.textContent = new Intl.DateTimeFormat(this.language(), {
      ...(show === 'time' ? {} : { dateStyle: 'long' as const }),
      ...(show === 'date' ? {} : { timeStyle: 'short' as const }),
      ...(dateOnly ? { timeZone: 'UTC' } : {}),
    }).format(moment);
  }
}

reflect(IrDateTime);
