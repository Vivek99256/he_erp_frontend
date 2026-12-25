'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CopyPlus, History, Plus, Save, ShieldCheck, SlidersHorizontal, Trash2 } from 'lucide-react';
import { DurationRangeInput } from '@/components/internships/duration-range-input';
import { WeightageRubricBuilder } from '@/components/internships/weightage-rubric-builder';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/checkbox';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { toast } from '@/stores/toast-store';
import {
  DOCUMENT_CATALOG,
  activatePolicyVersion,
  createInternshipType,
  deleteInternshipType,
  fetchInternshipPolicy,
  saveNewPolicyVersion,
  updateInternshipType,
  type InternshipTypeRule,
} from '@/services/internships';
import { cn } from '@/lib/utils';
import type { CustomProps } from '@/features/engine/types';

const NEW_TYPE_TEMPLATE: Omit<InternshipTypeRule, 'id' | 'policy_id' | 'is_system' | 'sort_order'> = {
  code: '',
  name: '',
  description: '',
  is_active: true,
  min_weeks: 4,
  max_weeks: 12,
  credit_bearing: false,
  credits_awarded: 0,
  is_mandatory: false,
  eligible_section_ids: [],
  eligible_standard_ids: [],
  logbook_cadence: 'weekly',
  required_documents: ['offer_letter', 'completion_certificate'],
  evaluation_components: [
    { key: 'faculty', label: 'Faculty Guide Assessment', evaluator: 'faculty', weightage: 50, criteria: ['Progress & quality'] },
    { key: 'industry', label: 'Industry Mentor Evaluation', evaluator: 'industry', weightage: 50, criteria: ['Workplace execution'] },
  ],
  allow_midterm_eval: true,
  require_report_viva: false,
  application_approval_flow: 'coordinator',
  self_arranged_approval_flow: 'coordinator_and_hod',
};

export function InternshipPolicyScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const policyQuery = useQuery({
    queryKey: ['live', 'internships', 'policy', institute_id],
    queryFn: fetchInternshipPolicy,
    enabled: ready,
  });

  const payload = policyQuery.data;
  const types = payload?.types ?? [];

  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [draft, setDraft] = React.useState<InternshipTypeRule | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [addOpen, setAddOpen] = React.useState(false);
  const [newType, setNewType] = React.useState(NEW_TYPE_TEMPLATE);

  const [versionOpen, setVersionOpen] = React.useState(false);
  const [versionForm, setVersionForm] = React.useState({ name: '', notes: '' });
  const [historyOpen, setHistoryOpen] = React.useState(false);

  React.useEffect(() => {
    if (types.length === 0) return;
    const match = selectedId ? types.find((t) => t.id === selectedId) : undefined;
    const target = match ?? types[0];
    if (!match) setSelectedId(target.id);
    setDraft(structuredClone(target));
  }, [types, selectedId]);

  const selectType = (t: InternshipTypeRule) => {
    setSelectedId(t.id);
    setDraft(structuredClone(t));
  };

  const toggleIdInList = (list: number[], id: number) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const toggleDoc = (key: string) => {
    if (!draft) return;
    const has = draft.required_documents.includes(key);
    setDraft({
      ...draft,
      required_documents: has
        ? draft.required_documents.filter((d) => d !== key)
        : [...draft.required_documents, key],
    });
  };

  const validateDraft = (t: Pick<InternshipTypeRule, 'name' | 'min_weeks' | 'max_weeks' | 'evaluation_components'>) => {
    if (!t.name.trim()) return 'Internship type name is required.';
    if (t.min_weeks < 1 || t.min_weeks > t.max_weeks) return 'Minimum weeks must be less than or equal to maximum weeks.';
    const sum = t.evaluation_components.reduce((acc, c) => acc + (Number(c.weightage) || 0), 0);
    if (Math.abs(sum - 100) > 0.01) return `Evaluation component weightage must total 100% (currently ${sum}%).`;
    return null;
  };

  const saveTypeRules = async () => {
    if (!draft) return;
    const errMsg = validateDraft(draft);
    if (errMsg) {
      toast.warning('Check policy validation', errMsg);
      return;
    }
    setSaving(true);
    try {
      const res = await updateInternshipType(draft.id, draft);
      toast.success('Policy updated', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
      await policyQuery.refetch();
    } catch (err) {
      toast.error('Failed to save policy', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const addCustomType = async (e: React.FormEvent) => {
    e.preventDefault();
    const errMsg = validateDraft(newType);
    if (errMsg) {
      toast.warning('Check type rules', errMsg);
      return;
    }
    setSaving(true);
    try {
      const res = await createInternshipType(newType);
      toast.success('Custom type added', res.message);
      setAddOpen(false);
      setNewType(NEW_TYPE_TEMPLATE);
      setSelectedId(res.data.id);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
      await policyQuery.refetch();
    } catch (err) {
      toast.error('Failed to add type', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const removeCustomType = async () => {
    if (!draft || draft.is_system) return;
    setSaving(true);
    try {
      const res = await deleteInternshipType(draft.id);
      toast.success('Type removed', res.message);
      setSelectedId(null);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
      await policyQuery.refetch();
    } catch (err) {
      toast.error('Cannot delete type', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const saveVersioned = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!versionForm.name.trim()) {
      toast.warning('Enter ruleset name', 'Give this versioned policy ruleset a clear name.');
      return;
    }
    setSaving(true);
    try {
      const res = await saveNewPolicyVersion(versionForm);
      toast.success('New ruleset version created', res.message);
      setVersionOpen(false);
      setVersionForm({ name: '', notes: '' });
      setSelectedId(null);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
      await policyQuery.refetch();
    } catch (err) {
      toast.error('Failed to save ruleset version', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const switchVersion = async (id: number) => {
    setSaving(true);
    try {
      const res = await activatePolicyVersion(id);
      toast.success('Policy version activated', res.message);
      setHistoryOpen(false);
      setSelectedId(null);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
      await policyQuery.refetch();
    } catch (err) {
      toast.error('Failed to switch version', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!ready || policyQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-card" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-96 lg:col-span-4 rounded-card" />
          <Skeleton className="h-96 lg:col-span-8 rounded-card" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="size-4 text-primary" aria-hidden />
            <h2 className="font-display text-base font-bold text-navy">{payload?.policy.name ?? 'Internship Policy'}</h2>
            <Badge variant="info" className="tabular">v{payload?.policy.version_no ?? 1}</Badge>
            <Badge variant="success" className="gap-1"><ShieldCheck className="size-3" />Active ruleset</Badge>
          </div>
          <p className="text-support text-text-secondary">
            All Internship screens (Dashboard, Opportunities, Applications, Logbook, Evaluation, Viva, Credit, My Internship) read directly from this active policy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
            <History className="size-3.5" />
            Versions ({payload?.versions.length ?? 1})
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setVersionForm({
                name: `${payload?.policy.name ?? 'Internship Policy'} v${(payload?.policy.version_no ?? 1) + 1}`,
                notes: '',
              });
              setVersionOpen(true);
            }}
          >
            <CopyPlus className="size-3.5" />
            Save as new ruleset
          </Button>
          <Button type="button" size="sm" onClick={() => { setNewType(NEW_TYPE_TEMPLATE); setAddOpen(true); }}>
            <Plus className="size-3.5" />
            Add custom type
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* (A) Internship type catalog */}
        <Card className="p-3 lg:col-span-4">
          <div className="mb-2.5 flex items-center justify-between px-1">
            <h3 className="text-sm font-semibold text-navy">Internship type catalog</h3>
            <Badge variant="neutral" className="tabular">{types.length} types</Badge>
          </div>
          <div className="space-y-2">
            {types.map((t) => {
              const active = draft?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectType(t)}
                  className={cn(
                    'w-full rounded-card border p-3 text-left transition-colors duration-btn',
                    active
                      ? 'border-primary bg-primary-soft/50 shadow-card'
                      : 'border-border bg-surface hover:border-sky hover:bg-background',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-navy">{t.name}</span>
                    <Badge variant={t.is_active ? 'success' : 'neutral'}>
                      {t.is_active ? 'Active' : 'Disabled'}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-support text-text-secondary">{t.description || 'Custom institute internship type'}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="neutral" className="tabular">{t.min_weeks}–{t.max_weeks} wks</Badge>
                    <Badge variant={t.credit_bearing ? 'info' : 'neutral'}>
                      {t.credit_bearing ? `${t.credits_awarded} credits` : 'Non-credit'}
                    </Badge>
                    <Badge variant={t.is_mandatory ? 'warning' : 'neutral'}>
                      {t.is_mandatory ? 'Mandatory' : 'Optional'}
                    </Badge>
                    <Badge variant="neutral">Logbook: {t.logbook_cadence}</Badge>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* (B) Per-type rules editor */}
        <Card className="p-5 lg:col-span-8">
          {!draft ? (
            <p className="py-10 text-center text-sm text-text-secondary">Select an internship type on the left to configure its rules.</p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-navy">{draft.name}</h3>
                  <p className="text-support text-text-secondary">Code: <code>{draft.code}</code> · {draft.is_system ? 'Standard policy type' : 'Custom institute type'}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!draft.is_system && (
                    <Button type="button" variant="ghost" size="sm" onClick={removeCustomType} disabled={saving} className="text-danger-fg hover:text-danger-fg">
                      <Trash2 className="size-3.5" />
                      Delete
                    </Button>
                  )}
                  <Button type="button" size="sm" onClick={saveTypeRules} loading={saving}>
                    <Save className="size-3.5" />
                    Save type rules
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Type name" required>
                  {(a) => <Input {...a} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />}
                </Field>
                <div className="flex items-end gap-6 pb-1">
                  <div className="flex items-center gap-2">
                    <Switch id="type-active" checked={draft.is_active} onCheckedChange={(v) => setDraft({ ...draft, is_active: v })} />
                    <OptionLabel id="type-active">Type enabled</OptionLabel>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch id="type-mandatory" checked={draft.is_mandatory} onCheckedChange={(v) => setDraft({ ...draft, is_mandatory: v })} />
                    <OptionLabel id="type-mandatory">Mandatory for compliance</OptionLabel>
                  </div>
                </div>
              </div>

              <Field label="Description">
                {(a) => <Textarea {...a} rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />}
              </Field>

              {/* Duration + Credits */}
              <div className="grid grid-cols-1 gap-4 rounded-card border border-border bg-background/40 p-4 md:grid-cols-2">
                <div>
                  <p className="mb-2 text-sm font-semibold text-navy">Allowed duration range</p>
                  <DurationRangeInput
                    minWeeks={draft.min_weeks}
                    maxWeeks={draft.max_weeks}
                    onChange={({ minWeeks, maxWeeks }) => setDraft({ ...draft, min_weeks: minWeeks, max_weeks: maxWeeks })}
                  />
                </div>
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-navy">Academic credits</p>
                  <div className="flex items-center gap-2.5">
                    <Switch
                      id="credit-bearing"
                      checked={draft.credit_bearing}
                      onCheckedChange={(v) => setDraft({ ...draft, credit_bearing: v, credits_awarded: v ? (draft.credits_awarded || 4) : 0 })}
                    />
                    <OptionLabel id="credit-bearing">Credit-bearing internship (NEP / AICTE)</OptionLabel>
                  </div>
                  {draft.credit_bearing && (
                    <Field label="Credits awarded upon completion">
                      {(a) => (
                        <Input
                          {...a}
                          type="number"
                          min={0.5}
                          max={40}
                          step={0.5}
                          value={draft.credits_awarded}
                          onChange={(e) => setDraft({ ...draft, credits_awarded: Number(e.target.value) || 0 })}
                        />
                      )}
                    </Field>
                  )}
                </div>
              </div>

              {/* Eligible Departments / Sections & Semesters */}
              <div className="space-y-3 rounded-card border border-border bg-background/40 p-4">
                <div>
                  <p className="text-sm font-semibold text-navy">Eligible departments / sections & semesters</p>
                  <p className="text-support text-text-secondary">Leave empty to allow all sections and semesters.</p>
                </div>
                <div className="space-y-2">
                  <p className="text-support font-semibold text-text-secondary">Sections ({draft.eligible_section_ids.length === 0 ? 'All sections' : `${draft.eligible_section_ids.length} selected`})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(lookups?.sections ?? []).map((sec) => {
                      const active = draft.eligible_section_ids.includes(sec.id);
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => setDraft({ ...draft, eligible_section_ids: toggleIdInList(draft.eligible_section_ids, sec.id) })}
                          className={cn(
                            'rounded-full border px-2.5 py-1 text-support font-medium transition-colors duration-btn',
                            active ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface text-text-secondary hover:border-sky',
                          )}
                        >
                          {sec.title}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-support font-semibold text-text-secondary">Semesters ({draft.eligible_standard_ids.length === 0 ? 'All semesters' : `${draft.eligible_standard_ids.length} selected`})</p>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                    {(lookups?.standards ?? [])
                      .filter((st) => draft.eligible_section_ids.length === 0 || draft.eligible_section_ids.includes(st.grade_id))
                      .map((st) => {
                        const active = draft.eligible_standard_ids.includes(st.id);
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setDraft({ ...draft, eligible_standard_ids: toggleIdInList(draft.eligible_standard_ids, st.id) })}
                            className={cn(
                              'rounded-full border px-2.5 py-1 text-support font-medium transition-colors duration-btn',
                              active ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface text-text-secondary hover:border-sky',
                            )}
                          >
                            {st.name}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Logbook cadence + Required Documents */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Logbook / Diary cadence" helper="Controls whether INS-073 Logbook is hidden, daily, or weekly.">
                  {(a) => (
                    <Select
                      {...a}
                      value={draft.logbook_cadence}
                      onValueChange={(v) => setDraft({ ...draft, logbook_cadence: v as InternshipTypeRule['logbook_cadence'] })}
                      options={[
                        { value: 'none', label: 'None (logbook disabled for this type)' },
                        { value: 'daily', label: 'Daily work log' },
                        { value: 'weekly', label: 'Weekly progress diary' },
                      ]}
                    />
                  )}
                </Field>

                <div className="space-y-2">
                  <span className="text-sm font-medium text-foreground">Required documents checklist</span>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {DOCUMENT_CATALOG.map((doc) => {
                      const did = `doc-${doc.key}`;
                      return (
                        <div key={doc.key} className="flex items-center gap-2">
                          <Checkbox id={did} checked={draft.required_documents.includes(doc.key)} onCheckedChange={() => toggleDoc(doc.key)} />
                          <OptionLabel id={did}><span className="text-[0.8125rem]">{doc.label}</span></OptionLabel>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Evaluation rubric builder + mid-term + report & viva toggles */}
              <div className="space-y-3 rounded-card border border-border bg-background/40 p-4">
                <WeightageRubricBuilder
                  components={draft.evaluation_components}
                  onChange={(evaluation_components) => setDraft({ ...draft, evaluation_components })}
                />
                <div className="flex flex-wrap gap-6 border-t border-border pt-3">
                  <div className="flex items-center gap-2">
                    <Switch id="allow-midterm" checked={draft.allow_midterm_eval} onCheckedChange={(v) => setDraft({ ...draft, allow_midterm_eval: v })} />
                    <OptionLabel id="allow-midterm">Enable Mid-Term + Final evaluations (INS-074)</OptionLabel>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch id="require-viva" checked={draft.require_report_viva} onCheckedChange={(v) => setDraft({ ...draft, require_report_viva: v })} />
                    <OptionLabel id="require-viva">Require Final Report & Viva (INS-075)</OptionLabel>
                  </div>
                </div>
              </div>

              {/* Approval workflows */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Opportunity application approval">
                  {(a) => (
                    <Select
                      {...a}
                      value={draft.application_approval_flow}
                      onValueChange={(v) => setDraft({ ...draft, application_approval_flow: v as InternshipTypeRule['application_approval_flow'] })}
                      options={[
                        { value: 'auto', label: 'Auto-approve if eligible' },
                        { value: 'coordinator', label: 'Faculty / Placement coordinator' },
                        { value: 'hod', label: 'Department HOD' },
                        { value: 'coordinator_and_hod', label: 'Coordinator + HOD two-step' },
                      ]}
                    />
                  )}
                </Field>
                <Field label="Self-arranged internship approval">
                  {(a) => (
                    <Select
                      {...a}
                      value={draft.self_arranged_approval_flow}
                      onValueChange={(v) => setDraft({ ...draft, self_arranged_approval_flow: v as InternshipTypeRule['self_arranged_approval_flow'] })}
                      options={[
                        { value: 'coordinator', label: 'Faculty coordinator' },
                        { value: 'hod', label: 'Department HOD' },
                        { value: 'coordinator_and_hod', label: 'Coordinator + HOD two-step' },
                      ]}
                    />
                  )}
                </Field>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Add Custom Type Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent title="Add custom internship type" description="Define a new internship type and its academic policy rules." size="lg">
          <form onSubmit={addCustomType} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Type name" required>
                {(a) => <Input {...a} value={newType.name} onChange={(e) => setNewType({ ...newType, name: e.target.value })} placeholder="e.g. Research Immersion" />}
              </Field>
              <Field label="Short code">
                {(a) => <Input {...a} value={newType.code} onChange={(e) => setNewType({ ...newType, code: e.target.value })} placeholder="e.g. research_immersion" />}
              </Field>
            </div>
            <Field label="Description">
              {(a) => <Textarea {...a} rows={2} value={newType.description} onChange={(e) => setNewType({ ...newType, description: e.target.value })} />}
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DurationRangeInput
                minWeeks={newType.min_weeks}
                maxWeeks={newType.max_weeks}
                onChange={({ minWeeks, maxWeeks }) => setNewType({ ...newType, min_weeks: minWeeks, max_weeks: maxWeeks })}
              />
              <Field label="Logbook cadence">
                {(a) => (
                  <Select
                    {...a}
                    value={newType.logbook_cadence}
                    onValueChange={(v) => setNewType({ ...newType, logbook_cadence: v as InternshipTypeRule['logbook_cadence'] })}
                    options={[
                      { value: 'none', label: 'None' },
                      { value: 'daily', label: 'Daily' },
                      { value: 'weekly', label: 'Weekly' },
                    ]}
                  />
                )}
              </Field>
            </div>
            <WeightageRubricBuilder
              components={newType.evaluation_components}
              onChange={(evaluation_components) => setNewType({ ...newType, evaluation_components })}
            />
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Create type</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Save as New Ruleset Version Modal */}
      <Dialog open={versionOpen} onOpenChange={setVersionOpen}>
        <DialogContent title="Save as new policy ruleset" description="Creates a new versioned policy snapshot while preserving history." size="md">
          <form onSubmit={saveVersioned} className="space-y-4">
            <Field label="Ruleset version name" required>
              {(a) => <Input {...a} value={versionForm.name} onChange={(e) => setVersionForm({ ...versionForm, name: e.target.value })} />}
            </Field>
            <Field label="Change log / notes">
              {(a) => <Textarea {...a} rows={3} value={versionForm.notes} onChange={(e) => setVersionForm({ ...versionForm, notes: e.target.value })} placeholder="Document what changed in this policy version..." />}
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setVersionOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save new ruleset</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Policy Versions History Modal */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent title="Policy ruleset versions" description="Version history for this institute." size="md">
          <div className="space-y-2.5">
            {(payload?.versions ?? []).map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-3 rounded-card border border-border p-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-navy">{v.name}</span>
                    <Badge variant="neutral" className="tabular">v{v.version_no}</Badge>
                    {v.is_active && <Badge variant="success">Active</Badge>}
                  </div>
                  <p className="mt-0.5 text-support text-text-secondary">{v.notes || 'No changelog notes'}</p>
                </div>
                {!v.is_active && (
                  <Button size="sm" variant="outline" onClick={() => switchVersion(v.id)} loading={saving}>
                    <Check className="size-3.5" />
                    Activate
                  </Button>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
