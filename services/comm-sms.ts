import { liveGet, livePost } from '@/lib/api/live';
import type { Meta } from './comm-content';

type Msg = { message: string };
export interface SmsTemplate { id: number; name: string; content: string }
export interface ParentSetup { gateway: boolean; number_types: { value: string; label: string }[]; templates: SmsTemplate[] }
export interface StaffSetup { gateway: boolean; templates: SmsTemplate[]; profiles: { id: number; name: string }[]; departments: { id: number; name: string }[] }
export interface ParentRecipient { id: number; name: string; enrollment_no: string | null; standard: string | null; division: string | null; number: string | null; valid: boolean }
export interface StaffRecipient { id: number; name: string; department: string | null; profile: string | null; number: string | null; valid: boolean }

export const fetchParentSetup = () => liveGet<{ data: ParentSetup }>('comm/sms/parents/setup').then((r) => r.data);
export const fetchParentRecipients = (p: { standard_id: number; division_id: number; number_type: string }) => liveGet<{ data: ParentRecipient[] }>('comm/sms/parents/students', p).then((r) => r.data);
export const sendParentSms = (body: { standard_id: number; division_id: number; number_type: string; student_ids: number[]; text: string; confirm: true }) => livePost<Msg>('comm/sms/parents', body);
export const fetchStaffSetup = () => liveGet<{ data: StaffSetup }>('comm/sms/staff/setup').then((r) => r.data);
export const fetchStaffRecipients = (p: { profile_id?: string; department_id?: string }) => liveGet<{ data: StaffRecipient[] }>('comm/sms/staff/list', p).then((r) => r.data);
export const sendStaffSms = (body: { staff_ids: number[]; text: string; confirm: true }) => livePost<Msg>('comm/sms/staff', body);

export interface SmsReportRow { id: number; sent_on: string; name: string | null; enrollment_no: string | null; class: string | null; number: string | null; text: string | null; module: string | null; message_id: string | null; status: string | null; status_detail: string | null; delivered_at: string | null }
export const fetchSmsReport = (p: Record<string, string | number | undefined>) => liveGet<{ data: SmsReportRow[]; meta: Meta }>('comm/sms/report', p);
