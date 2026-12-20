// Minimal TOML parser for quiz files (no dependencies).
// Supports: comments, key = value, dotted keys, [table], [[array.of.tables]],
// strings ("basic", 'literal', """multi-line""", '''multi-line'''),
// integers, floats, booleans, arrays (also multi-line and nested), inline tables.
// Throws TomlError with a line number on bad input.
(function (global) {
  'use strict';

  class TomlError extends Error {
    constructor(msg, line) { super(`Řádek ${line}: ${msg}`); this.line = line; }
  }

  function parse(src) {
    src = src.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    let i = 0, line = 1;
    const root = {};
    let current = root;

    const peek = () => src[i];
    const err = (m) => { throw new TomlError(m, line); };
    const adv = () => { const c = src[i++]; if (c === '\n') line++; return c; };

    function skipWs() { while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i++; }
    function skipComment() { if (src[i] === '#') while (i < src.length && src[i] !== '\n') i++; }
    function skipWsNl() { // whitespace, newlines and comments (inside arrays)
      for (;;) { skipWs(); skipComment(); if (src[i] === '\n') { adv(); continue; } break; }
    }
    function endOfLine() {
      skipWs(); skipComment();
      if (i < src.length && src[i] !== '\n') err('Za hodnotou je nečekaný text – chybí uvozovky nebo nový řádek?');
    }

    function parseKey() {
      const parts = [];
      for (;;) {
        skipWs();
        let k = '';
        if (src[i] === '"' || src[i] === "'") k = parseString();
        else {
          while (i < src.length && /[A-Za-z0-9_\-\u00C0-\u024F]/.test(src[i])) k += src[i++];
          if (!k) err('Chybí název klíče.');
        }
        parts.push(k);
        skipWs();
        if (src[i] === '.') { i++; continue; }
        return parts;
      }
    }

    function parseString() {
      const q = src[i];
      const triple = src.substr(i, 3) === q.repeat(3);
      if (triple) {
        i += 3;
        if (src[i] === '\n') adv();
        let out = '';
        for (;;) {
          if (i >= src.length) err('Neukončený víceřádkový text (chybí ' + q.repeat(3) + ').');
          if (src.substr(i, 3) === q.repeat(3)) {
            i += 3;
            while (src[i] === q) { out += q; i++; } // allow up to 2 extra quotes
            return out;
          }
          if (q === '"' && src[i] === '\\') {
            if (src[i + 1] === '\n') { i++; while (/[\s]/.test(src[i] || '')) adv(); continue; }
            out += escape(); continue;
          }
          out += adv();
        }
      }
      i++;
      let out = '';
      for (;;) {
        if (i >= src.length || src[i] === '\n') err('Neukončený text – chybí uzavírací ' + q + '.');
        const c = src[i];
        if (c === q) { i++; return out; }
        if (q === '"' && c === '\\') { out += escape(); continue; }
        out += c; i++;
      }
    }

    function escape() {
      i++; // backslash
      const c = src[i++];
      const map = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\' };
      if (c in map) return map[c];
      if (c === 'u' || c === 'U') {
        const len = c === 'u' ? 4 : 8;
        const hex = src.substr(i, len);
        if (!/^[0-9A-Fa-f]+$/.test(hex) || hex.length !== len) err('Špatný \\u kód v textu.');
        i += len;
        return String.fromCodePoint(parseInt(hex, 16));
      }
      err('Neznámé \\' + c + ' v textu. Zpětné lomítko zapište jako \\\\.');
    }

    function parseValue() {
      skipWs();
      const c = src[i];
      if (c === '"' || c === "'") return parseString();
      if (c === '[') return parseArray();
      if (c === '{') return parseInline();
      if (src.startsWith('true', i)) { i += 4; return true; }
      if (src.startsWith('false', i)) { i += 5; return false; }
      const m = /^[+-]?(\d[\d_]*)(\.\d[\d_]*)?([eE][+-]?\d+)?/.exec(src.slice(i, i + 64));
      if (m) {
        i += m[0].length;
        const n = Number(m[0].replace(/_/g, ''));
        return n;
      }
      if (c === undefined || c === '\n') err('Chybí hodnota za =.');
      err('Neznámá hodnota. Text musí být v uvozovkách, např. "Praha".');
    }

    function parseArray() {
      i++; const arr = [];
      for (;;) {
        skipWsNl();
        if (src[i] === ']') { i++; return arr; }
        arr.push(parseValue());
        skipWsNl();
        if (src[i] === ',') { i++; continue; }
        if (src[i] === ']') { i++; return arr; }
        err('V seznamu chybí čárka nebo ].');
      }
    }

    function parseInline() {
      i++; const obj = {};
      skipWs();
      if (src[i] === '}') { i++; return obj; }
      for (;;) {
        const key = parseKey();
        skipWs(); if (src[i] !== '=') err('Chybí =.'); i++;
        setKey(obj, key, parseValue());
        skipWs();
        if (src[i] === ',') { i++; continue; }
        if (src[i] === '}') { i++; return obj; }
        err('V { } chybí čárka nebo }.');
      }
    }

    function setKey(obj, parts, val) {
      let o = obj;
      for (let k = 0; k < parts.length - 1; k++) {
        if (!(parts[k] in o)) o[parts[k]] = {};
        o = o[parts[k]];
        if (typeof o !== 'object' || Array.isArray(o)) err('Klíč "' + parts.join('.') + '" je už použitý jinak.');
      }
      const last = parts[parts.length - 1];
      if (last in o) err('Klíč "' + parts.join('.') + '" je tu dvakrát.');
      o[last] = val;
    }

    function openTable(parts, isArray) {
      let o = root;
      for (let k = 0; k < parts.length; k++) {
        const key = parts[k], isLast = k === parts.length - 1;
        if (isLast && isArray) {
          if (!(key in o)) o[key] = [];
          if (!Array.isArray(o[key])) err('"' + key + '" už je použité jako obyčejná tabulka.');
          const t = {}; o[key].push(t); return t;
        }
        if (!(key in o)) o[key] = {};
        o = o[key];
        if (Array.isArray(o)) o = o[o.length - 1];
        if (typeof o !== 'object') err('"' + key + '" už má hodnotu.');
      }
      return o;
    }

    while (i < src.length) {
      skipWs(); skipComment();
      if (i >= src.length) break;
      if (src[i] === '\n') { adv(); continue; }
      if (src[i] === '[') {
        const isArray = src[i + 1] === '[';
        i += isArray ? 2 : 1;
        const parts = parseKey();
        skipWs();
        if (src.substr(i, isArray ? 2 : 1) !== (isArray ? ']]' : ']')) err('Chybí uzavírací ' + (isArray ? ']]' : ']') + '.');
        i += isArray ? 2 : 1;
        current = openTable(parts, isArray);
        endOfLine();
        continue;
      }
      const key = parseKey();
      skipWs();
      if (src[i] !== '=') err('Za názvem "' + key.join('.') + '" chybí =.');
      i++;
      setKey(current, key, parseValue());
      endOfLine();
    }
    return root;
  }

  global.TOML = { parse, TomlError };
})(typeof window !== 'undefined' ? window : globalThis);
