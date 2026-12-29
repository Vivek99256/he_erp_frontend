'use client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fetchPartners, lmsDelete, lmsSave, type Row } from '@/services/staff-lms';
import { nice } from '@/features/talent/journey-dialog';
import { RecordsCard } from '@/features/talent/records-card';
import { byId, choices, day, Loaded, useLmsRun } from './shared';

/** People & Competency > LMS > Administration & Governance. Users and roles stay in the ERP's own screens. */
export function LmsAdminScreen() {
  return <Loaded name="admin" load={fetchPartners}>{(d) => <View {...d} />}</Loaded>;
}

const col = (head: string, value: (r: Row) => string): [string, (r: Row) => string, (r: Row) => string] => [head, value, value];
const text = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));

function View({ trainers, vendors }: { trainers: Row[]; vendors: Row[] }) {
  const run = useLmsRun();
  return (
    <Tabs defaultValue="trainers">
      <TabsList><TabsTrigger value="trainers">Trainers</TabsTrigger><TabsTrigger value="vendors">Vendors</TabsTrigger></TabsList>
      <TabsContent value="trainers">
        <RecordsCard one="trainer" rows={trainers} run={run} initial={{ type: 'internal' }} save={(id, body) => lmsSave('admin/trainers', id, body)} remove={(id) => lmsDelete(`admin/trainers/${id}`)}
          columns={[col('Name', (r) => text(r.name)), col('E-mail', (r) => text(r.email)), col('Type', (r) => nice(r.type)), col('Vendor', (r) => text(r.vendor)), col('Specialisation', (r) => text(r.specialisation))]}
          fields={[{ key: 'name', label: 'Name', required: true }, { key: 'email', label: 'E-mail', type: 'email' }, { key: 'phone', label: 'Phone' },
            { key: 'type', label: 'Type', type: 'select', required: true, options: choices(['internal', 'external'], nice) }, { key: 'vendor_id', label: 'Vendor', type: 'select', options: byId(vendors.map((v) => ({ id: v.id, name: String(v.name) }))) },
            { key: 'specialisation', label: 'Specialisation' }, { key: 'hourly_rate', label: 'Hourly rate', type: 'number' }, { key: 'currency', label: 'Currency (3 letters)' }]} />
      </TabsContent>
      <TabsContent value="vendors">
        <RecordsCard one="vendor" rows={vendors} run={run} initial={{ service_type: 'content' }} save={(id, body) => lmsSave('admin/vendors', id, body)} remove={(id) => lmsDelete(`admin/vendors/${id}`)}
          columns={[col('Name', (r) => text(r.name)), col('Code', (r) => text(r.code)), col('Contact person', (r) => text(r.contact_person)), col('Service', (r) => nice(r.service_type)), col('Contract ends', (r) => day(r.contract_end))]}
          fields={[{ key: 'name', label: 'Name', required: true }, { key: 'code', label: 'Code' }, { key: 'contact_person', label: 'Contact person' },
            { key: 'service_type', label: 'Service type', type: 'select', required: true, options: choices(['content', 'platform', 'mixed'], nice) },
            { key: 'contract_start', label: 'Contract start', type: 'date' }, { key: 'contract_end', label: 'Contract end', type: 'date' }, { key: 'contract_value', label: 'Contract value', type: 'number' }]} />
      </TabsContent>
    </Tabs>
  );
}
