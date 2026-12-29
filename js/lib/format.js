/** Подставляет значения в строки перевода: {name}, {n, plural, one {# model} few {…} other {…}}. */
export function formatText(text, values, lang) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '{') {
      out += text[i];
      continue;
    }
    const end = closing(text, i);
    out += resolve(text.slice(i + 1, end), values, lang);
    i = end;
  }
  return out;
}

function closing(text, start) {
  for (let i = start, depth = 0; i < text.length; i++) {
    if (text[i] === '{') depth++;
    if (text[i] === '}' && --depth === 0) return i;
  }
  throw new Error(`Нет закрывающей скобки: ${text}`);
}

function resolve(body, values, lang) {
  const [, name, rest] = body.match(/^\s*(\w+)\s*(?:,\s*plural\s*,([\s\S]*))?$/) ?? [];
  if (!name) return `{${body}}`;
  const value = values[name] ?? '';
  if (rest === undefined) return String(value);
  const options = {};
  for (let i = 0; i < rest.length; i++) {
    const open = rest.indexOf('{', i);
    if (open < 0) break;
    const end = closing(rest, open);
    options[rest.slice(i, open).trim()] = rest.slice(open + 1, end);
    i = end;
  }
  const form = options[`=${value}`] ?? options[new Intl.PluralRules(lang).select(value)] ?? options.other;
  return formatText(form.replaceAll('#', new Intl.NumberFormat(lang).format(value)), values, lang);
}
