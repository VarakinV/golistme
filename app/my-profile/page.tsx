'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Loader2, Plus, UploadCloud, X } from 'lucide-react';
import { toast } from 'sonner';
import { PageHead } from '@/components/admin/ui/page-head';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ImageCropDialog } from '@/components/profile/image-crop-dialog';
import { showErrorDialog } from '@/lib/ui/feedback';


type ProfileWorkspace = {
  id: string;
  slug: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  headshot: string | null;
  companyName: string | null;
  companyLogo: string | null;
  websiteUrl: string | null;
  facebookUrl: string | null;
  linkedinUrl: string | null;
  instagramUrl: string | null;
  youtubeUrl: string | null;
  twitterUrl: string | null;
  pinterestUrl: string | null;
  vimeoUrl: string | null;
  tiktokUrl: string | null;
};

type ProfileForm = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  companyName: string;
  websiteUrl: string;
  headshot: string;
  companyLogo: string;
  facebookUrl: string;
  linkedinUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  twitterUrl: string;
  pinterestUrl: string;
  vimeoUrl: string;
  tiktokUrl: string;
};

const SOCIAL_FIELDS: Array<{
  key: keyof ProfileForm;
  label: string;
  placeholder: string;
}> = [
  { key: 'facebookUrl', label: 'Facebook', placeholder: 'https://facebook.com/...' },
  { key: 'instagramUrl', label: 'Instagram', placeholder: 'https://instagram.com/...' },
  { key: 'linkedinUrl', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/...' },
  { key: 'twitterUrl', label: 'X / Twitter', placeholder: 'https://x.com/...' },
  { key: 'pinterestUrl', label: 'Pinterest', placeholder: 'https://pinterest.com/...' },
  { key: 'youtubeUrl', label: 'YouTube', placeholder: 'https://youtube.com/@...' },
  { key: 'vimeoUrl', label: 'Vimeo', placeholder: 'https://vimeo.com/...' },
  { key: 'tiktokUrl', label: 'TikTok', placeholder: 'https://tiktok.com/@...' },
];

const SOCIAL_URL_FIELDS: Array<keyof ProfileForm> = SOCIAL_FIELDS.map(
  (field) => field.key
);

const EMPTY_FORM: ProfileForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  companyName: '',
  websiteUrl: '',
  headshot: '',
  companyLogo: '',
  facebookUrl: '',
  linkedinUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  twitterUrl: '',
  pinterestUrl: '',
  vimeoUrl: '',
  tiktokUrl: '',
};

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function splitName(name: string | null | undefined) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') };
}

export default function MyProfilePage() {
  const router = useRouter();
  const { update } = useSession();
  const headshotInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [workspace, setWorkspace] = useState<ProfileWorkspace | null>(null);
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);
  const [initialEmail, setInitialEmail] = useState('');
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [emailDialogPassword, setEmailDialogPassword] = useState('');
  const [emailDialogError, setEmailDialogError] = useState('');
  const [emailDialogLoading, setEmailDialogLoading] = useState(false);
  const [emailDialogResult, setEmailDialogResult] = useState<{
    newEmail: string;
    oldEmail: string;
    sent: boolean;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [savingImage, setSavingImage] = useState<'headshot' | 'logo' | null>(
    null
  );
  const [crop, setCrop] = useState<{
    file: File;
    kind: 'headshot' | 'logo';
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/profile')
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load your profile.');
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        const ws: ProfileWorkspace | null = data.workspace;
        const fallback = splitName(data.user?.name);
        const currentEmail = data.user?.email || '';
        const nextPendingEmail =
          data.pendingEmail || data.user?.pendingEmail || null;
        const email = nextPendingEmail || currentEmail;
        setWorkspace(ws);
        setInitialEmail(currentEmail);
        setPendingEmail(nextPendingEmail);
        setForm({
          firstName: ws?.firstName || fallback.firstName,
          lastName: ws?.lastName || fallback.lastName,
          email,
          phone: ws?.phone || '',
          companyName: ws?.companyName || '',
          websiteUrl: ws?.websiteUrl || '',
          headshot: ws?.headshot || data.user?.avatarUrl || '',
          companyLogo: ws?.companyLogo || '',
          facebookUrl: ws?.facebookUrl || '',
          linkedinUrl: ws?.linkedinUrl || '',
          instagramUrl: ws?.instagramUrl || '',
          youtubeUrl: ws?.youtubeUrl || '',
          twitterUrl: ws?.twitterUrl || '',
          pinterestUrl: ws?.pinterestUrl || '',
          vimeoUrl: ws?.vimeoUrl || '',
          tiktokUrl: ws?.tiktokUrl || '',
        });
      })
      .catch((error) => {
        if (!cancelled) setLoadError((error as Error).message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('emailChanged') === '1') {
      toast.success('Email verified and updated.');
    }
    if (params.get('emailChangeError') === 'email_taken') {
      showErrorDialog(
        'That email address is no longer available. Sign in and choose a different one.',
        'Email not changed'
      );
    }
  }, []);

  const hasWorkspace = Boolean(workspace);
  const emailValue = form.email.trim().toLowerCase();
  const emailNeedsVerification =
    emailValue !== initialEmail.trim().toLowerCase() &&
    emailValue !== (pendingEmail || '').trim().toLowerCase();

  const passwordChecks = [
    { label: 'At least 8 characters', ok: newPassword.length >= 8 },
    { label: 'One lowercase letter', ok: /[a-z]/.test(newPassword) },
    { label: 'One uppercase letter', ok: /[A-Z]/.test(newPassword) },
    { label: 'One number', ok: /\d/.test(newPassword) },
    { label: 'One special character', ok: /[^A-Za-z0-9]/.test(newPassword) },
  ];

  function updateField(key: keyof ProfileForm, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  }

  function validateProfile(section: 'personal' | 'branding' | 'social') {
    const next: Record<string, string> = {};
    if (section === 'personal') {
      if (!form.firstName.trim()) next.firstName = 'First name is required';
      if (!form.lastName.trim()) next.lastName = 'Last name is required';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
        next.email = 'Enter a valid email address';
      }
    }
    if (section === 'branding') {
      const value = form.websiteUrl.trim();
      if (value && !isHttpUrl(value)) {
        next.websiteUrl = 'Enter a full URL starting with http:// or https://';
      }
    }
    if (section === 'social') {
      for (const key of SOCIAL_URL_FIELDS) {
        const value = form[key].trim();
        if (value && !isHttpUrl(value)) {
          next[key] = 'Enter a full URL starting with http:// or https://';
        }
      }
    }
    return next;
  }

  async function saveProfile(
    section: 'personal' | 'branding' | 'social'
  ) {
    const nextErrors = validateProfile(section);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (section === 'personal' && emailNeedsVerification) {
      setEmailDialogOpen(true);
      setEmailDialogResult(null);
      setEmailDialogPassword('');
      setEmailDialogError('');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        section,
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
      };
      if (section === 'personal') {
        payload.phone = form.phone || null;
        payload.headshot = form.headshot || null;
      }
      if (section === 'branding') {
        payload.companyName = form.companyName || null;
        payload.websiteUrl = form.websiteUrl || null;
        payload.companyLogo = form.companyLogo || null;
      }
      if (section === 'social') {
        payload.facebookUrl = form.facebookUrl || null;
        payload.linkedinUrl = form.linkedinUrl || null;
        payload.instagramUrl = form.instagramUrl || null;
        payload.youtubeUrl = form.youtubeUrl || null;
        payload.twitterUrl = form.twitterUrl || null;
        payload.pinterestUrl = form.pinterestUrl || null;
        payload.vimeoUrl = form.vimeoUrl || null;
        payload.tiktokUrl = form.tiktokUrl || null;
      }

      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const fieldErrors = data.details?.fieldErrors as
          | Record<string, string[]>
          | undefined;
        if (fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [key, value] of Object.entries(fieldErrors)) {
            if (value?.[0]) mapped[key] = value[0];
          }
          setErrors(mapped);
        }
        if (res.status === 409) setErrors({ email: data.error });
        showErrorDialog(
          data.error || 'Your profile could not be saved. Please try again.',
          'Could not save profile'
        );
        return;
      }

      setWorkspace(data.workspace);
      setInitialEmail(data.user.email);
      setPendingEmail(data.pendingEmail ?? null);
      setErrors({});
      if (pendingEmail && !data.pendingEmail) {
        toast.success('Pending email change cancelled.');
      } else {
        toast.success(
          section === 'personal'
            ? 'Personal information saved'
            : section === 'branding'
              ? 'Agency branding saved'
              : 'Social media saved'
        );
      }
      try {
        await update({
          name: data.user.name,
          avatarUrl: data.user.avatarUrl,
        });
      } catch {}
      router.refresh();
    } catch (error) {
      showErrorDialog(
        (error as Error).message || 'Your profile could not be saved.',
        'Could not save profile'
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveImage(
    kind: 'headshot' | 'logo',
    url: string | null
  ) {
    setSavingImage(kind);
    try {
      const res = await fetch('/api/profile/image', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, url }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not save the image.');
      }
      const field = kind === 'logo' ? 'companyLogo' : 'headshot';
      updateField(field, url || '');
      setWorkspace((current) =>
        current
          ? {
              ...current,
              [field]: url,
            }
          : current
      );
      toast.success(url ? 'Image updated' : 'Image removed');
      if (kind === 'headshot') {
        try {
          await update({ avatarUrl: url });
        } catch {}
      }
      router.refresh();
    } catch (error) {
      showErrorDialog(
        (error as Error).message || 'Could not save the image.',
        'Could not save image'
      );
    } finally {
      setSavingImage(null);
    }
  }

  async function resendEmailChange() {
    if (!pendingEmail) return;
    setResending(true);
    try {
      const res = await fetch('/api/auth/send-verification-email', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not send the verification email.');
      }
      toast.success(
        data.throttled
          ? 'A verification email was just sent. Check your inbox.'
          : `Verification email sent to ${pendingEmail}.`
      );
    } catch (error) {
      showErrorDialog(
        (error as Error).message || 'Could not send the verification email.',
        'Could not send email'
      );
    } finally {
      setResending(false);
    }
  }

  async function confirmEmailChange() {
    if (!emailDialogPassword) {
      setEmailDialogError('Enter your current password.');
      return;
    }
    setEmailDialogError('');
    setEmailDialogLoading(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section: 'personal',
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          phone: form.phone || null,
          headshot: form.headshot || null,
          currentPassword: emailDialogPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEmailDialogError(
          data.error || 'Could not start the email change. Please try again.'
        );
        return;
      }
      if (!data.emailChangePending) {
        setEmailDialogError(
          'The email change was not started. Please check the address and try again.'
        );
        return;
      }

      setWorkspace(data.workspace);
      setInitialEmail(data.user.email);
      const nextPending = data.pendingEmail || form.email;
      setPendingEmail(nextPending);
      setErrors({});
      setEmailDialogPassword('');
      setEmailDialogResult({
        newEmail: nextPending,
        oldEmail: data.user.email,
        sent: Boolean(data.verificationEmailSent),
      });
    } catch (error) {
      setEmailDialogError(
        (error as Error).message || 'Could not start the email change.'
      );
    } finally {
      setEmailDialogLoading(false);
    }
  }

  function closeEmailDialog() {
    setEmailDialogOpen(false);
    setEmailDialogPassword('');
    setEmailDialogError('');
    setEmailDialogResult(null);
  }

  function onFileSelected(
    kind: 'headshot' | 'logo',
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      toast.error('Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Images must be smaller than 10 MB.');
      return;
    }
    setCrop({ file, kind });
  }

  async function updatePassword() {
    setPasswordError('');
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Fill in all three password fields.');
      return;
    }
    if (passwordChecks.some((check) => !check.ok)) {
      setPasswordError('The new password does not meet the requirements below.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/user/update-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPasswordError(data.error || 'Could not update the password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated');
    } catch {
      setPasswordError('Could not update the password.');
    } finally {
      setSavingPassword(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading profile...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-destructive">
        {loadError}
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <PageHead
        title="My Profile"
        subtitle="Manage your personal information, agency branding, social profiles, and sign-in details"
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Personal information</CardTitle>
            <CardDescription>
              Your name, sign-in email, phone, and the headshot used on
              marketing assets.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {hasWorkspace && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
                  {form.headshot ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.headshot}
                      alt="Headshot"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">No photo</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={headshotInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    className="hidden"
                    onChange={(event) => onFileSelected('headshot', event)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => headshotInputRef.current?.click()}
                  >
                    <UploadCloud className="mr-2 h-4 w-4" />
                    {form.headshot ? 'Change headshot' : 'Upload headshot'}
                  </Button>
                  {form.headshot && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => saveImage('headshot', null)}
                      disabled={savingImage === 'headshot'}
                    >
                      <X className="mr-2 h-4 w-4" /> Remove
                    </Button>
                  )}
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="profile-first-name">
                  First name
                </label>
                <Input
                  id="profile-first-name"
                  className="mt-1"
                  value={form.firstName}
                  onChange={(event) => updateField('firstName', event.target.value)}
                  aria-invalid={Boolean(errors.firstName)}
                />
                {errors.firstName && (
                  <p className="mt-1 text-xs text-destructive">{errors.firstName}</p>
                )}
              </div>
              <div>
                <label className="field-label" htmlFor="profile-last-name">
                  Last name
                </label>
                <Input
                  id="profile-last-name"
                  className="mt-1"
                  value={form.lastName}
                  onChange={(event) => updateField('lastName', event.target.value)}
                  aria-invalid={Boolean(errors.lastName)}
                />
                {errors.lastName && (
                  <p className="mt-1 text-xs text-destructive">{errors.lastName}</p>
                )}
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="profile-email">
                Email
              </label>
              <Input
                id="profile-email"
                className="mt-1"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(event) => updateField('email', event.target.value)}
                aria-invalid={Boolean(errors.email)}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-destructive">{errors.email}</p>
              )}
              <p className="mt-1 text-[11px] text-muted-foreground">
                {pendingEmail
                  ? `This address becomes your sign-in email after verification. Until then, ${initialEmail} stays active.`
                  : 'This is your sign-in email. Leads, reports, and property notifications use the same address.'}
              </p>
              {pendingEmail && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
                  <div className="font-medium">
                    Verification pending for {pendingEmail}
                  </div>
                  <p className="mt-1">
                    Open the link sent to that address to finish the change.{' '}
                    {initialEmail} stays active until you confirm.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={resendEmailChange}
                    disabled={resending}
                  >
                    {resending ? 'Sending...' : 'Resend verification email'}
                  </Button>
                </div>
              )}
            </div>

            {hasWorkspace && (
              <div>
                <label className="field-label" htmlFor="profile-phone">
                  Phone
                </label>
                <Input
                  id="profile-phone"
                  className="mt-1"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(event) => updateField('phone', event.target.value)}
                  placeholder="e.g., 555-0100"
                />
              </div>
            )}

            {!hasWorkspace && (
              <div className="rounded-lg border border-border bg-surface-2 p-3 text-[13px] text-muted-foreground">
                You are an assistant. Create your own workspace to add agency
                branding, social profiles, and marketing details.
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link href="/create-workspace">
                    <Plus className="mr-2 h-4 w-4" /> Create workspace
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
          <CardFooter className="justify-end border-t border-border pt-4">
            <Button
              type="button"
              onClick={() => saveProfile('personal')}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save changes'}
            </Button>
          </CardFooter>
        </Card>

        {hasWorkspace && (
          <Card>
            <CardHeader>
              <CardTitle>Agency branding</CardTitle>
              <CardDescription>
                Company details and the logo used on reels, flyers, social
                posts, and QR pages.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <label className="field-label" htmlFor="profile-company-name">
                  Company name
                </label>
                <Input
                  id="profile-company-name"
                  className="mt-1"
                  value={form.companyName}
                  onChange={(event) => updateField('companyName', event.target.value)}
                  placeholder="Your brokerage or team name"
                />
              </div>

              <div>
                <label className="field-label" htmlFor="profile-website">
                  Website
                </label>
                <Input
                  id="profile-website"
                  className="mt-1"
                  value={form.websiteUrl}
                  onChange={(event) => updateField('websiteUrl', event.target.value)}
                  placeholder="https://yourwebsite.com"
                  aria-invalid={Boolean(errors.websiteUrl)}
                />
                {errors.websiteUrl && (
                  <p className="mt-1 text-xs text-destructive">{errors.websiteUrl}</p>
                )}
              </div>

              <div>
                <div className="field-label">Agency logo</div>
                <div className="mt-2 flex aspect-[8/3] w-full max-w-[360px] items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-2 p-3">
                  {form.companyLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.companyLogo}
                      alt="Agency logo"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      No logo yet
                    </span>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    className="hidden"
                    onChange={(event) => onFileSelected('logo', event)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <UploadCloud className="mr-2 h-4 w-4" />
                    {form.companyLogo ? 'Change logo' : 'Upload logo'}
                  </Button>
                  {form.companyLogo && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => saveImage('logo', null)}
                      disabled={savingImage === 'logo'}
                    >
                      <X className="mr-2 h-4 w-4" /> Remove
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
            <CardFooter className="justify-end border-t border-border pt-4">
              <Button
                type="button"
                onClick={() => saveProfile('branding')}
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save changes'}
              </Button>
            </CardFooter>
          </Card>
        )}

        {hasWorkspace && (
          <Card>
            <CardHeader>
              <CardTitle>Social media</CardTitle>
              <CardDescription>
                Links shown on your public property pages and used in generated
                marketing assets.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {SOCIAL_FIELDS.map((field) => (
                <div key={field.key}>
                  <label className="field-label" htmlFor={`profile-${field.key}`}>
                    {field.label}
                  </label>
                  <Input
                    id={`profile-${field.key}`}
                    className="mt-1"
                    value={form[field.key]}
                    onChange={(event) =>
                      updateField(field.key, event.target.value)
                    }
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(errors[field.key])}
                  />
                  {errors[field.key] && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors[field.key]}
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
            <CardFooter className="justify-end border-t border-border pt-4">
              <Button
                type="button"
                onClick={() => saveProfile('social')}
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save changes'}
              </Button>
            </CardFooter>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
            <CardDescription>
              Use at least 8 characters with upper and lowercase letters, a
              number, and a special character.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="field-label" htmlFor="profile-current-password">
                Current password
              </label>
              <Input
                id="profile-current-password"
                className="mt-1"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="profile-new-password">
                New password
              </label>
              <Input
                id="profile-new-password"
                className="mt-1"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                aria-invalid={Boolean(passwordError)}
              />
              <ul className="mt-2 text-xs" aria-live="polite">
                {passwordChecks.map((check) => (
                  <li
                    key={check.label}
                    className={check.ok ? 'text-green-600' : 'text-muted-foreground'}
                  >
                    {check.ok ? '✓' : '•'} {check.label}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <label className="field-label" htmlFor="profile-confirm-password">
                Confirm new password
              </label>
              <Input
                id="profile-confirm-password"
                className="mt-1"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>
            {passwordError && (
              <p className="text-xs text-destructive">{passwordError}</p>
            )}
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={updatePassword}
                disabled={savingPassword}
              >
                {savingPassword ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating...
                  </>
                ) : (
                  'Update password'
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={emailDialogOpen}
        onOpenChange={(open) => {
          if (!open) closeEmailDialog();
        }}
      >
        <DialogContent className="max-w-md">
          {emailDialogResult ? (
            <>
              <DialogHeader>
                <DialogTitle>Verification pending</DialogTitle>
              </DialogHeader>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
                <p>
                  Verification pending for{' '}
                  <strong>{emailDialogResult.newEmail}</strong>
                </p>
                <p className="mt-2">
                  Open the link sent to that address to finish the change.{' '}
                  <strong>{emailDialogResult.oldEmail}</strong> stays active
                  until you confirm.
                </p>
                {!emailDialogResult.sent && (
                  <p className="mt-2 font-medium">
                    The verification email could not be sent. Use Resend below
                    after closing this message.
                  </p>
                )}
              </div>
              <DialogFooter className="mt-5">
                <Button type="button" onClick={closeEmailDialog}>
                  OK
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Confirm email change</DialogTitle>
                <DialogDescription>
                  Enter your current password to send a verification link to{' '}
                  <strong>{form.email}</strong>.
                </DialogDescription>
              </DialogHeader>
              <div>
                <label
                  className="field-label"
                  htmlFor="email-change-password"
                >
                  Current password
                </label>
                <Input
                  id="email-change-password"
                  className="mt-1"
                  type="password"
                  autoComplete="current-password"
                  autoFocus
                  value={emailDialogPassword}
                  onChange={(event) => {
                    setEmailDialogPassword(event.target.value);
                    setEmailDialogError('');
                  }}
                />
                {emailDialogError && (
                  <p className="mt-2 text-xs text-destructive">
                    {emailDialogError}
                  </p>
                )}
              </div>
              <DialogFooter className="mt-5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEmailDialog}
                  disabled={emailDialogLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={confirmEmailChange}
                  disabled={emailDialogLoading || !emailDialogPassword}
                >
                  {emailDialogLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />{' '}
                      Confirming...
                    </>
                  ) : (
                    'Confirm'
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ImageCropDialog
        open={Boolean(crop)}
        file={crop?.file ?? null}
        title={crop?.kind === 'logo' ? 'Crop agency logo' : 'Crop headshot'}
        description={
          crop?.kind === 'logo'
            ? 'Drag and zoom the logo inside the 8:3 frame. The frame is the shape used on marketing assets.'
            : 'Drag and zoom your photo inside the square frame. The square crop is used on reels, flyers, and posts.'
        }
        aspect={crop?.kind === 'logo' ? 8 / 3 : 1}
        outputWidth={800}
        outputHeight={crop?.kind === 'logo' ? 300 : 800}
        outputType="image/png"
        fileNamePrefix={crop?.kind === 'logo' ? 'agency-logo' : 'headshot'}
        onCancel={() => setCrop(null)}
        onUploaded={(url) => {
          if (!crop) return;
          const kind = crop.kind;
          setCrop(null);
          void saveImage(kind, url);
        }}
      />
    </div>
  );
}
