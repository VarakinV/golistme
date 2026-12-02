import { LoginForm } from '@/components/auth/login-form';
import { Toaster } from '@/components/ui/sonner';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    callbackUrl?: string;
    emailChanged?: string;
    emailChangeError?: string;
  }>;
}) {
  const { callbackUrl, emailChanged, emailChangeError } = await searchParams;
  const safeCallback =
    callbackUrl && callbackUrl.startsWith('/') && !callbackUrl.startsWith('//')
      ? callbackUrl
      : '/portal?loginSuccess=1';

  const notice =
    emailChanged === '1'
      ? 'Your new email is confirmed. Sign in with the new email address.'
      : emailChangeError === 'email_taken'
        ? 'That email address is no longer available. Sign in and choose a different one.'
        : null;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50 p-4">
      {notice && (
        <div className="w-full max-w-md rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice}
        </div>
      )}
      <LoginForm callbackUrl={safeCallback} />
      <Toaster richColors />
    </div>
  );
}