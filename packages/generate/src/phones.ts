import { deviceFont, isPrintSetting, parseHex } from '@inregister/definition';
import type { Definition, PluralForms } from '@inregister/definition';
import { GENERATED_NOTE, type OutputFile } from './index.ts';
import { resolvedTokens } from './web.ts';

/** `--color-surface` becomes `colorSurface`. */
function camel(token: string): string {
  return token.replace(/^--/, '').replace(/-([a-z0-9])/g, (_whole: string, letter: string) => letter.toUpperCase());
}

function pascal(token: string): string {
  const text = camel(token);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function pixels(value: string): number | undefined {
  const match = /^(-?\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match === null ? undefined : Number(match[1]);
}

function swiftString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function xml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** The design a `--font-*` setting asks the device's own font in, or nothing when it names a font (0071). */
function deviceDesign(name: string, value: string): ReturnType<typeof deviceFont> {
  return name.startsWith('--font-') && name !== '--font-synthesis' ? deviceFont(value) : undefined;
}

function swiftBrand(id: string, tokens: Record<string, string>): string {
  const lines = Object.entries(tokens).map(([name, value]) => {
    const rgb = parseHex(value);
    if (rgb !== undefined) {
      const [r, g, b] = rgb.map(channel => (channel / 255).toFixed(4));
      return `    public static let ${camel(name)} = Color(red: ${r}, green: ${g}, blue: ${b})`;
    }
    const size = pixels(value);
    if (size !== undefined) return `    public static let ${camel(name)}: CGFloat = ${size}`;
    // SwiftUI draws the system font by design, not by a family name: `Font.system(.body, design: ...)`.
    const design = deviceDesign(name, value);
    if (design !== undefined) return `    public static let ${camel(name)}: Font.Design = .${design}`;
    return `    public static let ${camel(name)} = ${swiftString(value)}`;
  });
  return `// ${GENERATED_NOTE}\nimport SwiftUI\n\n/// Brand ${id}.\npublic enum Brand${id.toUpperCase()} {\n${lines.join('\n')}\n}\n`;
}

function mauiBrand(id: string, tokens: Record<string, string>): string {
  const lines = Object.entries(tokens).map(([name, value]) => {
    if (parseHex(value) !== undefined) return `    <Color x:Key="${pascal(name)}">${value.toUpperCase()}</Color>`;
    const size = pixels(value);
    if (size !== undefined) return `    <x:Double x:Key="${pascal(name)}">${size}</x:Double>`;
    // MAUI draws the platform's own font when the family is empty. It has no one name for the device serif or monospace.
    const design = deviceDesign(name, value);
    const family = design === 'default' || design === 'rounded' ? '' : value;
    return `    <x:String x:Key="${pascal(name)}">${xml(family)}</x:String>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8" ?>',
    `<!-- ${GENERATED_NOTE} Brand ${id}. -->`,
    '<ResourceDictionary xmlns="http://schemas.microsoft.com/dotnet/2021/maui" xmlns:x="http://schemas.microsoft.com/winfx/2009/xaml">',
    ...lines,
    '</ResourceDictionary>',
    '',
  ].join('\n');
}

/** `data-1` becomes `data1`, and a plain number `4` becomes `step4`, so the name is a valid identifier. */
function stepName(step: string | number): string {
  const text = camel(`--${step}`);
  return /^[0-9]/.test(text) ? `step${text}` : text;
}

function scaleFiles(definition: Definition): OutputFile[] {
  const scales = Object.entries(definition.scales);
  if (scales.length === 0) return [];
  const note = GENERATED_NOTE;
  const swift = scales.map(([name, scale]) => `/// ${scale.purpose}\npublic enum Scale${pascal(`--${name}`)}: String, CaseIterable {\n${scale.steps.map(step => `    case ${stepName(step)} = ${swiftString(String(step))}`).join('\n')}\n}`);
  const maui = scales.map(([name, scale]) => `    /// <summary>${xml(scale.purpose)}</summary>\n    public static class ${pascal(`--${name}`)}\n    {\n${scale.steps.map(step => `        public const string ${pascal(`--${stepName(step)}`)} = ${swiftString(String(step))};`).join('\n')}\n    }`);
  const php = scales.map(([name, scale]) => `/** ${scale.purpose} */\nenum Scale${pascal(`--${name}`)}: string\n{\n${scale.steps.map(step => `    case ${pascal(`--${stepName(step)}`)} = '${String(step)}';`).join('\n')}\n}`);
  return [
    { path: 'swift/Scales.swift', content: `// ${note}\n\n${swift.join('\n\n')}\n` },
    { path: 'maui/Scales.cs', content: `// ${note}\nnamespace InRegisterAi.Scales\n{\n${maui.join('\n\n')}\n}\n` },
    { path: 'laravel/Scales.php', content: `<?php\n// ${note}\n\nnamespace App\\InRegisterAi;\n\n${php.join('\n\n')}\n` },
  ];
}

function isForms(value: string | PluralForms): value is PluralForms {
  return typeof value !== 'string';
}

/**
 * Brand settings and words in the forms iPhone and Android apps read.
 *
 * The prototype writes plain words only. Words with number forms need each platform's
 * own plural file, which is left for later and listed in a note beside the output.
 */
export function phoneFiles(definition: Definition): OutputFile[] {
  const files: OutputFile[] = [];
  const brands = resolvedTokens(definition);
  for (const [id, all] of Object.entries(brands)) {
    // Print values are for the printed web page only: a phone takes none (0032).
    const tokens = Object.fromEntries(Object.entries(all).filter(([name]) => !isPrintSetting(name)));
    files.push({ path: `swift/Brand${id.toUpperCase()}.swift`, content: swiftBrand(id, tokens) });
    files.push({ path: `maui/Brand.${id}.xaml`, content: mauiBrand(id, tokens) });
  }
  files.push(...scaleFiles(definition));
  const skipped = new Set<string>();
  for (const language of definition.manifest.languages) {
    const words = definition.words[language] ?? {};
    const plain: [string, string][] = [];
    for (const [key, value] of Object.entries(words)) {
      if (isForms(value)) skipped.add(key);
      else plain.push([key, value]);
    }
    files.push({
      path: `swift/${language}.lproj/Localizable.strings`,
      content: `/* ${GENERATED_NOTE} */\n${plain.map(([key, value]) => `${swiftString(key)} = ${swiftString(value)};`).join('\n')}\n`,
    });
    files.push({
      path: `maui/Words.${language}.resx`,
      content: [
        '<?xml version="1.0" encoding="utf-8"?>',
        `<!-- ${GENERATED_NOTE} -->`,
        '<root>',
        ...plain.map(([key, value]) => `  <data name="${xml(key)}" xml:space="preserve"><value>${xml(value)}</value></data>`),
        '</root>',
        '',
      ].join('\n'),
    });
    files.push({ path: `laravel/lang/${language}.json`, content: `${JSON.stringify(Object.fromEntries(plain), null, 2)}\n` });
  }
  if (skipped.size > 0) {
    files.push({
      path: 'PHONES-NOTE.txt',
      content: `Words with number forms were left out of the iPhone, Android and Laravel word files in this prototype:\n${[...skipped].sort().map(key => `  ${key}`).join('\n')}\nEach platform keeps those in its own plural file. The web target handles them already.\n`,
    });
  }
  return files;
}
