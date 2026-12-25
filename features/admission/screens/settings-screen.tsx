'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import { fetchAdmissionSettings, saveAdmissionSettings } from '@/services/admission';
import { toast } from '@/stores/toast-store';

// the values the backend accepts for the two non yes/no rules
const CHOICES: Record<string, { value: string; label: string }[]> = {
  fee_condition: [
    { value: 'none', label: 'No fee needed' },
    { value: 'any_payment', label: 'Any payment' },
    { value: 'full', label: 'Paid in full' },
  ],
  duplicate_inquiry_match: [
    { value: 'none', label: 'Do not check' },
    { value: 'mobile', label: 'Same mobile' },
    { value: 'email', label: 'Same e-mail' },
    { value: 'mobile_name', label: 'Same mobile and name' },
  ],
};

export function AdmissionSettingsScreen(_props: CustomProps) {
  const { ready, institute_id } = useLive();
  const q = useQuery({
    queryKey: ['live', 'admission-settings', institute_id],
    queryFn: fetchAdmissionSettings,
    enabled: ready,
  });

  const [draft, setDraft] = React.useState<Record<string, any>>({});
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (q.data?.settings) setDraft(q.data.settings);
  }, [q.data]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await saveAdmissionSettings(draft);
      toast.success('Saved', res.message);
      q.refetch();
    } catch (err) {
      toast.error('Failed to save', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!ready || q.isLoading) return <Skeleton className="h-64 w-full rounded-card" />;
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;

  const entries = Object.entries(draft);

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-navy">Admission Workflow Policy</h3>
            <p className="text-support text-text-secondary">Configure verification, eligibility, and confirmation rules.</p>
          </div>
          <Button size="sm" onClick={save} loading={saving}>
            <Save className="size-3.5" />
            Save settings
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {entries.map(([key, val]) => {
            const isBool = val === true || val === false || val === '0' || val === '1' || val === 0 || val === 1;
            return (
              <div key={key} className="flex items-center justify-between gap-3 rounded-control border border-border p-3">
                <span className="text-sm font-medium capitalize text-foreground">{key.replace(/_/g, ' ')}</span>
                {isBool ? (
                  <Switch
                    checked={val === true || val === '1' || val === 1}
                    onCheckedChange={(chk) => setDraft((p) => ({ ...p, [key]: chk ? '1' : '0' }))}
                  />
                ) : CHOICES[key] ? (
                  <div className="w-52">
                    <Select
                      value={String(val ?? '')}
                      onValueChange={(v) => setDraft((p) => ({ ...p, [key]: v }))}
                      options={CHOICES[key]}
                    />
                  </div>
                ) : (
                  <Input
                    className="h-8 w-44"
                    value={String(val ?? '')}
                    onChange={(e) => setDraft((p) => ({ ...p, [key]: e.target.value }))}
                  />
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
