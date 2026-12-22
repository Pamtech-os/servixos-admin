import { memo, useId, useMemo, useState, type FC } from 'react';
import { ChevronDown, History, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import ModernSpinner from '@/components/ModernSpinner';
import { toast } from '@/lib/toast';
import { ApiError } from '@/lib/api-client';
import { formatChangeTime, formatSettingValue, jsonEqual } from '@/lib/setting-format';
import { useResetSetting, useSettingChanges, useUpdateSetting } from '@/hooks/usePlatformSettings';
import type { PlatformSetting, PlatformSettingChange } from '@/types/platform-settings';
import SettingHelp from './SettingHelp';
import { pickEditor, type AnyEditor } from './editors';

const NOTE_MAX = 500;
const CARD_HISTORY_LIMIT = 5;
const LIVE_MESSAGE = 'Live on every server within 15 seconds.';

/** For the two priority scores: the other one's value, which this one must stay below or above. */
export interface PeerConstraint {
  label: string;
  value: number;
  mustBe: 'below' | 'above';
}

const peerError = (value: unknown, peer?: PeerConstraint): string | null => {
  if (!peer || typeof value !== 'number') return null;
  const okay = peer.mustBe === 'below' ? value < peer.value : value > peer.value;
  return okay
    ? null
    : `Must stay ${peer.mustBe} ${peer.label} (${peer.value}). To widen the gap, change the one that moves away from the other first.`;
};

const apiReason = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Unable to update the platform setting. Please try again';

// ── History line ────────────────────────────────────────────────────────────

export const ChangeSummary: FC<{ change: PlatformSettingChange; setting?: PlatformSetting }> = ({ change, setting }) => (
  <>
    {change.reset ? (
      <>reset to {formatSettingValue(change.newValue, setting)}</>
    ) : (
      <>
        {formatSettingValue(change.previousValue, setting)} → {formatSettingValue(change.newValue, setting)}
      </>
    )}
  </>
);

const SettingHistory: FC<{ setting: PlatformSetting; onShowAll: (key: string) => void }> = ({ setting, onShowAll }) => {
  const [open, setOpen] = useState(false);
  // Fetched only when opened: 206 cards must not mean 206 requests.
  const { data, isLoading, isError } = useSettingChanges(
    { key: setting.key, page: 1, limit: CARD_HISTORY_LIMIT },
    open,
  );
  const panelId = useId();

  return (
    <div className='border-t border-border pt-3'>
      <button
        type='button'
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className='flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground'
      >
        <History className='h-4 w-4' />
        History
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={panelId} className='mt-2 space-y-1.5 text-sm text-muted-foreground'>
          {isLoading ? (
            <ModernSpinner size='sm' color='primary' />
          ) : isError ? (
            <p>Could not load the history.</p>
          ) : !data?.data.length ? (
            <p>Never changed. It has always used its default.</p>
          ) : (
            <>
              <ul className='space-y-1.5'>
                {data.data.map((c) => (
                  <li key={c.id} className='break-words'>
                    {formatChangeTime(c.createdAt)} · {c.adminEmail} · <ChangeSummary change={c} setting={setting} />
                    {c.note && <> · “{c.note}”</>}
                  </li>
                ))}
              </ul>
              {data.meta.total > CARD_HISTORY_LIMIT && (
                <button type='button' onClick={() => onShowAll(setting.key)} className='text-primary hover:underline'>
                  See all {data.meta.total} changes
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

// ── Confirmation dialogs ────────────────────────────────────────────────────

interface ConfirmProps {
  setting: PlatformSetting;
  onClose: () => void;
}

const NoteField: FC<{ id: string; value: string; onChange: (v: string) => void; disabled: boolean }> = ({
  id, value, onChange, disabled,
}) => (
  <div className='space-y-1.5'>
    <Label htmlFor={id}>Note (optional)</Label>
    <Textarea
      id={id}
      value={value}
      maxLength={NOTE_MAX}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      placeholder='Why this change? Kept in the history.'
      rows={2}
    />
    <p className='text-right text-xs text-muted-foreground'>{value.length}/{NOTE_MAX}</p>
  </div>
);

const ValueChange: FC<{ setting: PlatformSetting; from: unknown; to: unknown }> = ({ setting, from, to }) => (
  <div className='grid gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm sm:grid-cols-2'>
    <div>
      <p className='text-xs text-muted-foreground'>Now</p>
      <p className='break-words font-medium'>{formatSettingValue(from, setting)}</p>
    </div>
    <div>
      <p className='text-xs text-muted-foreground'>After</p>
      <p className='break-words font-medium text-primary'>{formatSettingValue(to, setting)}</p>
    </div>
  </div>
);

/** Repeats help.effect next to the old and new value: the moment it matters most. */
const ConfirmChangeDialog: FC<ConfirmProps & {
  mode: 'save' | 'reset';
  value: unknown;
  onRejected: (reason: string) => void;
}> = ({ setting, mode, value, onClose, onRejected }) => {
  const [note, setNote] = useState('');
  const update = useUpdateSetting();
  const reset = useResetSetting();
  const pending = update.isPending || reset.isPending;
  const noteId = useId();

  const confirm = async () => {
    try {
      if (mode === 'save') await update.mutateAsync({ key: setting.key, value, note });
      else await reset.mutateAsync({ key: setting.key, note });
      toast.success(mode === 'save' ? `${setting.label} saved` : `${setting.label} reset to default`, {
        description: LIVE_MESSAGE,
      });
      onClose();
    } catch (err) {
      // A 400 carries the reason from the API's check: it belongs under the field.
      if (err instanceof ApiError && err.statusCode === 400) {
        onRejected(err.message);
        onClose();
      } else {
        toast.error(apiReason(err));
      }
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{mode === 'save' ? `Change ${setting.label}?` : `Reset ${setting.label} to default?`}</DialogTitle>
          <DialogDescription>
            {mode === 'save' ? 'Every change is recorded with your email and note.' : 'The override is removed and the default applies again.'}
          </DialogDescription>
        </DialogHeader>
        <div className='space-y-4'>
          <ValueChange setting={setting} from={setting.value} to={mode === 'save' ? value : setting.defaultValue} />
          <div className='border-l-4 border-primary pl-3'>
            <p className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>What changing it does</p>
            <p className='mt-1 text-sm leading-relaxed'>{setting.help.effect}</p>
          </div>
          <NoteField id={noteId} value={note} onChange={setNote} disabled={pending} />
        </div>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={() => void confirm()} disabled={pending} className='gap-1.5'>
            {pending && <ModernSpinner size='sm' color='primary-foreground' />}
            {mode === 'save' ? 'Save change' : 'Reset to default'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ── Form ────────────────────────────────────────────────────────────────────

interface FormProps {
  setting: PlatformSetting;
  editor: AnyEditor;
  canManage: boolean;
  peer?: PeerConstraint;
  inputId: string;
}

/** Keyed by the stored value, so a save or a refetch with a new value starts it afresh. */
const SettingForm: FC<FormProps> = ({ setting, editor, canManage, peer, inputId }) => {
  const [form, setForm] = useState(() => editor.toForm(setting.value, setting));
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'save' | 'reset' | null>(null);
  const errorId = useId();

  const parsed = useMemo(() => editor.parse(form, setting), [editor, form, setting]);
  const clientError = parsed.ok ? peerError(parsed.value, peer) : parsed.error;
  const dirty = parsed.ok && !jsonEqual(parsed.value, setting.value);
  const error = serverError ?? (touched ? clientError : null);

  const onChange = (next: unknown) => {
    setForm(next);
    setTouched(true);
    setServerError(null);
  };

  return (
    <div className='space-y-3'>
      <editor.Field
        setting={setting}
        form={form}
        onChange={onChange}
        disabled={!canManage}
        invalid={!!error}
        errorId={errorId}
        inputId={inputId}
      />
      <p id={errorId} role={error ? 'alert' : undefined} className='text-sm text-destructive empty:hidden'>
        {error}
      </p>

      <p className='text-sm text-muted-foreground'>
        Default {formatSettingValue(setting.defaultValue, setting)}
        {setting.overridden && (
          <>
            {' · '}
            <span className='font-medium text-amber-600 dark:text-amber-500'>changed</span>
            {setting.updatedByEmail && setting.updatedAt && (
              <> by {setting.updatedByEmail}, {formatChangeTime(setting.updatedAt)}</>
            )}
          </>
        )}
        {setting.restartRequired && ' · applies after the API restarts'}
      </p>

      {canManage && (
        <div className='flex flex-wrap gap-2'>
          <Button onClick={() => setDialog('save')} disabled={!dirty || !!clientError}>
            Save
          </Button>
          {dirty && (
            <Button variant='ghost' onClick={() => { setForm(editor.toForm(setting.value, setting)); setTouched(false); setServerError(null); }}>
              Discard
            </Button>
          )}
          {setting.overridden && (
            <Button variant='outline' className='gap-1.5' onClick={() => setDialog('reset')}>
              <RotateCcw className='h-4 w-4' /> Reset to default
            </Button>
          )}
        </div>
      )}

      {dialog && (
        <ConfirmChangeDialog
          setting={setting}
          mode={dialog}
          value={parsed.ok ? parsed.value : undefined}
          onClose={() => setDialog(null)}
          onRejected={setServerError}
        />
      )}
    </div>
  );
};

// ── Card ────────────────────────────────────────────────────────────────────

interface SettingCardProps {
  setting: PlatformSetting;
  canManage: boolean;
  peer?: PeerConstraint;
  onShowAllHistory: (key: string) => void;
}

const SettingCard: FC<SettingCardProps> = ({ setting, canManage, peer, onShowAllHistory }) => {
  const editor = useMemo(() => pickEditor(setting), [setting]);
  const valueVersion = useMemo(() => JSON.stringify(setting.value), [setting.value]);
  const inputId = useId();

  return (
    <article id={`setting-${setting.key}`} className='space-y-3 rounded-xl border border-border bg-card p-5 shadow-sm'>
      <header className='space-y-1'>
        <div className='flex items-start justify-between gap-3'>
          <div className='flex items-center gap-1.5'>
            <Label htmlFor={inputId} className='text-base font-semibold'>{setting.label}</Label>
            <SettingHelp help={setting.help} label={setting.label} />
          </div>
          <code className='hidden shrink-0 pt-1 text-[11px] text-muted-foreground sm:block'>{setting.key}</code>
        </div>
        <p className='text-sm text-muted-foreground'>{setting.description}</p>
      </header>

      <SettingForm
        key={valueVersion}
        setting={setting}
        editor={editor}
        canManage={canManage}
        peer={peer}
        inputId={inputId}
      />

      <SettingHistory setting={setting} onShowAll={onShowAllHistory} />
    </article>
  );
};

/** Memoised: a save replaces one setting in the cache, so only its card re-renders. */
export default memo(SettingCard, (a, b) =>
  a.setting === b.setting &&
  a.canManage === b.canManage &&
  a.onShowAllHistory === b.onShowAllHistory &&
  a.peer?.value === b.peer?.value &&
  a.peer?.mustBe === b.peer?.mustBe,
);
