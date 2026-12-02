import { ReactNode } from 'react';
import { PortalShell } from '@/components/portal/shell/portal-shell';
import { getPortalShellProps } from '@/lib/portal/shell-data';

export const dynamic = 'force-dynamic';

export default async function MyProfileLayout({
  children,
}: {
  children: ReactNode;
}) {
  const props = await getPortalShellProps();
  return <PortalShell {...props}>{children}</PortalShell>;
}
