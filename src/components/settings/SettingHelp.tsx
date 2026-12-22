import { memo, type FC } from 'react';
import { Info } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { SettingHelp as SettingHelpText } from '@/types/platform-settings';

export const HelpSections: FC<{ help: SettingHelpText; className?: string }> = ({ help, className }) => (
  <div className={className}>
    <p className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Why it exists</p>
    <p className='mt-1 text-sm leading-relaxed'>{help.why}</p>
    <p className='mt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
      What changing it does
    </p>
    <p className='mt-1 text-sm leading-relaxed'>{help.effect}</p>
  </div>
);

/**
 * The "i" after a setting's name. Opens on click, tap or Enter (not hover only), so it works
 * on touch screens and from the keyboard.
 */
const SettingHelp: FC<{ help: SettingHelpText; label: string }> = ({ help, label }) => (
  <Popover>
    <PopoverTrigger
      type='button'
      aria-label='About this setting'
      title={`About ${label}`}
      className='inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
    >
      <Info className='h-4 w-4' />
    </PopoverTrigger>
    <PopoverContent align='start' className='w-[min(26rem,calc(100vw-2rem))] border-l-4 border-l-primary'>
      <HelpSections help={help} />
    </PopoverContent>
  </Popover>
);

export default memo(SettingHelp);
