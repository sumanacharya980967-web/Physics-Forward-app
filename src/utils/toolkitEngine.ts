import {
  ToolkitCalculatorDef,
  ToolkitUnitCategory,
  ToolkitUnitDef
} from '../types';

export interface SafeMathToken {
  type: 'number' | 'ident' | 'op' | 'paren';
  value: string;
}

const WHITELISTED_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'sind',
  'cosd',
  'tand',
  'sqrt',
  'abs',
  'log10',
  'ln'
]);

const WHITELISTED_BUILTINS: Record<string, number> = {
  pi: Math.PI,
  PI: Math.PI,
  e_euler: Math.E
};

/**
 * Pure tokenizer for mathematical expressions — zero eval/Function/property access.
 */
export function tokenizeMathExpression(expr: string): SafeMathToken[] {
  const tokens: SafeMathToken[] = [];
  let i = 0;
  const s = (expr || '').trim();
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    // Number literal (including decimal and scientific notation like 6.674e-11)
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        numStr += s[i++];
      }
      if (i < s.length && (s[i] === 'e' || s[i] === 'E')) {
        numStr += s[i++];
        if (i < s.length && (s[i] === '+' || s[i] === '-')) {
          numStr += s[i++];
        }
        let expDigits = '';
        while (i < s.length && /[0-9]/.test(s[i])) {
          expDigits += s[i++];
        }
        if (!expDigits) {
          throw new Error(`Malformed scientific notation near "${numStr}"`);
        }
        numStr += expDigits;
      }
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) {
        throw new Error(`Invalid numeric literal "${numStr}"`);
      }
      tokens.push({ type: 'number', value: numStr });
      continue;
    }
    // Identifier (variable or whitelisted math function)
    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[A-Za-z0-9_]/.test(s[i])) {
        ident += s[i++];
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }
    throw new Error(`Unsupported character "${ch}" in expression`);
  }
  return tokens;
}

/**
 * Validates that an Admin-configured calculator expression contains only valid syntax,
 * whitelisted math functions, and declared variable/constant names.
 */
export function validateMathExpression(
  expr: string,
  allowedIdentifiers: string[]
): { valid: boolean; error?: string } {
  if (!expr || !expr.trim()) {
    return { valid: false, error: 'Expression cannot be empty.' };
  }
  try {
    const scope: Record<string, number> = { ...WHITELISTED_BUILTINS };
    for (const id of allowedIdentifiers) {
      scope[id] = 2; // probe with safe positive non-zero value
    }
    evaluateSafeMathExpression(expr, scope, { allowTestProbe: true });
    return { valid: true };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid mathematical expression.'
    };
  }
}

/**
 * Deterministic recursive-descent evaluator over tokenized math expressions.
 */
export function evaluateSafeMathExpression(
  expr: string,
  variables: Record<string, number>,
  opts?: { allowTestProbe?: boolean }
): number {
  const tokens = tokenizeMathExpression(expr);
  if (tokens.length === 0) {
    throw new Error('Empty expression');
  }
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number => {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek()!.value === '*' || peek()!.value === '/')) {
      const op = consume().value;
      const right = parsePower();
      if (op === '/') {
        if (Math.abs(right) < 1e-300 && !opts?.allowTestProbe) {
          throw new Error('Division by zero encountered in formula evaluation.');
        }
        left = right === 0 ? 0 : left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()!.value === '^') {
      consume();
      const exponent = parsePower(); // right-associative
      return Math.pow(base, exponent);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = consume().value;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (!tok) {
      throw new Error('Unexpected end of expression');
    }
    if (tok.type === 'number') {
      consume();
      return Number(tok.value);
    }
    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const val = parseExpr();
      const close = peek();
      if (!close || close.type !== 'paren' || close.value !== ')') {
        throw new Error('Unmatched opening parenthesis "("');
      }
      consume();
      return val;
    }
    if (tok.type === 'ident') {
      consume();
      const next = peek();
      if (next && next.type === 'paren' && next.value === '(') {
        if (!WHITELISTED_FUNCTIONS.has(tok.value)) {
          throw new Error(`Function "${tok.value}" is not permitted in calculator formulas.`);
        }
        consume(); // '('
        const arg = parseExpr();
        const close = peek();
        if (!close || close.type !== 'paren' || close.value !== ')') {
          throw new Error(`Missing closing ")" for ${tok.value}(...)`);
        }
        consume();
        switch (tok.value) {
          case 'sin':
            return Math.sin(arg);
          case 'cos':
            return Math.cos(arg);
          case 'tan':
            return Math.tan(arg);
          case 'sind':
            return Math.sin((arg * Math.PI) / 180);
          case 'cosd':
            return Math.cos((arg * Math.PI) / 180);
          case 'tand':
            return Math.tan((arg * Math.PI) / 180);
          case 'sqrt':
            if (arg < 0 && !opts?.allowTestProbe) {
              throw new Error('Cannot take square root of a negative real physical quantity.');
            }
            return arg < 0 ? 0 : Math.sqrt(arg);
          case 'abs':
            return Math.abs(arg);
          case 'log10':
            if (arg <= 0 && !opts?.allowTestProbe) {
              throw new Error('Logarithm requires a strictly positive value.');
            }
            return arg <= 0 ? 0 : Math.log10(arg);
          case 'ln':
            if (arg <= 0 && !opts?.allowTestProbe) {
              throw new Error('Natural logarithm requires a strictly positive value.');
            }
            return arg <= 0 ? 0 : Math.log(arg);
        }
      }
      if (Object.prototype.hasOwnProperty.call(variables, tok.value)) {
        return variables[tok.value];
      }
      if (Object.prototype.hasOwnProperty.call(WHITELISTED_BUILTINS, tok.value)) {
        return WHITELISTED_BUILTINS[tok.value];
      }
      throw new Error(`Unknown identifier "${tok.value}" in formula expression.`);
    }
    throw new Error(`Unexpected token "${tok.value}"`);
  };

  const result = parseExpr();
  if (pos < tokens.length) {
    throw new Error(`Unexpected trailing token "${tokens[pos].value}"`);
  }
  if (!Number.isFinite(result) || Math.abs(result) > 1e300) {
    throw new Error('Calculated result is out of representable numerical range (overflow or undefined).');
  }
  return result;
}

export function formatPhysicsNumber(val: number, sigFigs = 4): string {
  if (!Number.isFinite(val)) return 'Invalid';
  if (val === 0) return '0';
  const absVal = Math.abs(val);
  if (absVal >= 1e6 || absVal < 1e-3) {
    return Number(val.toPrecision(Math.max(2, Math.min(8, sigFigs)))).toExponential(Math.max(1, sigFigs - 1));
  }
  return Number(val.toPrecision(Math.max(2, Math.min(8, sigFigs)))).toString();
}

export interface UnitConversionResult {
  success: boolean;
  error?: string;
  errorBn?: string;
  inputValue?: number;
  outputValue?: number;
  formatted?: string;
  formulaNote?: string;
  fromSymbol?: string;
  toSymbol?: string;
}

/**
 * Structured unit conversion engine separating affine temperature scales from multiplicative conversions.
 */
export function convertToolkitUnit(
  categories: ToolkitUnitCategory[],
  params: {
    categoryId: string;
    value: unknown;
    fromUnitId: string;
    toUnitId: string;
    sigFigs?: number;
  }
): UnitConversionResult {
  const sigFigs = params.sigFigs ?? 5;
  const rawStr = params.value === undefined || params.value === null ? '' : String(params.value).trim();
  const numVal = typeof params.value === 'number' ? params.value : Number(rawStr);
  if (rawStr === '' || !Number.isFinite(numVal)) {
    return {
      success: false,
      error: 'Please enter a valid finite number to convert.',
      errorBn: 'রূপান্তরের জন্য একটি সঠিক সংখ্যাসূচক মান লিখুন।'
    };
  }

  const cat = categories.find(c => c.id === params.categoryId && c.status !== 'archived');
  if (!cat) {
    return {
      success: false,
      error: 'Selected physical quantity category is unavailable.',
      errorBn: 'নির্বাচিত রাশির বিভাগটি উপলব্ধ নয়।'
    };
  }

  const fromU = cat.units.find(u => u.id === params.fromUnitId);
  const toU = cat.units.find(u => u.id === params.toUnitId);
  if (!fromU || !toU) {
    return {
      success: false,
      error: `Incompatible or unknown units (${params.fromUnitId} → ${params.toUnitId}) for ${cat.name}. Cross-dimension unit conversions are not physically valid.`,
      errorBn: `${cat.nameBn} রাশির জন্য নির্বাচিত একক দুটি সামঞ্জস্যপূর্ণ নয়। ভিন্ন ভৌত মাত্রার একক রূপান্তর করা যায় না।`
    };
  }

  const model = cat.conversionKind || cat.conversionModel || 'multiplicative';
  let result = numVal;
  let note = '';

  if (model === 'affine_temperature') {
    const fromOffset = fromU.offsetToBase ?? 0;
    const toOffset = toU.offsetToBase ?? 0;
    const inKelvin = numVal * fromU.factorToBase + fromOffset;
    if (inKelvin < -1e-9) {
      return {
        success: false,
        error: `Physically invalid temperature: ${numVal} ${fromU.symbol} is below Absolute Zero (0 K / -273.15 °C).`,
        errorBn: `অসম্ভব তাপমাত্রা: ${numVal} ${fromU.symbol} পরম শূন্য তাপমাত্রার (0 K / -273.15 °C) চেয়ে কম।`
      };
    }
    const clampedK = inKelvin < 0 ? 0 : inKelvin;
    result = (clampedK - toOffset) / toU.factorToBase;
    note = `Scale conversion via Kelvin: (${numVal} ${fromU.symbol} → ${formatPhysicsNumber(clampedK, sigFigs)} K) → ${formatPhysicsNumber(result, sigFigs)} ${toU.symbol}`;
  } else {
    if (Math.abs(toU.factorToBase) < 1e-300) {
      return {
        success: false,
        error: 'Target unit conversion factor cannot be zero.',
        errorBn: 'লক্ষ্য এককের রূপান্তর গুণক শূন্য হতে পারে না।'
      };
    }
    const baseVal = numVal * fromU.factorToBase;
    result = baseVal / toU.factorToBase;
    if (!Number.isFinite(result) || Math.abs(result) > 1e300) {
      return {
        success: false,
        error: 'Conversion overflow: resulting value exceeds numerical range.',
        errorBn: 'মান অত্যন্ত বড় হওয়ায় গণনা সীমা অতিক্রম করেছে।'
      };
    }
    const netFactor = fromU.factorToBase / toU.factorToBase;
    note = `${numVal} ${fromU.symbol} × ${formatPhysicsNumber(netFactor, 6)} = ${formatPhysicsNumber(result, sigFigs)} ${toU.symbol}`;
  }

  return {
    success: true,
    inputValue: numVal,
    outputValue: result,
    formatted: formatPhysicsNumber(result, sigFigs),
    formulaNote: note,
    fromSymbol: fromU.symbol,
    toSymbol: toU.symbol
  };
}

export interface NormalizedCalculatorInputItem {
  id: string;
  label: string;
  rawValue: number;
  unit: string;
  baseValue: number;
  baseUnit: string;
}

export interface CalculatorOutputItem {
  id: string;
  label: string;
  labelBn: string;
  symbol: string;
  value: number;
  formatted: string;
  unit: string;
  substitution: string;
}

export interface CalculatorExecutionResult {
  success: boolean;
  error?: string;
  errorBn?: string;
  normalizedInputs: NormalizedCalculatorInputItem[];
  outputs: CalculatorOutputItem[];
  assumptions: string;
}

/**
 * Runs a structured ToolkitCalculatorDef safely without executing arbitrary code.
 */
export function executeToolkitCalculator(
  def: ToolkitCalculatorDef,
  inputs: Record<string, { value: unknown; unit?: string }>,
  unitCategories: ToolkitUnitCategory[]
): CalculatorExecutionResult {
  const scopeBaseValues: Record<string, number> = {};
  const displayValues: Record<string, string> = {};
  const normalizedInputs: NormalizedCalculatorInputItem[] = [];

  for (const inp of def.inputs) {
    const entry = inputs[inp.id];
    const rawStr = entry?.value !== undefined && entry?.value !== null ? String(entry.value).trim() : '';
    const baseUnit = inp.defaultUnit || inp.defaultUnitId || '';
    const unitCatId = inp.unitCategory || inp.unitCategoryId;

    if (!rawStr) {
      if (inp.required !== false) {
        return {
          success: false,
          error: `Required field missing: ${inp.label} (${inp.symbol}).`,
          errorBn: `প্রয়োজনীয় মান অনুপস্থিত: ${inp.labelBn} (${inp.symbol})।`,
          normalizedInputs: [],
          outputs: [],
          assumptions: def.assumptions
        };
      }
      scopeBaseValues[inp.id] = 0;
      displayValues[inp.id] = '0';
      normalizedInputs.push({
        id: inp.id,
        label: inp.label,
        rawValue: 0,
        unit: baseUnit,
        baseValue: 0,
        baseUnit
      });
      continue;
    }

    const parsed = Number(rawStr);
    if (!Number.isFinite(parsed)) {
      return {
        success: false,
        error: `Invalid numeric input for ${inp.label} (${inp.symbol}).`,
        errorBn: `${inp.labelBn} (${inp.symbol})-এর মানটি সঠিক সংখ্যা নয়।`,
        normalizedInputs: [],
        outputs: [],
        assumptions: def.assumptions
      };
    }

    if (inp.allowNegative === false && parsed < 0) {
      return {
        success: false,
        error: `${inp.label} (${inp.symbol}) cannot be negative.`,
        errorBn: `${inp.labelBn} (${inp.symbol})-এর মান ঋণাত্মক হতে পারে না।`,
        normalizedInputs: [],
        outputs: [],
        assumptions: def.assumptions
      };
    }

    if (inp.allowZero === false && parsed === 0) {
      return {
        success: false,
        error: `${inp.label} (${inp.symbol}) cannot be zero (division by zero or non-physical zero).`,
        errorBn: `${inp.labelBn} (${inp.symbol})-এর মান শূন্য হতে পারে না।`,
        normalizedInputs: [],
        outputs: [],
        assumptions: def.assumptions
      };
    }

    const chosenUnit = (entry?.unit || baseUnit).trim();
    let baseValue = parsed;

    if (chosenUnit && baseUnit && chosenUnit !== baseUnit) {
      if (inp.allowedUnits && inp.allowedUnits.length > 0 && !inp.allowedUnits.includes(chosenUnit)) {
        return {
          success: false,
          error: `Incompatible unit "${chosenUnit}" for ${inp.label}. Allowed units: ${inp.allowedUnits.join(', ')}.`,
          errorBn: `${inp.labelBn}-এর জন্য "${chosenUnit}" এককটি সামঞ্জস্যপূর্ণ নয়।`,
          normalizedInputs: [],
          outputs: [],
          assumptions: def.assumptions
        };
      }
      if (unitCatId && unitCatId !== 'none') {
        const conv = convertToolkitUnit(unitCategories, {
          categoryId: unitCatId,
          value: parsed,
          fromUnitId: chosenUnit,
          toUnitId: baseUnit,
          sigFigs: 6
        });
        if (!conv.success || conv.outputValue === undefined) {
          return {
            success: false,
            error: conv.error || 'Unit conversion failed.',
            errorBn: conv.errorBn || 'একক রূপান্তর ব্যর্থ হয়েছে।',
            normalizedInputs: [],
            outputs: [],
            assumptions: def.assumptions
          };
        }
        baseValue = conv.outputValue;
      } else {
        return {
          success: false,
          error: `Unit conversion category missing for ${inp.label}.`,
          errorBn: `${inp.labelBn}-এর একক রূপান্তর ব্যবস্থা অনির্ধারিত।`,
          normalizedInputs: [],
          outputs: [],
          assumptions: def.assumptions
        };
      }
    }

    if (typeof inp.min === 'number' && baseValue < inp.min) {
      return {
        success: false,
        error: `${inp.label} (${baseValue} ${baseUnit}) is below minimum allowed physical bound (${inp.min} ${baseUnit}).`,
        errorBn: `${inp.labelBn}-এর মান অনুমোদিত সর্বনিম্ন সীমা (${inp.min} ${baseUnit}) থেকে কম।`,
        normalizedInputs: [],
        outputs: [],
        assumptions: def.assumptions
      };
    }
    if (typeof inp.max === 'number' && baseValue > inp.max) {
      return {
        success: false,
        error: `${inp.label} (${baseValue} ${baseUnit}) exceeds maximum supported bound (${inp.max} ${baseUnit}).`,
        errorBn: `${inp.labelBn}-এর মান অনুমোদিত সর্বোচ্চ সীমা (${inp.max} ${baseUnit}) অতিক্রম করেছে।`,
        normalizedInputs: [],
        outputs: [],
        assumptions: def.assumptions
      };
    }

    scopeBaseValues[inp.id] = baseValue;
    displayValues[inp.id] = formatPhysicsNumber(baseValue, 5);
    normalizedInputs.push({
      id: inp.id,
      label: inp.label,
      rawValue: parsed,
      unit: chosenUnit || baseUnit,
      baseValue,
      baseUnit
    });
  }

  // Domain-specific physical validation rules
  const rules = def.validationRules || [];
  if (rules.includes('positive_mass') && typeof scopeBaseValues.m === 'number' && scopeBaseValues.m <= 0) {
    return {
      success: false,
      error: 'Mass (m) must be strictly positive (> 0 kg).',
      errorBn: 'ভর (m) অবশ্যই শূন্যের চেয়ে বড় হতে হবে।',
      normalizedInputs: [],
      outputs: [],
      assumptions: def.assumptions
    };
  }
  if (rules.includes('positive_distance')) {
    const dist = scopeBaseValues.r ?? scopeBaseValues.d;
    if (typeof dist === 'number' && dist <= 0) {
      return {
        success: false,
        error: 'Separation / distance must be strictly positive (> 0 m) to avoid division by zero.',
        errorBn: 'দূরত্ব অবশ্যই শূন্যের চেয়ে বড় (> 0 m) হতে হবে।',
        normalizedInputs: [],
        outputs: [],
        assumptions: def.assumptions
      };
    }
  }
  if (rules.includes('positive_time') && typeof scopeBaseValues.t === 'number' && scopeBaseValues.t <= 0) {
    return {
      success: false,
      error: 'Time interval (t) must be strictly positive (> 0 s).',
      errorBn: 'সময় (t) অবশ্যই শূন্যের চেয়ে বড় (> 0 s) হতে হবে।',
      normalizedInputs: [],
      outputs: [],
      assumptions: def.assumptions
    };
  }
  if (rules.includes('positive_wavelength') && typeof scopeBaseValues.lambda === 'number' && scopeBaseValues.lambda <= 0) {
    return {
      success: false,
      error: 'Wavelength (λ) must be strictly positive (> 0 m).',
      errorBn: 'তরঙ্গদৈর্ঘ্য (λ) অবশ্যই শূন্যের চেয়ে বড় হতে হবে।',
      normalizedInputs: [],
      outputs: [],
      assumptions: def.assumptions
    };
  }
  if (rules.includes('lens_u_plus_f_nonzero')) {
    const u = scopeBaseValues.u;
    const f = scopeBaseValues.f;
    if (typeof u === 'number' && typeof f === 'number') {
      if (def.id === 'calc-lens-formula' && Math.abs(u + f) < 1e-12) {
        return {
          success: false,
          error: 'When u = -f (object at principal focus), the refracted rays emerge parallel and image forms at infinity (u + f = 0).',
          errorBn: 'বস্তু ফোকাসে থাকলে (u = -f), প্রতিবিম্ব অসীমে গঠিত হয় (u + f = 0)।',
          normalizedInputs: [],
          outputs: [],
          assumptions: def.assumptions
        };
      }
      if (def.id === 'calc-mirror-formula' && Math.abs(u - f) < 1e-12) {
        return {
          success: false,
          error: 'When u = f (object at focus), reflected rays emerge parallel and image forms at infinity (u - f = 0).',
          errorBn: 'দর্পণের ফোকাসে বস্তু থাকলে (u = f), প্রতিবিম্ব অসীমে গঠিত হয়।',
          normalizedInputs: [],
          outputs: [],
          assumptions: def.assumptions
        };
      }
    }
  }
  if (rules.includes('parallel_r_sum_nonzero')) {
    const r1 = scopeBaseValues.r1 ?? 0;
    const r2 = scopeBaseValues.r2 ?? 0;
    if (r1 <= 0 || r2 <= 0) {
      return {
        success: false,
        error: 'Resistors R₁ and R₂ must be strictly positive (> 0 Ω) for standard passive DC parallel combination.',
        errorBn: 'সমান্তরাল সমবায়ে রোধ R₁ ও R₂ অবশ্যই ধনাত্মক (> 0 Ω) হতে হবে।',
        normalizedInputs: [],
        outputs: [],
        assumptions: def.assumptions
      };
    }
  }

  const scopeVars: Record<string, number> = {
    ...(def.constantsUsed || {}),
    ...scopeBaseValues
  };

  const outputs: CalculatorOutputItem[] = [];
  for (const out of def.outputs) {
    try {
      const val = evaluateSafeMathExpression(out.expression, scopeVars);
      const sf = out.significantFigures || def.precisionDigits || 4;
      let sub = out.substitutionTemplate || out.expression;
      for (const [k, v] of Object.entries(displayValues)) {
        sub = sub.split(`{${k}}`).join(v);
      }
      outputs.push({
        id: out.id,
        label: out.label,
        labelBn: out.labelBn,
        symbol: out.symbol,
        value: val,
        formatted: formatPhysicsNumber(val, sf),
        unit: out.resultUnit || out.unit || '',
        substitution: sub
      });
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : `Calculation failed for ${out.label}.`,
        errorBn: `${out.labelBn} গণনা করা সম্ভব হয়নি (অবৈধ মান বা শূন্য দ্বারা ভাগ)।`,
        normalizedInputs: [],
        outputs: [],
        assumptions: def.assumptions
      };
    }
  }

  return {
    success: true,
    normalizedInputs,
    outputs,
    assumptions: def.assumptions
  };
}
