/* eslint-disable react-refresh/only-export-components */
import type { FC } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  durationHint,
  formatNumber,
  formatRange,
  unitScale,
  unitSuffix,
  UNLIMITED,
} from '@/lib/setting-format';
import type {
  CreditPack,
  CreditPackId,
  ModelPrice,
  ModelPriceEntry,
  PlatformSetting,
  RateLimitValue,
} from '@/types/platform-settings';

/**
 * Each editor turns a stored value into form state (strings, so half-typed numbers survive),
 * and parses it back with the same rules the API checks. The API stays the authority: its
 * reason is shown under the field when it disagrees.
 */
export type Parsed = { ok: true; value: unknown } | { ok: false; error: string };

export interface EditorProps<F> {
  setting: PlatformSetting;
  form: F;
  onChange: (form: F) => void;
  disabled: boolean;
  /** id of the element holding the error, for aria-describedby. */
  errorId: string;
  invalid: boolean;
  /** id for the first input, so the setting's name can label it. */
  inputId: string;
}

export interface Editor<F> {
  /** False when the stored value does not have the shape this editor expects. */
  accepts: (value: unknown) => boolean;
  toForm: (value: unknown, setting: PlatformSetting) => F;
  parse: (form: F, setting: PlatformSetting) => Parsed;
  Field: FC<EditorProps<F>>;
}

/** Forms are opaque to the card; each editor knows its own. */
export type AnyEditor = Editor<unknown>;
const erase = <F,>(editor: Editor<F>) => editor as unknown as AnyEditor;

// ── Parsing helpers ─────────────────────────────────────────────────────────

const ok = (value: unknown): Parsed => ({ ok: true, value });
const fail = (error: string): Parsed => ({ ok: false, error });

/** Accepts "1,000" and surrounding spaces; null for anything that is not a finite number. */
const readNumber = (raw: string): number | null => {
  const cleaned = raw.trim().replace(/,/g, '');
  if (cleaned === '' || !/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isIntIn = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

const readIntIn = (raw: string, min: number, max: number, what: string): number | string => {
  const n = readNumber(raw);
  return n !== null && isIntIn(n, min, max)
    ? n
    : `${what} must be a whole number from ${formatNumber(min)} to ${formatNumber(max)}`;
};

const readNumberIn = (raw: string, min: number, max: number, what: string): number | string => {
  const n = readNumber(raw);
  return n !== null && n >= min && n <= max
    ? n
    : `${what} must be a number from ${formatNumber(min)} to ${formatNumber(max)}`;
};

/** Floating point noise from scaling (0.07 × 100) is rounded away; real fractions are not. */
const toStored = (shown: number, scale: number) => {
  const stored = shown * scale;
  const rounded = Math.round(stored);
  return Math.abs(stored - rounded) < 1e-6 ? rounded : stored;
};

const fromStored = (stored: number, scale: number) => String(Math.round((stored / scale) * 1e6) / 1e6);

// ── Shared field ────────────────────────────────────────────────────────────

interface NumberFieldProps {
  id?: string;
  value: string;
  onChange: (raw: string) => void;
  disabled: boolean;
  invalid?: boolean;
  describedBy?: string;
  label?: string;
  prefix?: string;
  suffix?: string;
  integer?: boolean;
  className?: string;
}

const NumberField: FC<NumberFieldProps> = ({
  id, value, onChange, disabled, invalid, describedBy, label, prefix, suffix, integer, className,
}) => (
  <div className={cn('flex items-center gap-2', className)}>
    {prefix && <span className='text-sm text-muted-foreground'>{prefix}</span>}
    <Input
      id={id}
      type='text'
      inputMode={integer ? 'numeric' : 'decimal'}
      autoComplete='off'
      aria-label={label}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className='h-10 w-32 tabular-nums'
    />
    {suffix && <span className='text-sm text-muted-foreground'>{suffix}</span>}
  </div>
);

const RangeHint: FC<{ setting: PlatformSetting; raw?: string }> = ({ setting, raw }) => {
  const range = formatRange(setting);
  const suffix = unitSuffix(setting.unit);
  const n = raw === undefined ? null : readNumber(raw);
  const hint = n === null ? null : durationHint(setting.unit, n * unitScale(setting.unit));
  return (
    <span className='text-sm text-muted-foreground'>
      {[suffix || setting.unit, range].filter(Boolean).join(' · ')}
      {hint && <span className='ml-1'>(≈ {hint})</span>}
    </span>
  );
};

// ── integer ─────────────────────────────────────────────────────────────────

interface IntegerForm {
  raw: string;
  unlimited: boolean;
}

const integerEditor: Editor<IntegerForm> = {
  accepts: (v) => typeof v === 'number',
  toForm: (value, s) => {
    const n = value as number;
    if (s.allowUnlimited && n === UNLIMITED) {
      // Keep a finite number ready for when the switch is turned off.
      const fallback = typeof s.defaultValue === 'number' && s.defaultValue !== UNLIMITED ? s.defaultValue : s.min ?? 0;
      return { raw: fromStored(fallback, unitScale(s.unit)), unlimited: true };
    }
    return { raw: fromStored(n, unitScale(s.unit)), unlimited: false };
  },
  parse: (form, s) => {
    if (form.unlimited && s.allowUnlimited) return ok(UNLIMITED);
    const shown = readNumber(form.raw);
    const scale = unitScale(s.unit);
    const min = s.min ?? Number.MIN_SAFE_INTEGER;
    const max = s.max ?? Number.MAX_SAFE_INTEGER;
    const message = `Enter a whole number from ${formatRange(s) ?? 'the allowed range'}${
      scale === 1 ? '' : ` ${unitSuffix(s.unit)}`
    }`;
    if (shown === null) return fail(message);
    // Bytes are typed as MB; any fraction of a byte is rounded away.
    const stored = s.unit === 'bytes' ? Math.round(shown * scale) : toStored(shown, scale);
    return isIntIn(stored, min, max) ? ok(stored) : fail(message);
  },
  Field: ({ setting, form, onChange, disabled, invalid, errorId, inputId }) => (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
      {!form.unlimited && (
        <>
          <NumberField
            id={inputId}
            integer={setting.unit !== 'bytes' && setting.unit !== 'usd_cents'}
            value={form.raw}
            onChange={(raw) => onChange({ ...form, raw })}
            disabled={disabled}
            invalid={invalid}
            describedBy={errorId}
            prefix={setting.unit === 'usd_cents' ? '$' : undefined}
          />
          <RangeHint setting={setting} raw={form.raw} />
        </>
      )}
      {setting.allowUnlimited && (
        <label className='flex items-center gap-2 text-sm font-medium'>
          <Switch
            id={form.unlimited ? inputId : undefined}
            checked={form.unlimited}
            disabled={disabled}
            onCheckedChange={(unlimited) => onChange({ ...form, unlimited })}
          />
          Unlimited
        </label>
      )}
    </div>
  ),
};

// ── number ──────────────────────────────────────────────────────────────────

const decimalEditor: Editor<string> = {
  accepts: (v) => typeof v === 'number',
  toForm: (value, s) => fromStored(value as number, unitScale(s.unit)),
  parse: (raw, s) => {
    const shown = readNumber(raw);
    const stored = shown === null ? null : toStored(shown, unitScale(s.unit));
    const inRange = stored !== null && (s.min === null || stored >= s.min) && (s.max === null || stored <= s.max);
    return inRange ? ok(stored) : fail(`Enter a number from ${formatRange(s) ?? 'the allowed range'}`);
  },
  Field: ({ setting, form, onChange, disabled, invalid, errorId, inputId }) => (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
      <NumberField
        id={inputId}
        value={form}
        onChange={onChange}
        disabled={disabled}
        invalid={invalid}
        describedBy={errorId}
        prefix={setting.unit === 'usd' || setting.unit === 'usd_cents' ? '$' : undefined}
      />
      <RangeHint setting={setting} raw={form} />
    </div>
  ),
};

// ── boolean ─────────────────────────────────────────────────────────────────

const booleanEditor: Editor<boolean> = {
  accepts: (v) => typeof v === 'boolean',
  toForm: (value) => value as boolean,
  parse: (form) => ok(form),
  Field: ({ form, onChange, disabled, inputId }) => (
    <label className='flex items-center gap-2 text-sm font-medium'>
      <Switch id={inputId} checked={form} disabled={disabled} onCheckedChange={onChange} />
      {form ? 'On' : 'Off'}
    </label>
  ),
};

// ── rateLimits.* ────────────────────────────────────────────────────────────

interface RateLimitForm {
  limit: string;
  windowSeconds: string;
}

const rateLimitEditor: Editor<RateLimitForm> = {
  accepts: (v) => isRecord(v) && typeof v.limit === 'number' && typeof v.windowSeconds === 'number',
  toForm: (value) => {
    const v = value as RateLimitValue;
    return { limit: String(v.limit), windowSeconds: String(v.windowSeconds) };
  },
  parse: (form) => {
    const limit = readIntIn(form.limit, 1, 100_000, 'Requests');
    if (typeof limit === 'string') return fail(limit);
    const windowSeconds = readIntIn(form.windowSeconds, 1, 86_400, 'Seconds');
    if (typeof windowSeconds === 'string') return fail(windowSeconds);
    return ok({ limit, windowSeconds } satisfies RateLimitValue);
  },
  Field: ({ form, onChange, disabled, invalid, errorId, inputId }) => {
    const seconds = readNumber(form.windowSeconds);
    const hint = seconds === null ? null : durationHint('seconds', seconds);
    return (
      <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
        <NumberField
          id={inputId}
          integer
          label='Requests'
          value={form.limit}
          onChange={(limit) => onChange({ ...form, limit })}
          disabled={disabled}
          invalid={invalid}
          describedBy={errorId}
          suffix='requests per'
        />
        <NumberField
          integer
          label='Window in seconds'
          value={form.windowSeconds}
          onChange={(windowSeconds) => onChange({ ...form, windowSeconds })}
          disabled={disabled}
          invalid={invalid}
          describedBy={errorId}
          suffix='seconds'
        />
        {hint && <span className='text-sm text-muted-foreground'>(≈ {hint})</span>}
        <span className='w-full text-xs text-muted-foreground'>
          Requests 1 to 100,000 · window 1 to 86,400 seconds · per IP address
        </span>
      </div>
    );
  },
};

// ── aiCredits.packs ─────────────────────────────────────────────────────────

const PACK_IDS: readonly CreditPackId[] = ['small', 'medium', 'large'];
const PACK_LABELS: Record<CreditPackId, string> = { small: 'Small', medium: 'Medium', large: 'Large' };

interface PackRow {
  id: CreditPackId;
  credits: string;
  /** Dollars, as typed. */
  price: string;
}

const packsEditor: Editor<PackRow[]> = {
  accepts: (v) =>
    Array.isArray(v) &&
    v.length === PACK_IDS.length &&
    v.every((p, i) => isRecord(p) && p.id === PACK_IDS[i] && typeof p.credits === 'number' && typeof p.priceUsd === 'number'),
  toForm: (value) =>
    (value as CreditPack[]).map((p) => ({ id: p.id, credits: String(p.credits), price: fromStored(p.priceUsd, 100) })),
  parse: (rows) => {
    const packs: CreditPack[] = [];
    for (const row of rows) {
      const name = PACK_LABELS[row.id];
      const credits = readIntIn(row.credits, 1, 1_000_000, `${name}: credits`);
      if (typeof credits === 'string') return fail(credits);
      const dollars = readNumber(row.price);
      const cents = dollars === null ? null : toStored(dollars, 100);
      if (cents === null || !isIntIn(cents, 50, 10_000_000)) {
        return fail(`${name}: price must be from $0.50 to $100,000.00, in whole cents`);
      }
      packs.push({ id: row.id, credits, priceUsd: cents });
    }
    return ok(packs);
  },
  Field: ({ form, onChange, disabled, invalid, errorId, inputId }) => {
    const set = (i: number, patch: Partial<PackRow>) =>
      onChange(form.map((row, j) => (j === i ? { ...row, ...patch } : row)));
    return (
      <div className='space-y-2'>
        {form.map((row, i) => (
          <div key={row.id} className='flex flex-wrap items-center gap-x-3 gap-y-1'>
            <span className='w-16 text-sm font-medium'>{PACK_LABELS[row.id]}</span>
            <NumberField
              id={i === 0 ? inputId : undefined}
              integer
              label={`${PACK_LABELS[row.id]} pack credits`}
              value={row.credits}
              onChange={(credits) => set(i, { credits })}
              disabled={disabled}
              invalid={invalid}
              describedBy={errorId}
              suffix='credits for'
            />
            <NumberField
              label={`${PACK_LABELS[row.id]} pack price in US dollars`}
              value={row.price}
              onChange={(price) => set(i, { price })}
              disabled={disabled}
              invalid={invalid}
              describedBy={errorId}
              prefix='$'
            />
          </div>
        ))}
        <p className='text-xs text-muted-foreground'>Credits 1 to 1,000,000 · price $0.50 to $100,000 (sent in cents)</p>
      </div>
    );
  },
};

// ── Fixed-key number records: aiCredits.estimates, aiCredits.fallbackModelPrice ──

interface KeyedConfig {
  keys: readonly string[];
  labels?: Readonly<Record<string, string>>;
  integer: boolean;
  min: number;
  max: number;
  suffix: string;
  note: string;
}

type KeyedForm = Record<string, string>;

const keyedEditor = (cfg: KeyedConfig): Editor<KeyedForm> => ({
  accepts: (v) => isRecord(v) && cfg.keys.every((k) => typeof v[k] === 'number'),
  toForm: (value) => Object.fromEntries(cfg.keys.map((k) => [k, String((value as Record<string, number>)[k])])),
  parse: (form) => {
    const out: Record<string, number> = {};
    for (const k of cfg.keys) {
      const what = cfg.labels?.[k] ?? k;
      const n = cfg.integer ? readIntIn(form[k] ?? '', cfg.min, cfg.max, what) : readNumberIn(form[k] ?? '', cfg.min, cfg.max, what);
      if (typeof n === 'string') return fail(n);
      out[k] = n;
    }
    return ok(out);
  },
  Field: ({ form, onChange, disabled, invalid, errorId, inputId }) => (
    <div className='space-y-2'>
      <div className='grid gap-x-4 gap-y-2 sm:grid-cols-2'>
        {cfg.keys.map((k, i) => {
          const label = cfg.labels?.[k] ?? k;
          return (
            <label key={k} className='flex items-center justify-between gap-3 text-sm'>
              <span className='font-medium'>{label}</span>
              <NumberField
                id={i === 0 ? inputId : undefined}
                integer={cfg.integer}
                label={label}
                value={form[k] ?? ''}
                onChange={(raw) => onChange({ ...form, [k]: raw })}
                disabled={disabled}
                invalid={invalid}
                describedBy={errorId}
                suffix={cfg.suffix}
              />
            </label>
          );
        })}
      </div>
      <p className='text-xs text-muted-foreground'>{cfg.note}</p>
    </div>
  ),
});

const MODEL_PRICE_FIELDS = ['input', 'output', 'cacheWrite', 'cacheRead'] as const satisfies readonly (keyof ModelPrice)[];
const MODEL_PRICE_LABELS: Record<keyof ModelPrice, string> = {
  input: 'Input',
  output: 'Output',
  cacheWrite: 'Cache write',
  cacheRead: 'Cache read',
};

const estimatesEditor = keyedEditor({
  keys: ['advisor', 'learning', 'guidance-plan', 'contract', 'price-estimate'],
  labels: {
    advisor: 'Advisor',
    learning: 'Learning',
    'guidance-plan': 'Guidance plan',
    contract: 'Contract',
    'price-estimate': 'Price estimate',
  },
  integer: true,
  min: 0,
  max: 10_000,
  suffix: 'credits',
  note: 'Whole numbers from 0 to 10,000. Shown before an action runs; real charges come from token usage.',
});

const modelPriceEditor = keyedEditor({
  keys: MODEL_PRICE_FIELDS,
  labels: MODEL_PRICE_LABELS,
  integer: false,
  min: 0,
  max: 10_000,
  suffix: 'USD',
  note: 'US dollars per million tokens, 0 to 10,000.',
});

// ── aiCredits.alertThresholds ───────────────────────────────────────────────

const MAX_THRESHOLDS = 3;

const thresholdsEditor: Editor<string[]> = {
  accepts: (v) => Array.isArray(v) && v.every((n) => typeof n === 'number'),
  toForm: (value) => (value as number[]).map(String),
  parse: (form) => {
    if (form.length < 1 || form.length > MAX_THRESHOLDS) return fail('Enter 1 to 3 percentages');
    const out: number[] = [];
    for (const raw of form) {
      const n = readIntIn(raw, 1, 100, 'Each threshold');
      if (typeof n === 'string') return fail(n);
      if (out.length && n <= out[out.length - 1]) return fail('Thresholds must be in increasing order');
      out.push(n);
    }
    return ok(out);
  },
  Field: ({ form, onChange, disabled, invalid, errorId, inputId }) => (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center gap-2'>
        {form.map((raw, i) => (
          <div key={i} className='flex items-center gap-1 rounded-full border border-border py-1 pl-1 pr-2'>
            <Input
              id={i === 0 ? inputId : undefined}
              type='text'
              inputMode='numeric'
              aria-label={`Threshold ${i + 1} in percent`}
              aria-invalid={invalid || undefined}
              aria-describedby={errorId}
              value={raw}
              disabled={disabled}
              onChange={(e) => onChange(form.map((v, j) => (j === i ? e.target.value : v)))}
              className='h-8 w-16 rounded-full text-center tabular-nums'
            />
            <span className='text-sm text-muted-foreground'>%</span>
            {form.length > 1 && !disabled && (
              <button
                type='button'
                aria-label={`Remove threshold ${i + 1}`}
                onClick={() => onChange(form.filter((_, j) => j !== i))}
                className='rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
              >
                <X className='h-3.5 w-3.5' />
              </button>
            )}
          </div>
        ))}
        {form.length < MAX_THRESHOLDS && !disabled && (
          <Button type='button' variant='outline' size='sm' className='gap-1 rounded-full' onClick={() => onChange([...form, ''])}>
            <Plus className='h-3.5 w-3.5' /> Add
          </Button>
        )}
      </div>
      <p className='text-xs text-muted-foreground'>1 to 3 increasing whole percentages from 1 to 100.</p>
    </div>
  ),
};

// ── aiCredits.modelPrices ───────────────────────────────────────────────────

const PREFIX_PATTERN = /^[a-z0-9][a-z0-9.-]{1,99}$/;
const MAX_MODEL_ROWS = 100;

interface ModelPriceRow extends Record<keyof ModelPrice, string> {
  /** Stable React key; never sent. */
  rowId: number;
  prefix: string;
}

let nextRowId = 0;
const newRow = (prefix = '', price?: ModelPrice): ModelPriceRow => ({
  rowId: nextRowId++,
  prefix,
  input: price ? String(price.input) : '',
  output: price ? String(price.output) : '',
  cacheWrite: price ? String(price.cacheWrite) : '',
  cacheRead: price ? String(price.cacheRead) : '',
});

const modelPricesEditor: Editor<ModelPriceRow[]> = {
  accepts: (v) =>
    Array.isArray(v) &&
    v.every((e) => Array.isArray(e) && e.length === 2 && typeof e[0] === 'string' && modelPriceEditor.accepts(e[1])),
  toForm: (value) => (value as ModelPriceEntry[]).map(([prefix, price]) => newRow(prefix, price)),
  parse: (rows) => {
    if (rows.length < 1 || rows.length > MAX_MODEL_ROWS) return fail('Enter 1 to 100 model prices');
    const seen = new Set<string>();
    const entries: ModelPriceEntry[] = [];
    for (const row of rows) {
      const prefix = row.prefix.trim();
      if (!PREFIX_PATTERN.test(prefix)) {
        return fail(`"${prefix || '(empty)'}" is not a lowercase model id prefix (letters, digits, dots and dashes)`);
      }
      if (seen.has(prefix)) return fail(`${prefix} is listed twice`);
      seen.add(prefix);
      const price = {} as ModelPrice;
      for (const f of MODEL_PRICE_FIELDS) {
        const n = readNumberIn(row[f], 0, 10_000, `${prefix}: ${MODEL_PRICE_LABELS[f].toLowerCase()}`);
        if (typeof n === 'string') return fail(n);
        price[f] = n;
      }
      entries.push([prefix, price]);
    }
    return ok(entries);
  },
  Field: ({ form, onChange, disabled, invalid, errorId, inputId }) => {
    const set = (rowId: number, patch: Partial<ModelPriceRow>) =>
      onChange(form.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
    const cell = 'h-9 tabular-nums';
    return (
      <div className='space-y-2'>
        <div className='overflow-x-auto rounded-lg border border-border'>
          <table className='w-full min-w-[640px] text-sm'>
            <thead className='bg-muted/50 text-xs text-muted-foreground'>
              <tr>
                <th className='px-2 py-2 text-left font-medium'>Model id prefix</th>
                {MODEL_PRICE_FIELDS.map((f) => (
                  <th key={f} className='px-2 py-2 text-left font-medium'>{MODEL_PRICE_LABELS[f]}</th>
                ))}
                <th className='w-10' aria-label='Remove' />
              </tr>
            </thead>
            <tbody>
              {form.map((row, i) => (
                <tr key={row.rowId} className='border-t border-border'>
                  <td className='px-2 py-1.5'>
                    <Input
                      id={i === 0 ? inputId : undefined}
                      aria-label={`Row ${i + 1} model id prefix`}
                      aria-invalid={invalid || undefined}
                      aria-describedby={errorId}
                      autoComplete='off'
                      spellCheck={false}
                      value={row.prefix}
                      disabled={disabled}
                      onChange={(e) => set(row.rowId, { prefix: e.target.value })}
                      className={cn(cell, 'min-w-[11rem] font-mono text-xs')}
                    />
                  </td>
                  {MODEL_PRICE_FIELDS.map((f) => (
                    <td key={f} className='px-2 py-1.5'>
                      <Input
                        type='text'
                        inputMode='decimal'
                        aria-label={`Row ${i + 1} ${MODEL_PRICE_LABELS[f].toLowerCase()} price`}
                        aria-invalid={invalid || undefined}
                        aria-describedby={errorId}
                        value={row[f]}
                        disabled={disabled}
                        onChange={(e) => set(row.rowId, { [f]: e.target.value })}
                        className={cn(cell, 'w-20')}
                      />
                    </td>
                  ))}
                  <td className='px-1 py-1.5'>
                    {!disabled && form.length > 1 && (
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon'
                        aria-label={`Remove ${row.prefix || `row ${i + 1}`}`}
                        onClick={() => onChange(form.filter((r) => r.rowId !== row.rowId))}
                        className='h-8 w-8 text-muted-foreground hover:text-destructive'
                      >
                        <Trash2 className='h-4 w-4' />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <p className='text-xs text-muted-foreground'>
            US dollars per million tokens. The longest prefix that matches a model id wins.
          </p>
          {!disabled && form.length < MAX_MODEL_ROWS && (
            <Button type='button' variant='outline' size='sm' className='gap-1' onClick={() => onChange([...form, newRow()])}>
              <Plus className='h-3.5 w-3.5' /> Add model
            </Button>
          )}
        </div>
      </div>
    );
  },
};

// ── Any other JSON: a text box showing the shape ────────────────────────────

const rawJsonEditor: Editor<string> = {
  accepts: () => true,
  toForm: (value) => JSON.stringify(value, null, 2),
  parse: (raw) => {
    try {
      return ok(JSON.parse(raw) as unknown);
    } catch {
      return fail('This is not valid JSON');
    }
  },
  Field: ({ setting, form, onChange, disabled, invalid, errorId, inputId }) => (
    <div className='space-y-1.5'>
      <Textarea
        id={inputId}
        spellCheck={false}
        aria-invalid={invalid || undefined}
        aria-describedby={errorId}
        value={form}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        rows={Math.min(12, form.split('\n').length + 1)}
        className='font-mono text-xs'
      />
      {setting.shape && <p className='font-mono text-xs text-muted-foreground'>{setting.shape}</p>}
    </div>
  ),
};

// ── Registry ────────────────────────────────────────────────────────────────

const JSON_EDITORS: Readonly<Record<string, AnyEditor>> = {
  'aiCredits.packs': erase(packsEditor),
  'aiCredits.estimates': erase(estimatesEditor),
  'aiCredits.alertThresholds': erase(thresholdsEditor),
  'aiCredits.modelPrices': erase(modelPricesEditor),
  'aiCredits.fallbackModelPrice': erase(modelPriceEditor),
};

const RAW_JSON = erase(rawJsonEditor);

/** The editor for a setting, from its own type and key; the JSON text box when the value does not fit. */
export const pickEditor = (s: PlatformSetting): AnyEditor => {
  const editor =
    s.type === 'boolean'
      ? erase(booleanEditor)
      : s.type === 'integer'
        ? erase(integerEditor)
        : s.type === 'number'
          ? erase(decimalEditor)
          : s.key.startsWith('rateLimits.')
            ? erase(rateLimitEditor)
            : (JSON_EDITORS[s.key] ?? RAW_JSON);
  return editor.accepts(s.value) ? editor : RAW_JSON;
};
