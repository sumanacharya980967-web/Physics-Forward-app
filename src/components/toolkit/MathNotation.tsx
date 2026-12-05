import React from 'react';

interface MathNotationProps {
  expression: string;
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  className?: string;
}

const SYMBOL_MAP: Record<string, string> = {
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\delta': 'δ',
  '\\Delta': 'Δ',
  '\\epsilon': 'ε',
  '\\varepsilon': 'ε',
  '\\theta': 'θ',
  '\\lambda': 'λ',
  '\\mu': 'μ',
  '\\nu': 'ν',
  '\\pi': 'π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\tau': 'τ',
  '\\phi': 'φ',
  '\\Phi': 'Φ',
  '\\omega': 'ω',
  '\\Omega': 'Ω',
  '\\times': '×',
  '\\cdot': '·',
  '\\pm': '±',
  '\\approx': '≈',
  '\\le': '≤',
  '\\ge': '≥',
  '\\neq': '≠',
  '\\to': '→',
  '\\infty': '∞'
};

function replaceLatexSymbols(text: string): string {
  let out = text;
  Object.entries(SYMBOL_MAP).forEach(([k, v]) => {
    out = out.split(k).join(v);
  });
  return out;
}

function readBracedGroup(str: string, startIndex: number): { content: string; endIndex: number } | null {
  if (str[startIndex] !== '{') return null;
  let depth = 0;
  for (let i = startIndex; i < str.length; i++) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: str.slice(startIndex + 1, i), endIndex: i + 1 };
      }
    }
  }
  return null;
}

function renderInlineMath(raw: string, keyPrefix: string): React.ReactNode[] {
  const input = replaceLatexSymbols(raw);
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let buffer = '';

  const flushBuffer = () => {
    if (buffer) {
      nodes.push(<span key={`${keyPrefix}-txt-${nodes.length}`}>{buffer}</span>);
      buffer = '';
    }
  };

  while (i < input.length) {
    if (input.startsWith('\\frac', i)) {
      const g1 = readBracedGroup(input, i + 5);
      const g2 = g1 ? readBracedGroup(input, g1.endIndex) : null;
      if (g1 && g2) {
        flushBuffer();
        nodes.push(
          <span
            key={`${keyPrefix}-frac-${nodes.length}`}
            className="inline-flex flex-col items-center align-middle mx-1 leading-tight"
          >
            <span className="px-1 border-b border-current text-[0.82em] font-semibold">
              {renderInlineMath(g1.content, `${keyPrefix}-n-${i}`)}
            </span>
            <span className="px-1 text-[0.82em] font-semibold">
              {renderInlineMath(g2.content, `${keyPrefix}-d-${i}`)}
            </span>
          </span>
        );
        i = g2.endIndex;
        continue;
      }
    }

    if (input.startsWith('\\vec', i)) {
      const g1 = readBracedGroup(input, i + 4);
      if (g1) {
        flushBuffer();
        nodes.push(
          <span key={`${keyPrefix}-vec-${nodes.length}`} className="inline-flex flex-col items-center leading-none mx-0.5">
            <span className="text-[0.65em] -mb-0.5 select-none">→</span>
            <span>{renderInlineMath(g1.content, `${keyPrefix}-v-${i}`)}</span>
          </span>
        );
        i = g1.endIndex;
        continue;
      }
    }

    if (input.startsWith('\\sqrt', i)) {
      const g1 = readBracedGroup(input, i + 5);
      if (g1) {
        flushBuffer();
        nodes.push(
          <span key={`${keyPrefix}-sqrt-${nodes.length}`} className="inline-flex items-baseline mx-0.5">
            <span className="font-semibold">√</span>
            <span className="border-t border-current px-0.5">
              {renderInlineMath(g1.content, `${keyPrefix}-sq-${i}`)}
            </span>
          </span>
        );
        i = g1.endIndex;
        continue;
      }
    }

    if (input[i] === '^' || input[i] === '_') {
      const isSup = input[i] === '^';
      flushBuffer();
      if (input[i + 1] === '{') {
        const grp = readBracedGroup(input, i + 1);
        if (grp) {
          const Tag = isSup ? 'sup' : 'sub';
          nodes.push(
            <Tag key={`${keyPrefix}-${isSup ? 'sup' : 'sub'}-${nodes.length}`} className="text-[0.72em] font-semibold mx-[0.5px]">
              {renderInlineMath(grp.content, `${keyPrefix}-sc-${i}`)}
            </Tag>
          );
          i = grp.endIndex;
          continue;
        }
      } else if (i + 1 < input.length) {
        // Read single alphanumeric token or signed exponent chunk like 10^-11
        let end = i + 1;
        if (input[end] === '-' || input[end] === '+') end++;
        while (end < input.length && /[a-zA-Z0-9]/.test(input[end])) end++;
        const chunk = input.slice(i + 1, end);
        const Tag = isSup ? 'sup' : 'sub';
        nodes.push(
          <Tag key={`${keyPrefix}-${isSup ? 'sup' : 'sub'}-${nodes.length}`} className="text-[0.72em] font-semibold mx-[0.5px]">
            {chunk}
          </Tag>
        );
        i = end;
        continue;
      }
    }

    buffer += input[i];
    i++;
  }

  flushBuffer();
  return nodes;
}

export const MathNotation: React.FC<MathNotationProps> = ({
  expression,
  size = 'md',
  block = false,
  className = ''
}) => {
  const lines = String(expression || '')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

  const sizeClass =
    size === 'sm'
      ? 'text-xs sm:text-sm'
      : size === 'lg'
      ? 'text-lg sm:text-xl'
      : 'text-sm sm:text-base';

  const ariaPlain = replaceLatexSymbols(expression).replace(/[{}]/g, '');

  if (block || lines.length > 1) {
    return (
      <div
        role="math"
        aria-label={ariaPlain}
        className={`font-mono font-bold tracking-tight text-neutral-900 dark:text-amber-300 space-y-1.5 ${sizeClass} ${className}`}
      >
        {lines.map((line, idx) => (
          <div key={idx} className="leading-relaxed break-words">
            {renderInlineMath(line, `line-${idx}`)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <span
      role="math"
      aria-label={ariaPlain}
      className={`font-mono font-bold tracking-tight text-neutral-900 dark:text-amber-300 leading-relaxed break-words ${sizeClass} ${className}`}
    >
      {renderInlineMath(lines[0] || '', 'single')}
    </span>
  );
};
