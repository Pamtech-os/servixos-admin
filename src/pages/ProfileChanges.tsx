import { useState, type FC } from 'react';
import { motion } from 'framer-motion';
import { Check, Loader2, UserPen, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader, DataTablePagination, EmptyState } from '@/components/shared';
import { useProfileChanges, useReviewProfileChange } from '@/hooks/useProfileChanges';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { formatRelativeTime } from '@/lib/format';
import { toast } from '@/lib/toast';
import { ADMIN_PERMISSIONS } from '@/types/roles';
import {
  PROFILE_CHANGE_STATUSES,
  type ProfileChangeRequest,
  type ProfileChangeStatus,
  type ProfileField,
  type ProfileFieldChange,
} from '@/types/profile-changes';

const PAGE_LIMIT = 20;

const FIELD_LABELS: Record<ProfileField, string> = {
  businessName: 'Business name',
  category: 'Business type',
  description: 'Description',
  businessEmail: 'Business email',
  businessPhone: 'Business phone',
  timezone: 'Time zone',
  firstName: 'Owner first name',
  lastName: 'Owner last name',
  ownerPhone: 'Owner phone',
  country: 'Country',
};

const STATUS_META: Record<ProfileChangeStatus, { label: string; className: string }> = {
  pending:   { label: 'Pending',   className: 'border-amber-300 text-amber-700 dark:text-amber-400' },
  approved:  { label: 'Approved',  className: 'border-emerald-300 text-emerald-700 dark:text-emerald-400' },
  rejected:  { label: 'Rejected',  className: 'border-red-300 text-red-700 dark:text-red-400' },
  cancelled: { label: 'Withdrawn', className: 'text-muted-foreground' },
};

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

function display(change: ProfileFieldChange, value: string | null): string {
  if (!value) return '—';
  return change.field === 'country' ? (regionNames.of(value) ?? value) : value;
}

const ChangeList: FC<{ changes: ProfileFieldChange[] }> = ({ changes }) => (
  <dl className='space-y-2'>
    {changes.map((change) => (
      <div key={change.field} className='rounded-md border p-2 text-sm'>
        <dt className='text-xs font-medium text-muted-foreground'>{FIELD_LABELS[change.field]}</dt>
        <dd className='break-words'>
          <span className='text-muted-foreground line-through'>{display(change, change.from)}</span>
          {' → '}
          <span className='font-medium'>
            {change.field === 'category' ? (change.label ?? change.to) : display(change, change.to)}
          </span>
        </dd>
      </div>
    ))}
  </dl>
);

type Decision = { request: ProfileChangeRequest; approve: boolean };

const ProfileChanges: FC = () => {
  const [status, setStatus] = useState<ProfileChangeStatus | 'all'>('pending');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ProfileChangeRequest | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState('');

  const { has } = useAdminPermissions();
  const canManage = has(ADMIN_PERMISSIONS.BUSINESSES_MANAGE);
  const { data, isLoading, isFetching } = useProfileChanges({ status, page, limit: PAGE_LIMIT });
  const review = useReviewProfileChange();

  const items = data?.items ?? [];
  const meta = data?.meta;

  const startDecision = (request: ProfileChangeRequest, approve: boolean) => {
    setNote('');
    setDecision({ request, approve });
  };

  const submitDecision = () => {
    if (!decision) return;
    review.mutate(
      { id: decision.request.id, approve: decision.approve, note },
      {
        onSuccess: () => {
          toast.success(decision.approve ? 'Change approved and applied' : 'Change rejected');
          setDecision(null);
          setSelected(null);
        },
        onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to review the request'),
      },
    );
  };

  return (
    <div className='space-y-6'>
      <PageHeader
        title='Profile Changes'
        subtitle='Owners asking to change the details they gave at signup'
        action={
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as ProfileChangeStatus | 'all');
              setPage(1);
            }}
          >
            <SelectTrigger className='w-44'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>All requests</SelectItem>
              {PROFILE_CHANGE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{STATUS_META[s].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
      >
        <Card>
          <CardContent className='p-0'>
            <div className='overflow-x-auto'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Business</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Changes</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className='text-right'>Requested</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    [...Array(5)].map((_, i) => (
                      <TableRow key={i}>
                        {[...Array(5)].map((__, j) => (
                          <TableCell key={j}>
                            <div className='h-4 animate-pulse rounded bg-muted/60' />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : items.length === 0 ? (
                    <EmptyState
                      icon={UserPen}
                      message={status === 'pending' ? 'No requests waiting for review.' : 'No requests found.'}
                      colSpan={5}
                    />
                  ) : (
                    items.map((item) => (
                      <TableRow
                        key={item.id}
                        onClick={() => setSelected(item)}
                        className={`cursor-pointer border-b border-border transition-colors hover:bg-muted/50 ${isFetching ? 'opacity-60' : ''}`}
                      >
                        <TableCell className='font-medium'>{item.business?.name ?? 'Deleted business'}</TableCell>
                        <TableCell>
                          <div>{item.owner?.name ?? '—'}</div>
                          <div className='text-xs text-muted-foreground'>{item.owner?.email}</div>
                        </TableCell>
                        <TableCell className='text-muted-foreground'>
                          {item.changes.map((c) => FIELD_LABELS[c.field]).join(', ')}
                        </TableCell>
                        <TableCell>
                          <Badge variant='outline' className={STATUS_META[item.status].className}>
                            {STATUS_META[item.status].label}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className='whitespace-nowrap text-right text-xs text-muted-foreground'
                          title={new Date(item.createdAt).toLocaleString()}
                        >
                          {formatRelativeTime(new Date(item.createdAt))}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            {meta && meta.total > 0 && (
              <DataTablePagination
                currentPage={meta.page}
                totalPages={meta.totalPages}
                startIndex={(meta.page - 1) * meta.limit + 1}
                endIndex={Math.min(meta.page * meta.limit, meta.total)}
                totalItems={meta.total}
                onPageChange={setPage}
              />
            )}
          </CardContent>
        </Card>
      </motion.div>

      <Dialog open={!!selected && !decision} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-lg'>
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.business?.name ?? 'Deleted business'}</DialogTitle>
                <DialogDescription>
                  {selected.owner ? `${selected.owner.name} · ${selected.owner.email}` : 'Owner not found'}
                  {selected.business?.country ? ` · ${regionNames.of(selected.business.country)}` : ''}
                </DialogDescription>
              </DialogHeader>
              <div className='space-y-4'>
                <ChangeList changes={selected.changes} />
                <div>
                  <p className='text-xs font-medium text-muted-foreground'>Reason given</p>
                  <p className='whitespace-pre-line text-sm'>{selected.reason}</p>
                </div>
                {selected.reviewNote && (
                  <div>
                    <p className='text-xs font-medium text-muted-foreground'>Note sent to the owner</p>
                    <p className='whitespace-pre-line text-sm'>{selected.reviewNote}</p>
                  </div>
                )}
                {selected.changes.some((c) => c.field === 'country') && (
                  <p className='rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'>
                    A country change moves the business's currency, taxes and payment options. It is refused while
                    the business has an online payment account connected.
                  </p>
                )}
              </div>
              {selected.status === 'pending' && canManage && (
                <DialogFooter>
                  <Button variant='outline' className='gap-1' onClick={() => startDecision(selected, false)}>
                    <X className='h-4 w-4' /> Reject
                  </Button>
                  <Button className='gap-1' onClick={() => startDecision(selected, true)}>
                    <Check className='h-4 w-4' /> Approve
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!decision} onOpenChange={(open) => !open && setDecision(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>{decision?.approve ? 'Approve this change?' : 'Reject this change?'}</DialogTitle>
            <DialogDescription>
              {decision?.approve
                ? 'The new values replace the current ones right away, and the owner is told by email and in the app.'
                : 'Nothing changes on the profile. The owner sees your note by email and in the app.'}
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-2'>
            <Label htmlFor='review-note'>
              {decision?.approve ? 'Note to the owner (optional)' : 'Why is it rejected?'}
            </Label>
            <Textarea id='review-note' rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant='outline' onClick={() => setDecision(null)} disabled={review.isPending}>
              Cancel
            </Button>
            <Button
              variant={decision?.approve ? 'default' : 'destructive'}
              onClick={submitDecision}
              disabled={review.isPending || (!decision?.approve && !note.trim())}
            >
              {review.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
              {decision?.approve ? 'Approve' : 'Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProfileChanges;
