'use client';

import { useQuery } from '@tanstack/react-query';

import { NewImport } from '@/features/academic-masters/syllabus-import-screen';
import { Loading } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { fetchSyllabusImport, fetchSyllabusOptions } from '@/services/syllabus-import';
import { toast } from '@/stores/toast-store';

/** The teaching scheme sources (PDF, official URL, saved web page) inside the upload popup. */
export function SyllabusUploadPanel({ onOpenDocument }: { onOpenDocument: (documentId: number) => void }) {
  const { ready, institute_id } = useLive();
  const options = useQuery({ queryKey: ['live', 'syllabus-options', institute_id], queryFn: fetchSyllabusOptions, enabled: ready, retry: false });
  if (institute_id === 'all') return <p className="text-sm text-slate-600">Choose one institute in the header first.</p>;
  if (!ready || options.isLoading) return <Loading />;
  if (!options.data) return <p className="text-sm text-red-700" role="alert">{(options.error as Error)?.message}</p>;
  const open = async (importId: number) => {
    try {
      const found = await fetchSyllabusImport(importId);
      if (found.document_id) onOpenDocument(found.document_id);
    } catch (err) {
      toast.error('Could not open the import', (err as Error).message);
    }
  };
  return <NewImport options={options.data} onOpen={open} />;
}
