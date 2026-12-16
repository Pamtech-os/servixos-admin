import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { format, isAfter, isBefore, isValid, startOfDay } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDateValue, parseDateValue, parseTypedDate } from '@/lib/date';
import { cn } from '@/lib/utils';

/*
 * Ported from the business portal (servixos-web `components/ui/date-picker.tsx`) so both apps
 * share one calendar look and behaviour. The portal's `site` theme is left out: it styles the
 * public booking website, which the admin dashboard has no part of.
 */

// ─── Styles ───────────────────────────────────────────────────────────────────

export type DatePickerSize = 'sm' | 'default' | 'lg';

const TRIGGER_SIZE: Record<DatePickerSize, string> = {
  sm: 'h-8 px-3 text-xs',
  default: 'h-10 px-3.5 text-sm',
  lg: 'px-4 py-3 text-sm',
};

const TRIGGER_BASE =
  'flex w-full items-center justify-between gap-2 rounded-xl border border-input bg-background text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

const NAV_BUTTON = 'absolute flex h-7 w-7 items-center justify-center rounded-lg border';

const CALENDAR_CLASSES: Record<string, string> = {
  weekday: 'text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]',
  day_button:
    'h-9 w-9 rounded-xl p-0 text-sm font-normal text-foreground transition-colors hover:bg-muted disabled:pointer-events-none',
  selected:
    '[&>button]:!bg-primary [&>button]:!text-primary-foreground [&>button]:hover:!bg-primary',
  today: '[&>button]:bg-muted [&>button]:font-semibold',
  outside: 'opacity-40',
  disabled: 'opacity-30',
  button_previous: cn(NAV_BUTTON, 'left-1 border-border text-muted-foreground hover:bg-muted'),
  button_next: cn(NAV_BUTTON, 'right-1 border-border text-muted-foreground hover:bg-muted'),
};

type DayMatcher = { before: Date } | { after: Date };

function bounds(min?: Date, max?: Date) {
  const earliest = min ? startOfDay(min) : undefined;
  const latest = max ? startOfDay(max) : undefined;
  const disabledDays: DayMatcher[] = [
    ...(earliest ? [{ before: earliest }] : []),
    ...(latest ? [{ after: latest }] : []),
  ];
  return { earliest, latest, disabledDays };
}

function ClearAction({ onClear }: { onClear: () => void }) {
  return (
    <div className='border-t border-border px-3 py-2 text-right'>
      <button
        type='button'
        onClick={onClear}
        className='text-xs font-medium text-muted-foreground hover:underline'
      >
        Clear date
      </button>
    </div>
  );
}

// ─── DatePicker ───────────────────────────────────────────────────────────────

export interface DatePickerProps {
  value: Date | undefined;
  onChange: (date: Date | undefined) => void;
  id?: string;
  placeholder?: string;
  /** Earliest / latest selectable day. */
  min?: Date;
  max?: Date;
  disabled?: boolean;
  /** date-fns pattern for the trigger label. */
  displayFormat?: string;
  size?: DatePickerSize;
  /** Shows a "Clear" action for optional dates. */
  clearable?: boolean;
  invalid?: boolean;
  align?: 'start' | 'center' | 'end';
  className?: string;
  'aria-label'?: string;
  /** Replaces the default trigger; must be a single element that forwards its ref (e.g. Button). */
  children?: ReactNode;
}

/** Button-triggered calendar picker, identical to the business portal's. */
export function DatePicker({
  value,
  onChange,
  id,
  placeholder = 'Pick a date',
  min,
  max,
  disabled,
  displayFormat = 'EEEE, MMMM d, yyyy',
  size = 'default',
  clearable = false,
  invalid = false,
  align = 'start',
  className,
  'aria-label': ariaLabel,
  children,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = value && isValid(value) ? value : undefined;
  const { earliest, latest, disabledDays } = bounds(min, max);

  const select = (date: Date | undefined) => {
    onChange(date);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        {children ?? (
          <button
            id={id}
            type='button'
            disabled={disabled}
            aria-label={ariaLabel}
            className={cn(
              TRIGGER_BASE,
              TRIGGER_SIZE[size],
              invalid && 'border-destructive',
              className
            )}
          >
            <span className={cn('truncate', selected ? 'text-foreground' : 'text-muted-foreground')}>
              {selected ? format(selected, displayFormat) : placeholder}
            </span>
            <CalendarDays size={size === 'sm' ? 14 : 16} className='shrink-0 text-muted-foreground' />
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent align={align} className='w-auto p-0'>
        <Calendar
          mode='single'
          selected={selected}
          defaultMonth={selected ?? earliest ?? new Date()}
          startMonth={earliest}
          endMonth={latest}
          disabled={disabledDays}
          onSelect={(date) => {
            // Clicking the selected day again would deselect it; keep the value instead.
            if (date) select(date);
          }}
          classNames={CALENDAR_CLASSES}
          autoFocus
        />
        {clearable && selected && <ClearAction onClear={() => select(undefined)} />}
      </PopoverContent>
    </Popover>
  );
}

// ─── DateValuePicker (yyyy-MM-dd strings) ─────────────────────────────────────

export interface DateValuePickerProps
  extends Omit<DatePickerProps, 'value' | 'onChange' | 'min' | 'max'> {
  /** yyyy-MM-dd, or '' when empty. */
  value: string;
  onChange: (value: string) => void;
  /** Earliest / latest selectable day as yyyy-MM-dd. */
  min?: string;
  max?: string;
}

/** DatePicker for forms that keep the date as a yyyy-MM-dd string. */
export function DateValuePicker({ value, onChange, min, max, ...props }: DateValuePickerProps) {
  return (
    <DatePicker
      {...props}
      value={parseDateValue(value)}
      onChange={(date) => onChange(date ? formatDateValue(date) : '')}
      min={parseDateValue(min)}
      max={parseDateValue(max)}
    />
  );
}

// ─── DateInputPicker (typeable, yyyy-MM-dd strings) ───────────────────────────

/** Extra patterns accepted when typing, besides the display format. */
const TYPED_FORMATS = ['yyyy-MM-dd', 'MMM d, yyyy', 'MMM d yyyy', 'd MMM yyyy', 'MMMM d, yyyy', 'd MMMM yyyy'];

export interface DateInputPickerProps
  extends Omit<DateValuePickerProps, 'children' | 'invalid'> {
  invalid?: boolean;
}

/**
 * The same calendar as DatePicker behind a text field: clicking the field opens the calendar,
 * and a date can still be typed (e.g. "Dec 16, 2026" or "2026-12-16"). Typed text is committed
 * on Enter or blur; anything unparseable or outside min/max reverts to the current value.
 */
export function DateInputPicker({
  value,
  onChange,
  id,
  placeholder = 'Pick a date',
  min,
  max,
  disabled,
  displayFormat = 'MMM d, yyyy',
  size = 'default',
  clearable = false,
  invalid = false,
  align = 'start',
  className,
  'aria-label': ariaLabel,
}: DateInputPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const selected = parseDateValue(value);
  const toText = (date: Date | undefined) => (date ? format(date, displayFormat) : '');

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => toText(selected));
  const [month, setMonth] = useState<Date | undefined>(undefined);

  // Re-sync the text when the value changes from outside (calendar pick, "Clear filters").
  const [syncedValue, setSyncedValue] = useState(value);
  if (value !== syncedValue) {
    setSyncedValue(value);
    setDraft(toText(selected));
  }

  const { earliest, latest, disabledDays } = bounds(parseDateValue(min), parseDateValue(max));
  const formats = useMemo(
    () => [displayFormat, ...TYPED_FORMATS.filter((f) => f !== displayFormat)],
    [displayFormat]
  );

  /** The typed date, if it parses and falls inside min/max. */
  const parseDraft = (text: string): Date | undefined => {
    const date = parseTypedDate(text, formats);
    if (!date) return undefined;
    if (earliest && isBefore(date, earliest)) return undefined;
    if (latest && isAfter(date, latest)) return undefined;
    return date;
  };

  const draftDate = draft ? parseDraft(draft) : undefined;

  const commit = (date: Date | undefined) => {
    const next = date ? formatDateValue(date) : '';
    setDraft(toText(date));
    if (next !== value) onChange(next);
  };

  /** Commits the typed text, or reverts it when it is not a usable date. */
  const commitDraft = () => {
    if (draft.trim() === '') commit(undefined);
    else commit(draftDate ?? selected);
  };

  const openCalendar = () => {
    if (disabled || open) return;
    setMonth(draftDate ?? selected ?? earliest ?? new Date());
    setOpen(true);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setDraft(text);
    // Let the calendar follow what is being typed.
    const date = parseDraft(text);
    if (date) setMonth(date);
    if (!open) openCalendar();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitDraft();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      openCalendar();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className={cn('relative', className)}>
          <input
            ref={inputRef}
            id={id}
            type='text'
            autoComplete='off'
            spellCheck={false}
            aria-label={ariaLabel}
            aria-haspopup='dialog'
            aria-expanded={open}
            aria-invalid={invalid || undefined}
            placeholder={placeholder}
            disabled={disabled}
            value={draft}
            onClick={openCalendar}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onBlur={commitDraft}
            className={cn(
              TRIGGER_BASE,
              TRIGGER_SIZE[size],
              size === 'sm' ? 'pr-8' : 'pr-10',
              'text-foreground placeholder:text-muted-foreground',
              invalid && 'border-destructive'
            )}
          />
          <CalendarDays
            size={size === 'sm' ? 14 : 16}
            aria-hidden
            className={cn(
              'pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground',
              size === 'sm' ? 'right-3' : 'right-3.5'
            )}
          />
        </div>
      </PopoverAnchor>
      <PopoverContent
        align={align}
        className='w-auto p-0'
        // Keep focus in the field so typing keeps working while the calendar is open.
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        // A click on the field itself is not "outside": it should keep the calendar open.
        onInteractOutside={(e) => {
          if (e.target instanceof Node && inputRef.current?.contains(e.target)) e.preventDefault();
        }}
      >
        <Calendar
          mode='single'
          selected={draftDate ?? selected}
          month={month}
          onMonthChange={setMonth}
          startMonth={earliest}
          endMonth={latest}
          disabled={disabledDays}
          onSelect={(date) => {
            // Clicking the selected day again would deselect it; keep the value instead.
            if (!date) return;
            commit(date);
            setOpen(false);
          }}
          classNames={CALENDAR_CLASSES}
        />
        {clearable && selected && (
          <ClearAction
            onClear={() => {
              commit(undefined);
              setOpen(false);
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
