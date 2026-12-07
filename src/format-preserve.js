import { marked } from 'marked';

const prefixes = { title: '# ', section: '## ', subsection: '### ', quote: '> ' };

export function formatCandidates(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const candidates = [];
  // Existing Markdown blocks, inline syntax and reference definitions are left intact.
  let number = 0;
  for (const token of marked.lexer(lines.join('\n'))) {
    const parts = token.raw.replace(/\n$/, '').split('\n');
    if (token.type === 'paragraph' && token.tokens.every(item => item.type === 'text')) {
      parts.forEach((line, index) => {
        if (line.trim() === line && line && !/[\\`*_~<>\[\]|]/.test(line)) {
          candidates.push({ line: number + index, text: line });
        }
      });
    }
    number += (token.raw.match(/\n/g) || []).length;
  }
  return { lines, candidates: candidates.filter(item => lines[item.line] === item.text) };
}

export function applyFormatting(source, operations, candidates = formatCandidates(source).candidates) {
  const eligible = new Set(candidates.map(item => item.line));
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const edits = new Map();
  let hasTitle = marked.lexer(source).some(token => token.type === 'heading' && token.depth === 1);
  for (const item of operations) {
    if (!item || !eligible.has(item.line) || edits.has(item.line)) continue;
    const original = lines[item.line];
    const prefix = Object.hasOwn(prefixes,item.block) ? prefixes[item.block] : '';
    if (item.block === 'title' && hasTitle) continue;
    if (item.block === 'title') hasTitle = true;
    const emphasis = typeof item.bold === 'string' ? item.bold : '';
    let line = original;
    if (emphasis && emphasis.trim() === emphasis && original.includes(emphasis)) {
      line = line.replace(emphasis, match => '**' + match + '**');
    }
    if (item.block === 'list') edits.set(item.line, '- ' + line);
    else if (prefix) edits.set(item.line, '\n' + prefix + line + '\n');
    else if (line !== original) edits.set(item.line, line);
  }
  return lines.map((line,index) => edits.get(index) ?? line).join('\n');
}

export function localFormat(source) {
  const normalized = String(source ?? '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) return '';
  const {lines, candidates} = formatCandidates(normalized);
  const first = lines.findIndex(line => line.trim());
  const operations = candidates.flatMap(({line,text}) => {
    const trimmed = text.trim();
    if (line === first && trimmed.length <= 42 && !/[。！？.!?；;]$/.test(trimmed)) return [{line,block:'title'}];
    if (/^[•·▪▸]\s*/.test(trimmed)) return [{line,block:'list'}];
    if (trimmed.length > 58 || /[。！？.!?；;]$/.test(trimmed)) return [];
    if (/^(第[一二三四五六七八九十百\d]+[章节篇部步]|[一二三四五六七八九十]+、|0?\d+[.、\s]\s*\S|Part\s*\d+)/i.test(trimmed)) {
      return [{line,block:'section'}];
    }
    if (/^[（(][一二三四五六七八九十\d]+[）)]/.test(trimmed)) return [{line,block:'subsection'}];
    const prevBlank = line > 0 && !lines[line - 1]?.trim();
    const nextBlank = line < lines.length - 1 && !lines[line + 1]?.trim();
    if (prevBlank && nextBlank && trimmed.length >= 3 && trimmed.length <= 20 && !/→|->|-->/.test(trimmed)) {
      return [{line,block:'section'}];
    }
    return [];
  });
  return applyFormatting(normalized,operations,candidates);
}
