// A deliberately small token reader for static module syntax. Do not execute
// transforms or project config. Any unsupported dependency expression is a gap.
function tokenize(text, problem) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    if (tokens.length >= 100000) {
      problem('token limit reached');
      break;
    }
    const start = i;
    const c = text[i++];
    if (/\s/.test(c)) continue;
    if (c === '/' && text[i] === '/') {
      while (i < text.length && !/[\n\r\u2028\u2029]/.test(text[i])) i++;
      continue;
    }
    if (c === '/' && text[i] === '*') {
      const end = text.indexOf('*/', i + 1);
      if (end < 0) { problem('unclosed block comment'); break; }
      i = end + 2;
      continue;
    }
    // Skip a regex literal only in an expression-start position. Track character
    // classes so quoted text and slashes in a pattern cannot consume later imports.
    if (c === '/' && (!tokens.length || ['=', '(', ',', '[', ':', 'return', '=>', '!', '?', '||', '&&'].includes(tokens.at(-1)))) {
      let bracket = false, closed = false;
      while (i < text.length && !/[\n\r]/.test(text[i])) {
        const ch = text[i++];
        if (ch === '\\') i++;
        else if (ch === '[') bracket = true;
        else if (ch === ']') bracket = false;
        else if (ch === '/' && !bracket) { closed = true; break; }
      }
      if (!closed) problem('unsupported regular expression');
      tokens.push({ quoted: false });
      continue;
    }
    if (c === '"' || c === "'" || c === '\x60') {
      while (i < text.length && text[i] !== c) {
        if (text[i] === '\\') i++;
        else if (c !== '\x60' && /[\r\n]/.test(text[i])) {
          problem('unsupported string literal');
          return tokens;
        }
        i++;
      }
      if (i >= text.length) { problem('unclosed string literal'); break; }
      const value = text.slice(start + 1, i++);
      if (c === '\x60' && value.includes('$' + '{') && /\b(?:import|require)\b/.test(value))
        problem('dependency inside template expression');
      tokens.push({ value, quoted: c !== '\x60' });
      continue;
    }
    if (['=>', '||', '&&'].includes(c + text[i])) i++;
    if (/[\w$]/.test(c)) {
      while (i < text.length && /[\w$]/.test(text[i])) i++;
    }
    tokens.push(text.slice(start, i));
  }
  return tokens;
}

export function importSpecifiers(text, problem) {
  const tokens = tokenize(text, problem);
  const imports = new Set();
  function add(token) {
    if (!token?.quoted || !token.value || token.value.includes('\\')) {
      problem('unsupported module specifier');
    } else {
      imports.add(token.value);
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    const keyword = tokens[i];
    if (!['import', 'export', 'require'].includes(keyword)) continue;
    let j = i + 1;
    if (tokens[j] === ':') continue; // object key, e.g. conditional exports
    if (keyword !== 'export' && tokens[j] === '(') {
      if (tokens[j + 1]?.quoted && tokens[j + 2] === ')') add(tokens[j + 1]);
      else problem('computed dynamic import or require');
      continue;
    }
    if (keyword === 'require') {
      // A captured require can be called under another name.
      problem('unsupported require expression');
      continue;
    }
    if (keyword === 'import' && tokens[j] === '.') {
      if (tokens[j + 2] === '[') problem('computed import.meta property');
      if (tokens[j + 2] === '.' && String(tokens[j + 3]).startsWith('glob'))
        problem('import.meta.glob');
      continue;
    }
    if (keyword === 'import' && tokens[j]?.quoted) { add(tokens[j]); continue; }
    if (tokens[j] === 'type' && tokens[j + 1] !== 'from') j++;
    if (keyword === 'export' && !['{', '*'].includes(tokens[j])) continue;
    // Default, namespace and named bindings, including type-only re-exports.
    if (keyword === 'import' && !['{', '*'].includes(tokens[j])) {
      j++;
      if (tokens[j] === ',') j++;
    }
    if (tokens[j] === '*') {
      j++;
      if (tokens[j] === 'as') j += 2;
    } else if (tokens[j] === '{') {
      while (j < tokens.length && !['}', ';', 'import', 'export'].includes(tokens[j])) j++;
      if (tokens[j] !== '}') { problem('unsupported module bindings'); continue; }
      j++;
    }
    if (tokens[j] === 'from') add(tokens[j + 1]);
    else if (keyword === 'import') problem('unsupported import declaration');
  }
  return imports;
}
