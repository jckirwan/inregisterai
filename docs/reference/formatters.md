# Formatters

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A formatter writes a value as words for the page's language and region (record 0067). A bind names one with `as`, and the content layer writes the value with the platform's own `Intl`. A value that is missing, or not a value the formatter shows, gives the language's word `format.missing`, never a symbol typed into a block. A company adds its own in its `formatters.json`, as one of the coded kinds with its settings. This definition has 29 formatters.

```json
{ "text": { "text": { "@order.total as money": { "currency": "@order.currency" } } } }
{ "link": { "label": "@page.label as number" } }
```

| Name | Kind | Purpose |
|---|---|---|
| [clock](#clock) | `duration` | A length of time in seconds, written as a clock does: "1:02:03", or "02:03" under an hour. A formatter of your own with keephour writes "0:02:03", so a running time keeps its width. |
| [compact](#compact) | `compact` | A large number made short, as an axis or a count shows it: 12K, 1.5M. |
| [date](#date) | `date` | A day or a moment written short, with its year: "25 Dec 2026". For a time of day use time, and for "2 hours ago" use relative-time. |
| [date-time](#date-time) | `date` | A moment with its day and its time, short: "25 Dec 2026, 15:40". With to, a range. |
| [day-month](#day-month) | `date` | A day and its month, short, with no year: "Dec 25". |
| [day-number](#day-number) | `date` | The day of the month alone: "25". |
| [duration](#duration) | `duration` | A length of time in minutes, written as hours and minutes the way the language shortens them. |
| [list](#list) | `list` | Names or numbers joined the way the language joins them: "a, b and c". |
| [long-date](#long-date) | `date` | A day written in full words: "25 December 2026". With to, a range of days. |
| [long-date-ordinal](#long-date-ordinal) | `date` | A day written in full words with its place in the month: "December 25th, 2026". The ordinal is the word format.ordinal. |
| [money](#money) | `money` | A sum of money in the currency the bind hands over, with that currency's own digits after the point. |
| [month](#month) | `date` | A month and its year, written out: "December 2026". It takes a month, such as 2026-12, or a day. |
| [month-name](#month-name) | `date` | The name of a month, with no year: "December". It takes a month, such as 2026-12, or a day. |
| [month-name-short](#month-name-short) | `date` | The short name of a month, with no year: "Dec". It takes a month, such as 2026-12, or a day. |
| [number](#number) | `number` | A number written as the language and region write it, with up to three digits after the point. Pagination labels its pages with it. |
| [numeric-date](#numeric-date) | `date` | A day in figures, in the order the language and region write them: "25/12/2026". |
| [ordinal](#ordinal) | `ordinal` | A place in an order, such as 1st or 3rd, written with the language's ordinal rules and its word format.ordinal. |
| [percent](#percent) | `percent` | A share of one as a percent, so 0.25 is 25%, with up to two digits after the point. |
| [quarter](#quarter) | `date` | A quarter and its year, such as "Q3 2026", from 2026-Q3, a month or a day. Its words are format.quarter, with {quarter} and {year}. |
| [relative-time](#relative-time) | `relative-time` | How long ago or how soon a time is, from now or from the time handed over as now: "3 days ago", "tomorrow". |
| [rounded](#rounded) | `number` | A measure with one digit after the point below 10 and none from there, so small values keep their detail and large ones stay short. |
| [signed](#signed) | `number` | A change, with a plus sign above nothing and a minus below: "+4", "-2.5". |
| [time](#time) | `date` | The time of day of a moment: "3:40 PM". A day with no time has none. |
| [time-seconds](#time-seconds) | `date` | The time of day with its seconds: "3:40:05 PM". It takes a moment or a time such as 15:40:05. |
| [unit](#unit) | `unit` | A measure with its unit, such as 12 km or 80 km/h. The bind hands the unit in args, such as kilometer. The number is not turned into another unit. |
| [weekday](#weekday) | `date` | The name of a day of the week: "Friday". |
| [weekday-date](#weekday-date) | `date` | A day with its weekday and no year, as over a column of a week: "Fri, Dec 25". |
| [weekday-short](#weekday-short) | `date` | The short name of a day of the week: "Fri". |
| [year](#year) | `date` | The year alone: "2026". It takes a month, such as 2026-12, or a day. |

## clock

A length of time in seconds, written as a clock does: "1:02:03", or "02:03" under an hour. A formatter of your own with keephour writes "0:02:03", so a running time keeps its width.

- **Kind:** `duration`
- **unit:** `"seconds"`
- **clock:** `true`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `3723` | `en` |  | 1:02:03 |
| `123` | `fr` |  | 02:03 |
| `null` | `en` |  | Not known |

## compact

A large number made short, as an axis or a count shows it: 12K, 1.5M.

- **Kind:** `compact`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `12000` | `en` |  | 12K |
| `1500000` | `en` |  | 1.5M |
| `12000` | `fr` |  | 12 k |
| `950` | `es` |  | 950 |

## date

A day or a moment written short, with its year: "25 Dec 2026". For a time of day use time, and for "2 hours ago" use relative-time.

- **Kind:** `date`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25"` | `en-GB` |  | 25 Dec 2026 |
| `"2026-12-25"` | `en` |  | Dec 25, 2026 |
| `"2026-12-25T15:40:00"` | `fr` |  | 25 déc. 2026 |
| `null` | `es` |  | Sin dato |

## date-time

A moment with its day and its time, short: "25 Dec 2026, 15:40". With to, a range.

- **Kind:** `date`
- **shows:** `"date-time"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25T15:40:00"` | `es` |  | 25 dic 2026, 15:40 |
| `"2026-12-25T09:00:00"` | `en` | `{"to":"2026-12-25T17:00:00"}` | Dec 25, 2026, 9:00 AM – 5:00 PM |
| `"2026-12-25"` | `en` |  | Not known |

## day-month

A day and its month, short, with no year: "Dec 25".

- **Kind:** `date`
- **shows:** `"day-month"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25"` | `en` |  | Dec 25 |
| `"2026-12-25"` | `en-NZ` |  | 25 Dec |
| `"not a date"` | `en` |  | Not known |

## day-number

The day of the month alone: "25".

- **Kind:** `date`
- **shows:** `"day"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25"` | `en` |  | 25 |
| `"2026-12-07"` | `fr` |  | 7 |

## duration

A length of time in minutes, written as hours and minutes the way the language shortens them.

- **Kind:** `duration`
- **unit:** `"minutes"`
- **display:** `"short"`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `150` | `en` |  | 2 hr, 30 min |
| `45` | `en` |  | 45 min |
| `120` | `en` |  | 2 hr |
| `90` | `fr` |  | 1 h et 30 min |
| `0` | `es` |  | 0 min |
| `-5` | `en` |  | Not known |

## list

Names or numbers joined the way the language joins them: "a, b and c".

- **Kind:** `list`
- **join:** `"and"`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `["Ana","Ben","Cleo"]` | `en` |  | Ana, Ben, and Cleo |
| `["Ana","Ben","Cleo"]` | `es` |  | Ana, Ben y Cleo |
| `["Ana","Ben"]` | `fr` |  | Ana et Ben |
| `[]` | `en` |  | Not known |

## long-date

A day written in full words: "25 December 2026". With to, a range of days.

- **Kind:** `date`
- **shows:** `"date"`
- **display:** `"long"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25"` | `en-GB` |  | 25 December 2026 |
| `"2026-12-07"` | `fr` | `{"to":"2026-12-14"}` | 7–14 décembre 2026 |
| `""` | `fr` |  | Inconnu |

## long-date-ordinal

A day written in full words with its place in the month: "December 25th, 2026". The ordinal is the word format.ordinal.

- **Kind:** `date`
- **shows:** `"date"`
- **display:** `"long"`
- **word:** `"format.ordinal"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-06-15"` | `en` |  | June 15th, 2026 |
| `null` | `en` |  | Not known |

## money

A sum of money in the currency the bind hands over, with that currency's own digits after the point.

- **Kind:** `money`
- **A bind may hand it:** `currency`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `1234.5` | `en` | `{"currency":"NZD"}` | NZ$1,234.50 |
| `1234.5` | `en-NZ` | `{"currency":"NZD"}` | $1,234.50 |
| `1234.5` | `fr` | `{"currency":"EUR"}` | 1 234,50 € |
| `1234.5` | `en` | `{"currency":"JPY"}` | ¥1,235 |
| `""` | `es` | `{"currency":"EUR"}` | Sin dato |

## month

A month and its year, written out: "December 2026". It takes a month, such as 2026-12, or a day.

- **Kind:** `date`
- **shows:** `"month"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12"` | `en` |  | December 2026 |
| `"2026-12-25"` | `es` |  | diciembre de 2026 |
| `"2026-12"` | `fr` |  | décembre 2026 |
| `"December"` | `en` |  | Not known |

## month-name

The name of a month, with no year: "December". It takes a month, such as 2026-12, or a day.

- **Kind:** `date`
- **shows:** `"month-name"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12"` | `en` |  | December |
| `"2026-03-07"` | `es` |  | marzo |

## month-name-short

The short name of a month, with no year: "Dec". It takes a month, such as 2026-12, or a day.

- **Kind:** `date`
- **shows:** `"month-name"`
- **display:** `"short"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12"` | `en` |  | Dec |
| `null` | `fr` |  | Inconnu |

## number

A number written as the language and region write it, with up to three digits after the point. Pagination labels its pages with it.

- **Kind:** `number`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `1234.5` | `en` |  | 1,234.5 |
| `1234.5` | `fr` |  | 1 234,5 |
| `1000` | `es` |  | 1000 |
| `12` | `ar-EG` |  | ١٢ |
| `null` | `en` |  | Not known |
| `"not a number"` | `fr` |  | Inconnu |

## numeric-date

A day in figures, in the order the language and region write them: "25/12/2026".

- **Kind:** `date`
- **shows:** `"numeric"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25"` | `en-GB` |  | 25/12/2026 |
| `"2026-12-25"` | `en` |  | 12/25/2026 |

## ordinal

A place in an order, such as 1st or 3rd, written with the language's ordinal rules and its word format.ordinal.

- **Kind:** `ordinal`
- **word:** `"format.ordinal"`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `1` | `en` |  | 1st |
| `2` | `en` |  | 2nd |
| `3` | `en` |  | 3rd |
| `11` | `en` |  | 11th |
| `22` | `en` |  | 22nd |
| `1` | `fr` |  | 1er |
| `2` | `fr` |  | 2e |
| `3` | `es` |  | 3.º |
| `2.5` | `en` |  | Not known |

## percent

A share of one as a percent, so 0.25 is 25%, with up to two digits after the point.

- **Kind:** `percent`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `0.256` | `en` |  | 25.6% |
| `0.5` | `fr` |  | 50 % |
| `0.12345` | `es` |  | 12,35 % |
| `null` | `fr` |  | Inconnu |

## quarter

A quarter and its year, such as "Q3 2026", from 2026-Q3, a month or a day. Its words are format.quarter, with {quarter} and {year}.

- **Kind:** `date`
- **shows:** `"quarter"`
- **word:** `"format.quarter"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-Q3"` | `en` |  | Q3 2026 |
| `"2026-11-05"` | `fr` |  | T4 2026 |
| `null` | `en` |  | Not known |

## relative-time

How long ago or how soon a time is, from now or from the time handed over as now: "3 days ago", "tomorrow".

- **Kind:** `relative-time`
- **A bind may hand it:** `now`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-01-01T00:00:00Z"` | `en` | `{"now":"2026-01-04T00:00:00Z"}` | 3 days ago |
| `"2026-01-05T00:00:00Z"` | `en` | `{"now":"2026-01-04T00:00:00Z"}` | tomorrow |
| `"2026-01-04T00:00:00Z"` | `fr` | `{"now":"2026-01-04T02:00:00Z"}` | il y a 2 heures |
| `"not a date"` | `es` | `{"now":"2026-01-04T00:00:00Z"}` | Sin dato |

## rounded

A measure with one digit after the point below 10 and none from there, so small values keep their detail and large ones stay short.

- **Kind:** `number`
- **precision:** `0`
- **steps:** `[{"below":10,"precision":1}]`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `3.14159` | `en` |  | 3.1 |
| `42.7` | `en` |  | 43 |
| `2.5` | `fr` |  | 2,5 |
| `1234.4` | `es` |  | 1234 |

## signed

A change, with a plus sign above nothing and a minus below: "+4", "-2.5".

- **Kind:** `number`
- **sign:** `"always"`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `4` | `en` |  | +4 |
| `-2.5` | `fr` |  | -2,5 |
| `0` | `en` |  | 0 |
| `null` | `es` |  | Sin dato |

## time

The time of day of a moment: "3:40 PM". A day with no time has none.

- **Kind:** `date`
- **shows:** `"time"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25T15:40:00"` | `en` |  | 3:40 PM |
| `"2026-12-25T15:40:00"` | `fr` |  | 15:40 |
| `"2026-12-25"` | `en` |  | Not known |

## time-seconds

The time of day with its seconds: "3:40:05 PM". It takes a moment or a time such as 15:40:05.

- **Kind:** `date`
- **shows:** `"time"`
- **seconds:** `true`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"15:40:05"` | `en` |  | 3:40:05 PM |
| `"15:40:05"` | `fr` |  | 15:40:05 |
| `null` | `en` |  | Not known |

## unit

A measure with its unit, such as 12 km or 80 km/h. The bind hands the unit in args, such as kilometer. The number is not turned into another unit.

- **Kind:** `unit`
- **A bind may hand it:** `unit`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `12.5` | `en` | `{"unit":"kilometer"}` | 12.5 km |
| `12.5` | `fr` | `{"unit":"kilometer"}` | 12,5 km |
| `80` | `es` | `{"unit":"kilometer-per-hour"}` | 80 km/h |
| `3` | `en` |  | Not known |
| `null` | `fr` | `{"unit":"kilometer"}` | Inconnu |

## weekday

The name of a day of the week: "Friday".

- **Kind:** `date`
- **shows:** `"weekday"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25"` | `en` |  | Friday |
| `"2026-12-25"` | `fr` |  | vendredi |

## weekday-date

A day with its weekday and no year, as over a column of a week: "Fri, Dec 25".

- **Kind:** `date`
- **shows:** `"weekday-date"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25"` | `en` |  | Fri, Dec 25 |
| `"2026-12-25"` | `fr` |  | ven. 25 déc. |

## weekday-short

The short name of a day of the week: "Fri".

- **Kind:** `date`
- **shows:** `"weekday"`
- **display:** `"short"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12-25"` | `en` |  | Fri |
| `"2026-12-25"` | `es` |  | vie |

## year

The year alone: "2026". It takes a month, such as 2026-12, or a day.

- **Kind:** `date`
- **shows:** `"year"`
- **A bind may hand it:** `to`

| Value | Language | Handed | Gives |
|---|---|---|---|
| `"2026-12"` | `en` |  | 2026 |
| `"2026-12-25"` | `fr` |  | 2026 |
