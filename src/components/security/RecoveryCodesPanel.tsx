import { memo, useId, type FC } from 'react';
import { Copy, Download, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { toast } from '@/lib/toast';

interface RecoveryCodesPanelProps {
  codes: readonly string[];
  acknowledged: boolean;
  onAcknowledgedChange: (value: boolean) => void;
}

const FILENAME = 'servixos-admin-recovery-codes.txt';

function buildFile(codes: readonly string[]): string {
  return [
    'Servix OS Admin — two-factor recovery codes',
    `Generated: ${new Date().toISOString()}`,
    '',
    'Each code can be used once to sign in if you lose access to your authenticator app.',
    'Generating new codes invalidates all of these.',
    '',
    ...codes,
    '',
  ].join('\n');
}

const RecoveryCodesPanel: FC<RecoveryCodesPanelProps> = ({ codes, acknowledged, onAcknowledgedChange }) => {
  const checkboxId = useId();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      toast.success('Recovery codes copied');
    } catch {
      toast.error('Could not copy. Select the codes and copy them manually.');
    }
  };

  const handleDownload = () => {
    const url = URL.createObjectURL(new Blob([buildFile(codes)], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = FILENAME;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className='space-y-4'>
      <div className='flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400'>
        <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' />
        <p>
          This is the only time these codes will be shown. Download or copy them now and store them somewhere safe
          and separate from your phone, such as a password manager or a printed copy.
        </p>
      </div>

      <ul className='grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-4 font-mono text-sm select-all'>
        {codes.map((code) => (
          <li key={code} className='text-center tracking-wider'>{code}</li>
        ))}
      </ul>

      <div className='flex gap-2'>
        <Button type='button' variant='outline' size='sm' className='flex-1 gap-1' onClick={() => void handleCopy()}>
          <Copy className='h-3.5 w-3.5' /> Copy
        </Button>
        <Button type='button' variant='outline' size='sm' className='flex-1 gap-1' onClick={handleDownload}>
          <Download className='h-3.5 w-3.5' /> Download .txt
        </Button>
      </div>

      <div className='flex items-center gap-2'>
        <Checkbox
          id={checkboxId}
          checked={acknowledged}
          onCheckedChange={(v) => onAcknowledgedChange(v === true)}
        />
        <Label htmlFor={checkboxId} className='cursor-pointer text-sm font-normal'>
          I&apos;ve saved these codes
        </Label>
      </div>
    </div>
  );
};

export default memo(RecoveryCodesPanel);
