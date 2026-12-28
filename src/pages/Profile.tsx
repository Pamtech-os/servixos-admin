import { useState, type FC, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { KeyRound, Lock, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import ModernSpinner from '@/components/ModernSpinner';
import { PageHeader } from '@/components/shared';
import ChangePasswordForm from '@/components/password/ChangePasswordForm';
import { useAuth } from '@/contexts/AuthContext';
import { ApiError } from '@/lib/api-client';
import { formatChangeTime } from '@/lib/setting-format';
import { toast } from '@/lib/toast';
import { authService } from '@/services/auth.service';
import type { AdminAccount } from '@/types/auth';

const PROFILE_KEY = ['admin-profile'] as const;
/** Matches the API's limit. */
const NAME_MAX_LENGTH = 80;
// Same rule as the API: names reach emails, so no angle brackets or control characters.
// eslint-disable-next-line no-control-regex
const UNSAFE_NAME = /[<>\u0000-\u001f\u007f]/;

const nameError = (value: string, label: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required`;
  if (trimmed.length > NAME_MAX_LENGTH) return `${label} must be ${NAME_MAX_LENGTH} characters or fewer`;
  if (UNSAFE_NAME.test(trimmed)) return `${label} cannot contain < or >`;
  return null;
};

const Detail: FC<{ icon: typeof Mail; label: string; children: React.ReactNode }> = ({ icon: Icon, label, children }) => (
  <div className='flex items-start gap-3'>
    <Icon className='mt-0.5 h-4 w-4 shrink-0 text-muted-foreground' />
    <div className='min-w-0'>
      <p className='text-xs text-muted-foreground'>{label}</p>
      <div className='break-words text-sm font-medium'>{children}</div>
    </div>
  </div>
);

/** Keyed by the saved profile, so the fields start from it again after every save. */
const ProfileForm: FC<{ account: AdminAccount }> = ({ account }) => {
  const queryClient = useQueryClient();
  const { updateAdmin } = useAuth();
  const [firstName, setFirstName] = useState(account.firstName);
  const [lastName, setLastName] = useState(account.lastName);
  const [errors, setErrors] = useState<{ firstName?: string; lastName?: string }>({});

  const save = useMutation({
    mutationFn: authService.updateProfile,
    onSuccess: (saved) => {
      queryClient.setQueryData(PROFILE_KEY, saved);
      updateAdmin(saved);
      toast.success('Profile updated');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Could not update your profile'),
  });

  const changed = firstName.trim() !== account.firstName || lastName.trim() !== account.lastName;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next = {
      firstName: nameError(firstName, 'First name') ?? undefined,
      lastName: nameError(lastName, 'Last name') ?? undefined,
    };
    setErrors(next);
    if (next.firstName || next.lastName) return;
    save.mutate({ firstName: firstName.trim(), lastName: lastName.trim() });
  };

  return (
    <form onSubmit={handleSubmit} className='space-y-4' noValidate>
      <div className='grid gap-4 sm:grid-cols-2'>
        <div className='space-y-2'>
          <Label htmlFor='first-name'>First name</Label>
          <Input
            id='first-name'
            autoComplete='given-name'
            maxLength={NAME_MAX_LENGTH}
            value={firstName}
            aria-invalid={!!errors.firstName || undefined}
            className={errors.firstName ? 'border-destructive' : undefined}
            onChange={(e) => setFirstName(e.target.value)}
          />
          {errors.firstName && <p className='text-xs text-destructive'>{errors.firstName}</p>}
        </div>
        <div className='space-y-2'>
          <Label htmlFor='last-name'>Last name</Label>
          <Input
            id='last-name'
            autoComplete='family-name'
            maxLength={NAME_MAX_LENGTH}
            value={lastName}
            aria-invalid={!!errors.lastName || undefined}
            className={errors.lastName ? 'border-destructive' : undefined}
            onChange={(e) => setLastName(e.target.value)}
          />
          {errors.lastName && <p className='text-xs text-destructive'>{errors.lastName}</p>}
        </div>
      </div>
      <div className='space-y-2'>
        <Label htmlFor='email'>Email</Label>
        <Input id='email' value={account.email} disabled readOnly />
        <p className='text-xs text-muted-foreground'>
          Your email is how you sign in. Ask an admin who manages users to change it.
        </p>
      </div>
      <div className='flex justify-end'>
        <Button type='submit' disabled={!changed || save.isPending} className='gap-1.5'>
          {save.isPending && <ModernSpinner size='sm' color='primary-foreground' />}
          Save changes
        </Button>
      </div>
    </form>
  );
};

const Profile: FC = () => {
  const { data: account, isLoading, isError } = useQuery({
    queryKey: PROFILE_KEY,
    queryFn: authService.getProfile,
    staleTime: 60_000,
  });

  return (
    <div className='space-y-6'>
      <PageHeader title='My Profile' subtitle='Your admin account details and password' />

      {isLoading ? (
        <div className='flex h-48 items-center justify-center'>
          <ModernSpinner size='md' color='primary' />
        </div>
      ) : isError || !account ? (
        <Card>
          <CardContent className='py-12 text-center text-sm text-muted-foreground'>Could not load your profile.</CardContent>
        </Card>
      ) : (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className='grid gap-6 lg:grid-cols-3'>
          <Card className='lg:col-span-1'>
            <CardHeader>
              <div className='flex items-center gap-3'>
                <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-base font-bold text-primary-foreground'>
                  {`${account.firstName[0] ?? ''}${account.lastName[0] ?? ''}`.toUpperCase()}
                </div>
                <div className='min-w-0'>
                  <CardTitle className='truncate'>{account.firstName} {account.lastName}</CardTitle>
                  <CardDescription className='truncate'>{account.email}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className='space-y-4'>
              <Detail icon={ShieldCheck} label='Role'>
                {account.role ? <Badge variant='secondary'>{account.role.name}</Badge> : <span className='text-muted-foreground'>No role assigned</span>}
              </Detail>
              <Detail icon={Lock} label='Permissions'>
                {account.permissions.length} granted by your role
              </Detail>
              <Detail icon={KeyRound} label='Last sign-in'>
                {account.lastLoginAt ? formatChangeTime(account.lastLoginAt) : '—'}
              </Detail>
              <Detail icon={UserRound} label='Admin since'>
                {account.createdAt ? formatChangeTime(account.createdAt) : '—'}
              </Detail>
            </CardContent>
          </Card>

          <div className='space-y-6 lg:col-span-2'>
            <Card>
              <CardHeader>
                <CardTitle>Profile</CardTitle>
                <CardDescription>The name other admins see in activity logs and support replies.</CardDescription>
              </CardHeader>
              <CardContent>
                <ProfileForm key={`${account.firstName}\u0000${account.lastName}`} account={account} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Change password</CardTitle>
                <CardDescription>
                  Every other browser signed in to your account is signed out, and you get an email confirming
                  the change. You stay signed in here.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChangePasswordForm onChanged={() => toast.success('Password changed. Other sessions were signed out.')} />
              </CardContent>
            </Card>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Profile;
