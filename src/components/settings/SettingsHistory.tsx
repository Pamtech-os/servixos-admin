import { useState, type FC } from 'react';
import { History, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import ModernSpinner from '@/components/ModernSpinner';
import { DataTablePagination, EmptyState } from '@/components/shared';
import { formatChangeTime } from '@/lib/setting-format';
import { useSettingChanges } from '@/hooks/usePlatformSettings';
import type { PlatformSetting } from '@/types/platform-settings';
import { ChangeSummary } from './SettingCard';

const PAGE_LIMIT = 20;

interface SettingsHistoryProps {
  /** Only this setting's changes; all settings when null. */
  settingKey: string | null;
  onClearKey: () => void;
  byKey: ReadonlyMap<string, PlatformSetting>;
}

/** Every change, newest first. Keyed by the filter in the parent, so a new filter starts at page 1. */
const SettingsHistory: FC<SettingsHistoryProps> = ({ settingKey, onClearKey, byKey }) => {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching } = useSettingChanges({
    key: settingKey ?? undefined,
    page,
    limit: PAGE_LIMIT,
  });
  const filtered = settingKey ? byKey.get(settingKey) : undefined;
  const meta = data?.meta;

  return (
    <Card className='overflow-hidden'>
      <div className='flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3'>
        <p className='text-sm text-muted-foreground'>
          {settingKey ? (
            <>Changes to <span className='font-medium text-foreground'>{filtered?.label ?? settingKey}</span></>
          ) : (
            'Changes to every setting, newest first'
          )}
        </p>
        <div className='flex items-center gap-2'>
          {isFetching && !isLoading && <ModernSpinner size='sm' color='primary' />}
          {settingKey && (
            <Button variant='outline' size='sm' className='gap-1' onClick={onClearKey}>
              <X className='h-3.5 w-3.5' /> All settings
            </Button>
          )}
        </div>
      </div>
      <div className='overflow-x-auto'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='whitespace-nowrap'>When</TableHead>
              <TableHead>Setting</TableHead>
              <TableHead>Change</TableHead>
              <TableHead>By</TableHead>
              <TableHead>Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className='py-10 text-center'>
                  <ModernSpinner size='sm' color='primary' />
                </TableCell>
              </TableRow>
            ) : isError ? (
              <EmptyState icon={History} message='Could not load the change history.' colSpan={5} />
            ) : !data?.data.length ? (
              <EmptyState icon={History} message='No changes yet. Every setting uses its default.' colSpan={5} />
            ) : (
              data.data.map((c) => {
                const setting = byKey.get(c.key);
                return (
                  <TableRow key={c.id}>
                    <TableCell className='whitespace-nowrap text-sm'>{formatChangeTime(c.createdAt)}</TableCell>
                    <TableCell>
                      <p className='font-medium'>{c.label}</p>
                      <code className='text-[11px] text-muted-foreground'>{c.key}</code>
                    </TableCell>
                    <TableCell className='max-w-sm break-words text-sm'>
                      <ChangeSummary change={c} setting={setting} />
                    </TableCell>
                    <TableCell className='text-sm'>{c.adminEmail}</TableCell>
                    <TableCell className='max-w-xs break-words text-sm text-muted-foreground'>{c.note ?? '—'}</TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      {meta && (
        <DataTablePagination
          currentPage={meta.page}
          totalPages={meta.totalPages}
          startIndex={meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1}
          endIndex={Math.min(meta.page * meta.limit, meta.total)}
          totalItems={meta.total}
          onPageChange={setPage}
        />
      )}
    </Card>
  );
};

export default SettingsHistory;
