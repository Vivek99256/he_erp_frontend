export const ADMISSION_STATUS_BADGE = (val?: string | null): 'success' | 'warning' | 'danger' | 'info' | 'neutral' => {
  const s = (val ?? '').toLowerCase();
  if (['submitted', 'eligible', 'selected', 'accepted', 'confirmed', 'verified', 'paid', 'waived'].includes(s)) return 'success';
  if (['rejected', 'declined', 'expired', 'cancelled', 'ineligible'].includes(s)) return 'danger';
  if (['waitlisted', 'on_hold', 'resubmit', 'issued', 'uploaded', 'partial'].includes(s)) return 'warning';
  return 'neutral';
};
