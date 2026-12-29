import { deviceFont, isPrintSetting, parseHex, sideOf, withSide } from '@inregister/definition';
import type { Definition, PluralForms, SideName, Tokens } from '@inregister/definition';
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

/** A colour's parts from 0 to 1, as SwiftUI takes them. */
const channels = (rgb: readonly number[]): string[] => rgb.map(channel => (channel / 255).toFixed(4));

/** One setting's line in a Swift enum. */
function swiftLine(name: string, value: string): string {
  const rgb = parseHex(value);
  if (rgb !== undefined) {
    const [r, g, b] = channels(rgb);
    return `public static let ${camel(name)} = Color(red: ${r}, green: ${g}, blue: ${b})`;
  }
  const size = pixels(value);
  if (size !== undefined) return `public static let ${camel(name)}: CGFloat = ${size}`;
  // SwiftUI draws the system font by design, not by a family name: `Font.system(.body, design: ...)`.
  const design = deviceDesign(name, value);
  if (design !== undefined) return `public static let ${camel(name)}: Font.Design = .${design}`;
  return `public static let ${camel(name)} = ${swiftString(value)}`;
}

/** What each reader sees of one brand on a phone: the brand, its dark side, and its more contrast side over each (0130). */
interface PhoneSides {
  readonly light: Tokens;
  readonly dark: Tokens;
  readonly lightMore: Tokens;
  readonly darkMore: Tokens;
  readonly hasDark: boolean;
}

/**
 * A SwiftUI colour that follows the system: light or dark, and more contrast where the brand has a side for it. A watch is
 * always dark, and its colours cannot follow the reader's contrast setting.
 */
function followingAppearance(more: boolean): string {
  const extra = more ? ', lightMore: (Double, Double, Double)? = nil, darkMore: (Double, Double, Double)? = nil' : '';
  const uikit = more
    ? `            let high = traits.accessibilityContrast == .high
            let (red, green, blue) = traits.userInterfaceStyle == .dark ? (high ? darkMore ?? dark : dark) : (high ? lightMore ?? light : light)`
    : '            let (red, green, blue) = traits.userInterfaceStyle == .dark ? dark : light';
  const appkit = more
    ? `            let (red, green, blue): (Double, Double, Double)
            switch appearance.bestMatch(from: [.aqua, .darkAqua, .accessibilityHighContrastAqua, .accessibilityHighContrastDarkAqua]) {
            case .darkAqua: (red, green, blue) = dark
            case .accessibilityHighContrastAqua: (red, green, blue) = lightMore ?? light
            case .accessibilityHighContrastDarkAqua: (red, green, blue) = darkMore ?? dark
            default: (red, green, blue) = light
            }`
    : '            let (red, green, blue) = appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dark : light';
  return `    private static func followingAppearance(light: (Double, Double, Double), dark: (Double, Double, Double)${extra}) -> Color {
#if os(watchOS)
        return Color(red: dark.0, green: dark.1, blue: dark.2)
#elseif canImport(UIKit)
        return Color(UIColor { traits in
${uikit}
            return UIColor(red: red, green: green, blue: blue, alpha: 1)
        })
#else
        return Color(NSColor(name: nil) { appearance in
${appkit}
            return NSColor(srgbRed: red, green: green, blue: blue, alpha: 1)
        })
#endif
    }`;
}

/**
 * A brand as Swift. A colour that is solid on every side it differs on follows the system. Anything else that differs (a
 * shadow, a gradient, an image's name, a line width) is plain data SwiftUI cannot switch by itself, so it keeps the brand's
 * value, and `Dark`, `MoreContrast` and `DarkMoreContrast` hold the others.
 */
function swiftBrand(id: string, sides: PhoneSides): string {
  const apart = { dark: [] as string[], more: [] as string[], darkMore: [] as string[] };
  let follows = false;
  let followsMore = false;
  const triple = (rgb: readonly number[]): string => `(${channels(rgb).join(', ')})`;
  const lines = Object.entries(sides.light).map(([name, value]) => {
    const dark = sides.dark[name] ?? value;
    const lightMore = sides.lightMore[name] ?? value;
    const darkMore = sides.darkMore[name] ?? dark;
    const [light, night, clear, clearNight] = [value, dark, lightMore, darkMore].map(parseHex);
    const inOne = light !== undefined && night !== undefined;
    const args: string[] = [];
    if (lightMore !== value) {
      if (inOne && clear !== undefined) args.push(`lightMore: ${triple(clear)}`);
      else apart.more.push(`        ${swiftLine(name, lightMore)}`);
    }
    if (darkMore !== dark) {
      if (inOne && clearNight !== undefined) args.push(`darkMore: ${triple(clearNight)}`);
      // With no dark side the more contrast side is for every reader, so it is said once.
      else if (sides.hasDark) apart.darkMore.push(`        ${swiftLine(name, darkMore)}`);
    }
    if (inOne && (dark !== value || args.length > 0)) {
      follows = true;
      if (args.length > 0) followsMore = true;
      return `    public static let ${camel(name)} = followingAppearance(${[`light: ${triple(light)}`, `dark: ${triple(night)}`, ...args].join(', ')})`;
    }
    if (dark !== value) apart.dark.push(`        ${swiftLine(name, dark)}`);
    return `    ${swiftLine(name, value)}`;
  });
  const group = (name: string, about: string, held: readonly string[]): void => {
    if (held.length > 0) lines.push('', `    /// ${about}`, `    public enum ${name} {`, ...held, '    }');
  };
  group('Dark', 'What differs on the dark side and does not follow by itself. Read it when `colorScheme` is `.dark`.', apart.dark);
  group('MoreContrast', `What differs for a reader who asks for more contrast and does not follow by itself. Read it when \`colorSchemeContrast\` is \`.increased\`${sides.hasDark ? ' and `colorScheme` is `.light`' : ''}.`, apart.more);
  group('DarkMoreContrast', 'The same on the dark side: what differs from it. Read it when `colorSchemeContrast` is `.increased` and `colorScheme` is `.dark`.', apart.darkMore);
  if (follows) lines.push('', followingAppearance(followsMore));
  const imports = follows ? 'import SwiftUI\n#if canImport(UIKit)\nimport UIKit\n#elseif canImport(AppKit)\nimport AppKit\n#endif' : 'import SwiftUI';
  const holds = follows ? '\n/// Its colours follow the system. Hold one side with `.preferredColorScheme(.light)` or `.dark`.' : '';
  return `// ${GENERATED_NOTE}\n${imports}\n\n/// Brand ${id}.${holds}\npublic enum Brand${id.toUpperCase()} {\n${lines.join('\n')}\n}\n`;
}

/** One setting's resource in a MAUI dictionary, under the key given. */
function mauiLine(name: string, value: string, key: string): string {
  if (parseHex(value) !== undefined) return `    <Color x:Key="${key}">${value.toUpperCase()}</Color>`;
  const size = pixels(value);
  if (size !== undefined) return `    <x:Double x:Key="${key}">${size}</x:Double>`;
  // MAUI draws the platform's own font when the family is empty. It has no one name for the device serif or monospace.
  const design = deviceDesign(name, value);
  const family = design === 'default' || design === 'rounded' ? '' : value;
  return `    <x:String x:Key="${key}">${xml(family)}</x:String>`;
}

const mauiDictionary = (about: string, how: readonly string[], lines: readonly string[]): string =>
  [
    '<?xml version="1.0" encoding="UTF-8" ?>',
    `<!-- ${GENERATED_NOTE} ${about} -->`,
    ...(how.length === 0 ? [] : ['<!--', ...how.map(line => `  ${line}`), '-->']),
    '<ResourceDictionary xmlns="http://schemas.microsoft.com/dotnet/2021/maui" xmlns:x="http://schemas.microsoft.com/winfx/2009/xaml">',
    ...lines,
    '</ResourceDictionary>',
    '',
  ].join('\n');

/**
 * A brand as a MAUI dictionary. A resource cannot itself follow the theme, so what differs on the dark side is a second
 * resource under `Dark.`, and the app binds the pair with `AppThemeBinding`. No setting's own key has a dot.
 *
 * MAUI has no binding for more contrast. That side is a dictionary of its own, under the same keys, which an app lays over
 * the brand's for a reader who asks. A setting that differs between light and dark only there has its `Dark.` key in the
 * brand's own dictionary too, so that the app binds the pair and never shows the light one on a dark page.
 */
function mauiBrand(id: string, sides: PhoneSides): OutputFile[] {
  const names = Object.keys(sides.light);
  const value = (side: Tokens, name: string): string => side[name] ?? '';
  const pair = (name: string): boolean => value(sides.dark, name) !== value(sides.light, name) || value(sides.darkMore, name) !== value(sides.lightMore, name);
  const own = (side: Tokens, name: string): string => mauiLine(name, value(side, name), pascal(name));
  const night = (side: Tokens, name: string): string => mauiLine(name, value(side, name), `Dark.${pascal(name)}`);
  const darkLines = names.filter(pair).map(name => night(sides.dark, name));
  const how = darkLines.length === 0
    ? []
    : [
        'A key that starts with "Dark." is the dark side of the key it names. Bind the pair, so that it follows the system:',
        '  TextColor="{AppThemeBinding Light={StaticResource ColorText}, Dark={StaticResource Dark.ColorText}}"',
        'A key bound alone stays light. To hold one side, set Application.Current.UserAppTheme.',
      ];
  const files = [{ path: `maui/Brand.${id}.xaml`, content: mauiDictionary(`Brand ${id}.`, how, [...names.map(name => own(sides.light, name)), ...darkLines]) }];
  const more = [
    ...names.filter(name => value(sides.lightMore, name) !== value(sides.light, name)).map(name => own(sides.lightMore, name)),
    ...names.filter(name => pair(name) && value(sides.darkMore, name) !== value(sides.dark, name)).map(name => night(sides.darkMore, name)),
  ];
  if (more.length > 0) {
    files.push({
      path: `maui/Brand.${id}.MoreContrast.xaml`,
      content: mauiDictionary(`Brand ${id}, for a reader who asks for more contrast: only what differs.`, [`Merge it after Brand.${id}.xaml when the device asks for more contrast, before the first page is made. The keys are the same.`], more),
    });
  }
  return files;
}

/**
 * What each reader sees of a brand (0130). Only settings the brand has: a raw value a side adds for itself is already
 * written into the settings that read it. `--color-scheme` says nothing an app does not know. A brand with no dark side
 * looks the same for everyone, so its more contrast side is for every reader who asks.
 */
function phoneSides(definition: Definition, id: string, light: Tokens): PhoneSides {
  const has = (side: SideName): boolean => sideOf(definition, id, side) !== undefined;
  const seen = (side: SideName): Tokens => {
    const values = resolvedTokens(withSide(definition, id, side))[id] ?? {};
    return Object.fromEntries(Object.entries(light).map(([name, value]) => [name, name === '--color-scheme' ? value : values[name] ?? value]));
  };
  const hasDark = has('dark');
  const dark = hasDark ? seen('dark') : light;
  const lightMore = has('more-contrast') ? seen('more-contrast') : light;
  const darkMore = !hasDark ? lightMore : has('dark.more-contrast') ? seen('dark.more-contrast') : dark;
  return { light, dark, lightMore, darkMore, hasDark };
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
    const sides = phoneSides(definition, id, tokens);
    files.push({ path: `swift/Brand${id.toUpperCase()}.swift`, content: swiftBrand(id, sides) }, ...mauiBrand(id, sides));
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
