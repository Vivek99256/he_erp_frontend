'use client';
import * as React from 'react';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/layout/page-header';
import { ProfileScreen } from '@/features/account/profile-screen';
import { useSession } from '@/hooks/use-session';
import { DashboardSettingScreen, LanguageScreen, MobileMenuScreen } from '@/features/account/settings-screens';
import { ManageInstituteScreen } from '@/features/account/manage-institute-screen';
import { CustomModuleScreen } from '@/features/account/custom-module-screens';
import { DeviceCheckScreen, ErpStatusScreen, ImplementationScreen, OnboardingScreen } from '@/features/account/guide-screens';

/** Tools of the account menu (/account/<tool>): Admin profile only, as in the old ERP. */
const TOOLS: Record<string, { title: string; description: string; Screen: React.ComponentType; superOnly?: boolean }> = {
  language: { title: 'Language setting', description: 'Rename the words used on screens.', Screen: LanguageScreen },
  'mobile-menu': { title: 'Mobile app menu rights', description: 'Choose the tiles on the mobile app home screen.', Screen: MobileMenuScreen },
  dashboard: { title: 'Dashboard setting', description: 'Choose the boxes on your dashboard.', Screen: DashboardSettingScreen },
  'erp-status': { title: 'ERP status', description: 'How much data each module holds.', Screen: ErpStatusScreen },
  implementation: { title: 'Implementation', description: 'Set the institute up step by step.', Screen: ImplementationScreen },
  onboarding: { title: 'Onboarding', description: 'Which pages already hold data.', Screen: OnboardingScreen },
  'custom-module': { title: 'Custom module', description: 'Make a data-entry page with its own table.', Screen: CustomModuleScreen },
  'manage-institute': { title: 'Manage institute', description: 'Details of the institutes of this account.', Screen: ManageInstituteScreen, superOnly: true },
  'device-check': { title: 'Device check', description: 'Can this device run the ERP?', Screen: DeviceCheckScreen },
};

export function AccountToolPage({ tool }: { tool: string }) {
  const { data } = useSession();
  // every signed-in user has a profile; the other tools are for administrators
  if (tool === 'profile') return <div><PageHeader title="My profile" description="Your account and contact details." /><ProfileScreen /></div>;
  const t = TOOLS[tool];
  if (!t) notFound();
  if (data && t.superOnly && data.user.roleLabel !== 'Super Admin') return <PageHeader title={t.title} description="This page is available to the Super Admin profile only." />;
  if (data && !t.superOnly && data.user.roleLabel !== 'Admin' && data.user.roleLabel !== 'Super Admin') return <PageHeader title={t.title} description="This page is available to the Admin profile only." />;
  return (
    <div>
      <PageHeader title={t.title} description={t.description} />
      <t.Screen />
    </div>
  );
}
