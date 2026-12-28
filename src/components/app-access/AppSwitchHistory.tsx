import { useMemo, useState, type FC } from 'react';
import { History } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import ModernSpinner from '@/components/ModernSpinner';
import { DataTablePagination, EmptyState } from '@/components/shared';
import { formatChangeTime } from '@/lib/setting-format';
import { cn } from '@/lib/utils';
import { useAppSwitchChanges } from '@/hooks/useAppAccess';
import { CHANNEL_LABELS, type AppPortal, type AppSwitchChange, type PortalSwitches } from '@/types/app-access';

const PAGE_LIMIT = 20;

/** Every switch change, newest first, optionally for one portal. */
const AppSwitchHistory: FC<{ portals: PortalSwitches[] }> = ({ portals }) => {
  const [portal, setPortal] = useState<AppPortal | undefined>();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching } = useAppSwitchChanges({ portal, page, limit: PAGE_LIMIT });
  const meta = data?.meta;

  // Hash maps for O(1) name lookups per row.
  const { portalNames, moduleNames } = useMemo(() => {
    const moduleMap = new Map<string, string>();
    for (const p of portals) for (const m of p.modules) moduleMap.set(`${p.portal}:${m.key}`, m.name);
    return { portalNames: new Map(portals.map((p) => [p.portal, p.name])), moduleNames: moduleMap };
  }, [portals]);

  const target = (c: AppSwitchChange) => {
    const app = CHANNEL_LABELS[c.channel];
    if (c.scope === 'channel') return `${app} (whole app)`;
    const portalName = (c.portal && portalNames.get(c.portal)) ?? c.portal;
    if (c.scope === 'portal') return `${portalName} on ${app.toLowerCase()}`;
    const moduleName = moduleNames.get(`${c.portal}:${c.module}`) ?? c.module;
    return `${moduleName} · ${portalName} on ${app.toLowerCase()}`;
  };

  const choose = (next: AppPortal | undefined) => {
    setPortal(next);
    setPage(1);
  };

  return (
    <Card className='overflow-hidden'>
      <div className='flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3'>
        <div className='flex flex-wrap gap-2' role='group' aria-label='Portal'>
          {[undefined, ...portals.map((p) => p.portal)].map((p) => (
            <button
              key={p ?? 'all'}
              type='button'
              aria-pressed={portal === p}
              onClick={() => choose(p)}
              className={cn(
                'rounded-full border px-3 py-1 text-sm transition-colors',
                portal === p
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {p ? portalNames.get(p) : 'Everything'}
            </button>
          ))}
        </div>
        {isFetching && !isLoading && <ModernSpinner size='sm' color='primary' />}
      </div>
      <div className='overflow-x-auto'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='whitespace-nowrap'>When</TableHead>
              <TableHead>Switch</TableHead>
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
              <EmptyState icon={History} message='No changes yet. Everything is open.' colSpan={5} />
            ) : (
              data.data.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className='whitespace-nowrap text-sm'>{formatChangeTime(c.createdAt)}</TableCell>
                  <TableCell className='text-sm font-medium'>{target(c)}</TableCell>
                  <TableCell className='max-w-sm break-words text-sm'>
                    <Badge variant={c.enabled ? 'secondary' : 'destructive'}>{c.enabled ? 'Turned on' : 'Turned off'}</Badge>
                    {c.notice && <p className='mt-1 text-muted-foreground'>“{c.notice}”</p>}
                  </TableCell>
                  <TableCell className='text-sm'>{c.adminEmail}</TableCell>
                  <TableCell className='max-w-xs break-words text-sm text-muted-foreground'>{c.note ?? '—'}</TableCell>
                </TableRow>
              ))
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

export default AppSwitchHistory;
