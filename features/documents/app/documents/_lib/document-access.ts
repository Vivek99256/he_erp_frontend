'use client';

/**
 * Whether to offer the document screens. Cosmetic only: Laravel's `api.rights` allows the document routes to
 * Admin and Super Admin and refuses everyone else, whatever the browser decides.
 */
export function canAccessDocumentsRole(role: string | undefined, roleLabel: string | undefined): boolean {
  const name = `${role ?? ''} ${roleLabel ?? ''}`.toLowerCase().replace(/_/g, ' ');
  return name.includes('admin') && !name.includes('student');
}
