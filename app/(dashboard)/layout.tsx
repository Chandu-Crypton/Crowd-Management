import React from 'react';
import { AppShell } from '@/components/app-shell';
import { CrowdProvider } from '@/components/crowd-provider';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CrowdProvider>
      <AppShell>{children}</AppShell>
    </CrowdProvider>
  );
}
