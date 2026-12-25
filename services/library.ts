import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface LibraryBook {
  id: number; title: string; sub_title: string | null; material_resource_type: string; edition: string | null; author_name: string | null; isbn_issn: string | null;
  classification: string | null; publisher_name: string | null; publish_year: number; publish_place: string | null; pages: string | null; call_number: string | null;
  language: string | null; subject: string | null; price: number; price_currency: string | null; series_title: string | null; tags: string | null; source: string | null;
  notes: string | null; review: string | null; copies: number; issued: number; overdue: number; available: number;
}
export interface LibraryCopy {
  id: number; item_code: string; received_date: string | null; remarks: string | null; circulation_id: number | null; issued_date: string | null; due_date: string | null;
  enrollment_no: string | null; holder: string; on_loan: boolean; overdue: boolean;
}
export interface LibraryLookups {
  subjects: string[]; authors: string[]; publishers: string[]; materials: string[]; languages: string[];
  standards: { id: number; name: string }[]; divisions: { id: number; name: string }[];
}
export interface LibraryMember { id: number; enrollment_no: string; name: string; mobile: string | null; class: string; on_loan: number; overdue: number }
export interface LibraryLoan { id: number; book_id: number; title: string; author_name: string | null; item_code: string | null; issued_date: string | null; due_date: string | null; return_date: string | null; overdue: boolean }
export interface CatalogueRow {
  id: number; item_code: string; book_id: number; title: string; author_name: string | null; publisher_name: string | null; material_resource_type: string | null;
  subject: string | null; language: string | null; isbn_issn: string | null; call_number: string | null; price: number; due_date: string | null; status: string;
}
export interface CirculationRow {
  id: number; student_id: number; enrollment_no: string; name: string; mobile: string | null; class: string; title: string; item_code: string | null;
  issued_date: string | null; due_date: string | null; return_date: string | null; days_overdue: number;
}

export const fetchLibraryLookups = () => liveGet<{ data: LibraryLookups }>('library/lookups').then((r) => r.data);

export const fetchBooks = (p: Record<string, string | number | undefined>) =>
  liveGet<{ data: LibraryBook[]; meta: { page: number; per_page: number; total: number; last_page: number } }>('library/books', p);
export const saveBook = (id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`library/books/${id}`, body) : livePost<{ message: string }>('library/books', body);
export const deleteBook = (id: number) => liveDelete<{ message: string }>(`library/books/${id}`);

export const fetchCopies = (bookId: number) => liveGet<{ data: LibraryCopy[]; meta: { title: string } }>(`library/books/${bookId}/items`);
export const addCopies = (bookId: number, count: number) => livePost<{ message: string }>(`library/books/${bookId}/items`, { count });
export const deleteCopy = (id: number) => liveDelete<{ message: string }>(`library/items/${id}`);

export const fetchMembers = (q: string) => liveGet<{ data: LibraryMember[] }>('library/members', { q }).then((r) => r.data);
export const fetchLoans = (studentId: number) => liveGet<{ data: { open: LibraryLoan[]; recent: LibraryLoan[] } }>('library/loans', { student_id: studentId }).then((r) => r.data);
export const issueBook = (body: { student_id: number; item_id: number; due_date: string; issue_date?: string }) => livePost<{ message: string }>('library/issue', body);
export const returnBook = (body: { circulation_id?: number; item_code?: string }) =>
  livePost<{ message: string; data: { title: string; item_code: string; student: string; enrollment_no: string; days_late: number } }>('library/return', body);
export const renewLoan = (id: number, due_date: string) => livePost<{ message: string }>(`library/circulation/${id}/renew`, { due_date });

export const fetchCatalogueReport = (p: Record<string, string | undefined>) =>
  liveGet<{ data: CatalogueRow[]; meta: { total: number; truncated: boolean } }>('library/reports/catalogue', p);
export const fetchCirculationReport = (p: Record<string, string | undefined>) =>
  liveGet<{ data: CirculationRow[]; meta: { total: number; truncated: boolean; type: string } }>('library/reports/circulation', p);
