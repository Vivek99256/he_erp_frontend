import { c, cards, custom, f, form, k, lazyCustom, list, report, tabs } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import { PROGRAMS } from '@/lib/mock/gen';
import { BANKS, CASHIERS, FEE_HEADS, receiptNo } from './data';
import { FeeCollectionScreen } from './fee-collection';
import { ReceiptsScreen } from './receipts-screen';

const PROGS = [...PROGRAMS];
const SEMS = ['1', '2', '3', '4', '5', '6', '7', '8'];
const MODES = ['Cash', 'Cheque', 'UPI', 'DD', 'POS', 'NACH', 'Online'];
const ADM_YEARS = ['2023', '2024', '2025', '2026'];
const CONCESSION_TYPES = ['Sibling concession', 'Merit scholarship', 'Staff ward', 'Government scholarship', 'Financial hardship', 'Sports quota'];
const CANCEL_TYPES = ['Wrong amount', 'Wrong student', 'Duplicate entry', 'Cheque bounced', 'Payment mode correction'];
const BANK_LIST = [...BANKS];
const HEADS = [...FEE_HEADS];
const CASHIER_LIST = [...CASHIERS];
const DEPTS = ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Library', 'Hostel', 'Administration'];

/** Receipt-number generator for sample rows (descending from a base number). */
const rcp = (base: number) => ({ gen: (_r: unknown, i: number) => receiptNo(base - i * 2) });
const otherRcp = { gen: (_r: unknown, i: number) => `OFR/26-27/${String(312 - i).padStart(5, '0')}` };

/** finance screens. Keys are operation ids from config/navigation.ts. Payments are always validated on the server; these screens only collect input. */
export const financeScreens: ScreenMap = {
  // ───────────────────────────── Fees ─────────────────────────────
  'finance.fees.collection': custom(FeeCollectionScreen),
  'finance.fees.receipts': custom(ReceiptsScreen),
  'finance.fees.liveCollect': lazyCustom(() => import('./fees/collect-screen').then((m) => m.LiveFeesCollectScreen)),
  'finance.fees.liveOnline': lazyCustom(() => import('./fees/receipts-list-view').then((m) => m.LiveOnlineFeesScreen)),
  'finance.fees.liveCancel': lazyCustom(() => import('./fees/receipts-list-view').then((m) => m.LiveFeesCancelScreen)),
  'finance.fees.liveChequeReconciliation': lazyCustom(() => import('./cheque-reconciliation').then((m) => m.ChequeReconciliationScreen)),
  'finance.fees.liveRefund': lazyCustom(() => import('./fees/refund-screen').then((m) => m.LiveFeesRefundScreen)),
  'finance.fees.liveOtherCollect': lazyCustom(() => import('./fees/other-fees-view').then((m) => m.LiveOtherFeesCollectScreen)),
  'finance.fees.liveOtherCancel': lazyCustom(() => import('./fees/other-fees-view').then((m) => m.LiveOtherFeesCancelScreen)),
  'finance.fees.liveWaiver': lazyCustom(() => import('./fees/waiver-screen').then((m) => m.LiveFeesWaiverScreen)),
  'finance.fees.liveScholarship': lazyCustom(() => import('./fees/scholarship-screen').then((m) => m.LiveGovtScholarshipScreen)),
  'finance.fees.liveReportCollection': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'collection' }))),
  'finance.fees.liveReportStatus': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'status' }))),
  'finance.fees.liveReportDefaulter': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'defaulter' }))),
  'finance.fees.liveReportCancel': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'cancel' }))),
  'finance.fees.liveReportRefund': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'refund' }))),
  'finance.fees.liveReportWaiver': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'waiver' }))),
  'finance.fees.liveReportOther': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'other' }))),
  'finance.fees.liveReportBreakoff': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'breakoff' }))),
  'finance.fees.liveReportChequeCash': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'cheque_cash' }))),
  'finance.fees.liveReportHeadwise': lazyCustom(() => import('./reports/fees-report-screen').then((m) => (p) => m.LiveFeesReportScreen({ ...p, reportType: 'headwise' }))),
  // Fees Master screens
  'finance.fees.masterConfig': lazyCustom(() => import('./masters/config-master-screen').then((m) => m.LiveFeesConfigMasterScreen)),
  'finance.fees.masterLate': lazyCustom(() => import('./masters/late-master-screen').then((m) => m.LiveFeesLateMasterScreen)),
  'finance.fees.masterReceiptBook': lazyCustom(() => import('./masters/receipt-book-master-screen').then((m) => m.LiveFeesReceiptBookMasterScreen)),
  'finance.fees.masterTitle': lazyCustom(() => import('./masters/fees-title-screen').then((m) => m.LiveFeesTitleScreen)),
  'finance.fees.masterOtherTitle': lazyCustom(() => import('./masters/other-fees-title-screen').then((m) => m.LiveOtherFeesTitleScreen)),
  'finance.fees.masterBreakoff': lazyCustom(() => import('./masters/breakoff-screen').then((m) => (p) => m.LiveFeesBreakoffScreen({ ...p, updateMode: false }))),
  'finance.fees.masterUpdateBreakoff': lazyCustom(() => import('./masters/breakoff-screen').then((m) => (p) => m.LiveFeesBreakoffScreen({ ...p, updateMode: true }))),
  'finance.fees.masterMapYear': lazyCustom(() => import('./masters/map-year-screen').then((m) => m.LiveMapYearScreen)),
  'finance.fees.masterMonthHeader': lazyCustom(() => import('./masters/month-header-screen').then((m) => m.LiveFeesMonthHeaderScreen)),
  'finance.fees.masterOtherFeeMap': lazyCustom(() => import('./masters/other-fee-map-screen').then((m) => m.LiveOtherFeeMapScreen)),
  'finance.fees.masterBank': lazyCustom(() => import('./masters/bank-master-screen').then((m) => m.LiveBankMasterScreen)),
  'finance.fees.masterCircular': lazyCustom(() => import('./masters/circular-master-screen').then((m) => m.LiveFeesCircularMasterScreen)),
  'finance.fees.masterPaymentGateway': lazyCustom(() => import('./masters/payment-gateway-screen').then((m) => m.LivePaymentGatewayScreen)),

  'finance.fees.dues': report({
    title: 'Outstanding dues', description: 'Students with fees pending as on 12 Aug 2026, academic year 2026-27.',
    filters: [f.select('program', 'Programme', PROGS), f.select('semester', 'Semester', SEMS), f.select('status', 'Status', ['Overdue', 'Due', 'Partially paid', 'Defaulter'])],
    cols: [
      c.person('student', 'Student'), c.pick('program', 'Programme', PROGS), c.pick('semester', 'Semester', SEMS),
      c.money('net', 'Net fee', [60000, 180000]),
      c.money('paid', 'Paid', [0, 100000], { gen: (r, _i, row) => Math.round((Number(row.net) * r.int(15, 90)) / 100 / 100) * 100 }),
      c.money('outstanding', 'Outstanding', [0, 100000], { gen: (_r, _i, row) => Number(row.net) - Number(row.paid) }),
      c.num('overdueDays', 'Days overdue', [1, 120]), c.date('lastReceipt', 'Last receipt', ['2026-05-01', '2026-08-12']),
      c.status('status', 'Status', ['Overdue', 'Due', 'Partially paid', 'Defaulter'], [4, 3, 3, 1]),
    ],
    kpis: [k.sumMoney('Total outstanding', 'outstanding'), k.count('Students with dues'), k.countWhere('Overdue', 'status', 'Overdue'), k.countWhere('Defaulters', 'status', 'Defaulter', 'More than 90 days')],
    chart: { kind: 'hbar', title: 'Outstanding by programme', groupBy: 'program', value: { agg: 'sum', key: 'outstanding' }, label: 'Outstanding' },
    rowActions: [{ label: 'Collect fee', icon: 'Wallet', href: '/finance/fees/collection' }, { label: 'Send reminder', icon: 'Send', message: 'Reminder queued for the guardian (sample)' }],
    bulkActions: [{ label: 'Send reminders', message: 'Reminders queued' }, { label: 'Export selected' }], exportName: 'outstanding-dues', searchPlaceholder: 'Search student or programme',
  }),

  'finance.fees.concessions': tabs({
    title: 'Concessions',
    description: 'Fee concessions and scholarships. Amounts above the counter limit need approval from the accounts head.',
    tabs: [
      { id: 'register', label: 'Concession register', screen: list({
        cols: [
          c.person('student', 'Student'), c.pick('program', 'Programme', PROGS), c.pick('type', 'Concession type', CONCESSION_TYPES), c.pick('head', 'Fee head', ['Tuition fee', 'Development fee', 'Examination fee']),
          c.money('amount', 'Amount', [2000, 40000]), c.pick('validity', 'Valid for', ['Term 1', 'Term 2', 'Full year']),
          c.date('grantedOn', 'Requested on', ['2026-06-01', '2026-08-12']), c.text('approvedBy', 'Approver', ['Accounts head', 'Principal', 'Registrar']), c.status('status', 'Status', ['Approved', 'Pending', 'Rejected'], [6, 3, 1]),
        ],
        segments: { key: 'status', values: ['Pending', 'Approved', 'Rejected'] },
        kpis: [k.count('Concessions'), k.sumMoney('Value requested', 'amount'), k.countWhere('Awaiting approval', 'status', 'Pending')],
        rowActions: [{ label: 'Approve', icon: 'Check', message: 'Concession approved (sample)' }, { label: 'Reject', icon: 'X', destructive: true, message: 'Concession rejected (sample)' }, { label: 'View details' }],
        bulkActions: [{ label: 'Approve selected', message: 'Concessions approved' }], exportName: 'concessions',
      }) },
      { id: 'grant', label: 'Request concession', screen: form({
        sections: [
          { title: 'Student', columns: 2, fields: [f.text('enrollment', 'Enrolment number', { required: true, placeholder: 'EIT261234' }), f.select('type', 'Concession type', CONCESSION_TYPES, { required: true })] },
          { title: 'Concession', columns: 2, fields: [
            f.select('head', 'Fee head', ['Tuition fee', 'Development fee', 'Examination fee', 'All heads'], { required: true }), f.radio('basis', 'Basis', ['Fixed amount', 'Percentage'], { default: 'Fixed amount', required: true }),
            f.number('value', 'Value', { required: true, min: 1, helper: 'Rupees, or percent of the fee head.' }), f.select('validity', 'Valid for', ['Term 1', 'Term 2', 'Full year'], { required: true }),
            f.textarea('reason', 'Reason', { required: true, placeholder: 'Add the circumstance and the policy reference.' }), f.file('proof', 'Supporting document', { accept: '.pdf,.jpg,.png', maxSizeMB: 5, helper: 'Income certificate, sibling ID card or sanction letter.' }),
          ] },
        ],
        submitLabel: 'Submit for approval', successMessage: 'Concession request submitted for approval',
      }) },
    ],
  }),

  'finance.fees.cancellations': tabs({
    title: 'Receipt cancellations', description: 'A cancelled receipt stays in the register with its reason and the user who cancelled it. Numbers are never reused.',
    tabs: [
      { id: 'cancelled', label: 'Cancelled receipts', screen: list({
        cols: [
          c.id('no', 'Receipt no', '', rcp(790)), c.person('student', 'Student'), c.money('amount', 'Amount', [4500, 90000]), c.date('receiptDate', 'Receipt date', ['2026-06-15', '2026-08-05']),
          c.pick('mode', 'Payment mode', MODES), c.pick('type', 'Cancel type', CANCEL_TYPES), c.text('remarks', 'Remarks', ['Entered against the wrong enrolment number', 'Cheque returned by the bank', 'Amount keyed in twice', 'Mode changed from cash to UPI', 'Parent requested correction']),
          c.date('cancelledOn', 'Cancelled on', ['2026-08-01', '2026-08-12']), c.text('cancelledBy', 'Cancelled by', CASHIER_LIST), c.status('status', 'Status', ['Cancelled', 'Pending'], [8, 2]),
        ],
        count: 24, kpis: [k.count('Cancelled receipts'), k.sumMoney('Value cancelled', 'amount'), k.countWhere('Awaiting approval', 'status', 'Pending')],
        chart: { kind: 'donut', title: 'Reasons for cancellation', groupBy: 'type' }, exportName: 'cancelled-receipts',
        rowActions: [{ label: 'View receipt' }, { label: 'Approve cancellation', icon: 'Check', message: 'Cancellation approved (sample)' }],
      }) },
      { id: 'cancel', label: 'Cancel a receipt', screen: form({
        sections: [{ title: 'Receipt', description: 'The server confirms the receipt exists, is valid and has not already been cancelled or reconciled.', columns: 2, fields: [
          f.text('receiptNo', 'Receipt number', { required: true, placeholder: 'RCP/26-27/00842' }), f.select('type', 'Cancel type', CANCEL_TYPES, { required: true }),
          f.textarea('remarks', 'Reason for cancellation', { required: true, helper: 'Printed on the cancelled receipt copy.' }),
          f.checkbox('confirm', 'I confirm the amount has not been banked, or a refund entry will follow', { required: true, span: 'full' }),
        ] }],
        submitLabel: 'Cancel receipt', successMessage: 'Cancellation recorded and sent to the accounts head',
      }) },
    ],
  }),

  'finance.fees.refunds': tabs({
    title: 'Refunds', description: 'Refund requests move from the principal to the accounts head and then to the payment queue. Payouts go to the bank account verified at admission.',
    tabs: [
      { id: 'requests', label: 'Refund requests', screen: list({
        cols: [
          c.id('reqNo', 'Request no', 'RFD-'), c.person('student', 'Student'), c.pick('type', 'Refund type', ['Caution deposit', 'Excess fee', 'Withdrawal refund', 'Cancelled admission']),
          c.money('balance', 'Deposit or fee balance', [5000, 80000]), c.money('deduction', 'Deductions', [0, 8000]),
          c.money('final', 'Refund amount', [0, 80000], { gen: (_r, _i, row) => Math.max(0, Number(row.balance) - Number(row.deduction)) }),
          c.pick('stage', 'Current stage', ['Principal approval', 'Accounts head approval', 'Payment queue', 'Paid out']),
          c.date('requestedOn', 'Requested on', ['2026-06-10', '2026-08-12']), c.status('status', 'Status', ['Pending', 'Approved', 'Rejected', 'Paid'], [4, 3, 1, 3]),
        ],
        segments: { key: 'status', values: ['Pending', 'Approved', 'Rejected', 'Paid'] },
        kpis: [k.count('Refund requests'), k.sumMoney('Refund value', 'final'), k.countWhere('Awaiting approval', 'status', 'Pending')],
        rowActions: [{ label: 'Approve', icon: 'Check', message: 'Moved to the next approval stage (sample)' }, { label: 'Reject', icon: 'X', destructive: true, message: 'Refund rejected (sample)' }, { label: 'View voucher' }],
        exportName: 'refund-requests',
      }) },
      { id: 'new', label: 'New refund request', screen: form({
        sections: [
          { title: 'Request', columns: 2, fields: [
            f.text('enrollment', 'Enrolment number', { required: true }), f.select('type', 'Refund type', ['Caution deposit', 'Excess fee', 'Withdrawal refund', 'Cancelled admission'], { required: true }),
            f.text('receiptNo', 'Original receipt number', { required: true }), f.money('amount', 'Refund amount', { required: true, min: 1 }), f.money('deduction', 'Deductions', { min: 0, helper: 'Library dues, breakages or processing charges.' }),
            f.select('payout', 'Payout method', ['Bank transfer to verified account', 'Account payee cheque'], { required: true, default: 'Bank transfer to verified account' }),
          ] },
          { title: 'Justification', columns: 1, fields: [f.textarea('reason', 'Reason', { required: true }), f.file('docs', 'Supporting documents', { accept: '.pdf,.jpg,.png', maxSizeMB: 5 })] },
        ],
        submitLabel: 'Send for approval', successMessage: 'Refund request created',
      }) },
    ],
  }),

  'finance.fees.online': list({
    title: 'Online payments', description: 'Payments made through the payment gateway. A payment counts only after the gateway callback is verified by the server.',
    cols: [
      c.id('txn', 'Transaction ID', 'TXN'), c.person('student', 'Student'), c.money('amount', 'Amount', [5000, 120000]), c.pick('gateway', 'Gateway', ['Razorpay', 'PayU', 'BillDesk']),
      c.pick('method', 'Method', ['UPI', 'Net banking', 'Card', 'Wallet']), c.date('initiated', 'Initiated on', ['2026-07-15', '2026-08-12']),
      c.status('status', 'Status', ['Success', 'Failed', 'Pending', 'Processing'], [12, 2, 2, 1]), c.bool('verified', 'Verified by server'), c.text('receipt', 'Receipt', ['RCP/26-27/00811', 'RCP/26-27/00826', 'RCP/26-27/00834', 'Not issued']),
    ],
    segments: { key: 'status', values: ['Success', 'Pending', 'Failed', 'Processing'] },
    kpis: [k.count('Online payments'), k.sumMoney('Value', 'amount'), k.share('Success rate', 'status', 'Success'), k.countWhere('Need follow-up', 'status', ['Pending', 'Processing'])],
    actions: [{ label: 'Reconcile with gateway', icon: 'RefreshCw', message: 'Reconciliation started (sample)' }],
    rowActions: [{ label: 'Re-verify with gateway', icon: 'RefreshCw', message: 'Status re-checked with the gateway (sample)' }, { label: 'View receipt' }],
    exportName: 'online-payments',
  }),

  'finance.fees.nach': tabs({
    title: 'NACH mandates', description: 'Standing debit mandates for instalments. Bank details are held by the bank and sponsor; this screen shows masked references only.',
    tabs: [
      { id: 'mandates', label: 'Mandates', screen: list({
        cols: [
          c.person('student', 'Student'), c.id('umrn', 'UMRN', 'UMRN'), c.pick('bank', 'Bank', BANK_LIST), c.text('account', 'Account', ['XXXX 4821', 'XXXX 9033', 'XXXX 1175', 'XXXX 7640', 'XXXX 2958']),
          c.pick('type', 'Account type', ['Savings', 'Current']), c.money('maxAmount', 'Maximum debit', [20000, 100000]), c.pick('frequency', 'Frequency', ['Term', 'Monthly', 'Quarterly']),
          c.date('start', 'Start date', ['2026-07-01', '2026-09-30']), c.status('status', 'Status', ['Active', 'Pending', 'Rejected', 'Expired'], [8, 3, 1, 1]),
        ],
        segments: { key: 'status', values: ['Active', 'Pending', 'Rejected', 'Expired'] },
        kpis: [k.count('Mandates'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Awaiting bank', 'status', 'Pending'), k.countWhere('Rejected', 'status', 'Rejected', 'Collect a fresh mandate form')],
        actions: [{ label: 'Export registration file', icon: 'Download', message: 'Registration file prepared (sample)' }], exportName: 'nach-mandates',
      }) },
      { id: 'cycle', label: 'Debit cycle', screen: cards({
        columns: 2, description: 'August 2026 presentation cycle',
        kpis: [k.text('Mandates to present', '186'), k.text('Presented value', '₹52.4 L'), k.text('Debited', '161'), k.text('Returned', '9', 'Insufficient funds or closed account')],
        items: [
          { title: '1. Export mandate registration file', subtitle: 'Mandates collected this month', status: 'Completed', progress: 100, meta: [['Records', '24'], ['Generated', '03 Aug 2026']], actionLabel: 'Download file', message: 'Registration file downloaded (sample)' },
          { title: '2. Import bank response', subtitle: 'Accepted and rejected mandates', status: 'Completed', progress: 100, meta: [['Accepted', '21'], ['Rejected', '3']], actionLabel: 'Upload response', message: 'Choose the bank response file (sample)' },
          { title: '3. Export debit presentation file', subtitle: 'Instalments due on 10 Aug 2026', status: 'In progress', progress: 60, meta: [['Records', '186'], ['Settlement date', '10 Aug 2026']], actionLabel: 'Generate file', message: 'Debit file queued (sample)' },
          { title: '4. Import debit response', subtitle: 'Receipts are created for debited rows only', status: 'Not started', progress: 0, meta: [['Expected', '186'], ['Receipts', 'After import']], actionLabel: 'Upload response', message: 'Choose the debit response file (sample)' },
        ],
      }) },
    ],
  }),

  'finance.fees.cheques': list({
    title: 'Cheque reconciliation', description: 'Track every cheque and DD from receipt to realisation. A bounced cheque reopens the fee and can add a bank penalty.',
    cols: [
      c.id('no', 'Receipt no', '', rcp(780)), c.person('student', 'Student'), c.pick('bank', 'Bank', BANK_LIST), c.text('branch', 'Branch', ['Navrangpura', 'Satellite', 'Vastrapur', 'Maninagar', 'Bopal']),
      c.text('chequeNo', 'Cheque no', undefined, { gen: (r) => String(r.int(100000, 999999)) }), c.date('chequeDate', 'Cheque date', ['2026-07-20', '2026-08-12']), c.money('amount', 'Amount', [10000, 120000]), c.pick('type', 'Instrument', ['Cheque', 'DD']),
      c.date('depositedOn', 'Deposited on', ['2026-07-25', '2026-08-12']), c.status('status', 'Status', ['Pending', 'Deposited', 'Cleared', 'Bounced'], [3, 3, 8, 1]),
      c.text('remarks', 'Remarks', ['Awaiting deposit', 'Funds insufficient', 'Signature mismatch', 'Stale cheque', 'Realised in 2 days']),
    ],
    segments: { key: 'status', values: ['Pending', 'Deposited', 'Cleared', 'Bounced'] },
    kpis: [k.count('Instruments'), k.sumMoney('Value', 'amount'), k.countWhere('Cleared', 'status', 'Cleared'), k.countWhere('Bounced', 'status', 'Bounced')],
    actions: [{ label: 'Create deposit slip', icon: 'FileText', message: 'Deposit slip prepared (sample)' }],
    rowActions: [{ label: 'Mark deposited', icon: 'Landmark', message: 'Marked as deposited (sample)' }, { label: 'Mark cleared', icon: 'Check', message: 'Marked as cleared (sample)' }, { label: 'Mark bounced', icon: 'X', destructive: true, message: 'Marked as bounced and fee reopened (sample)' }],
    bulkActions: [{ label: 'Mark cleared', message: 'Marked as cleared' }, { label: 'Mark deposited', message: 'Marked as deposited' }], exportName: 'cheque-reconciliation',
  }),

  'finance.fees.other': tabs({
    title: 'Other fees', description: 'Fees outside the annual structure, such as certificates, re-exam fees and fines.',
    tabs: [
      { id: 'collections', label: 'Collections', screen: list({
        cols: [
          c.id('no', 'Receipt no', '', otherRcp), c.date('date', 'Date', ['2026-07-01', '2026-08-12']), c.person('student', 'Student'),
          c.pick('type', 'Fee type', ['Bonafide certificate', 'Duplicate ID card', 'Re-examination fee', 'Transcript fee', 'Late registration fine', 'Convocation fee', 'Library fine']),
          c.money('amount', 'Amount', [100, 5000]), c.pick('mode', 'Mode', ['Cash', 'UPI', 'Cheque', 'POS']), c.text('collectedBy', 'Collected by', CASHIER_LIST), c.status('status', 'Status', ['Paid', 'Cancelled'], [9, 1]),
        ],
        kpis: [k.count('Receipts'), k.sumMoney('Collected', 'amount'), k.countWhere('Cancelled', 'status', 'Cancelled')],
        chart: { kind: 'donut', title: 'Collection by fee type', groupBy: 'type', value: { agg: 'sum', key: 'amount' } },
        actions: [{ label: 'Collect other fee', icon: 'Plus', variant: 'primary', message: 'Choose a student and fee type (sample)' }], exportName: 'other-fee-receipts',
      }) },
      { id: 'types', label: 'Fee types', screen: list({
        cols: [
          c.text('title', 'Fee type', ['Bonafide certificate', 'Duplicate ID card', 'Re-examination fee', 'Transcript fee', 'Late registration fine', 'Convocation fee', 'Library fine', 'Provisional certificate', 'Migration certificate', 'Photocopy of answer sheet']),
          c.money('amount', 'Default amount', [100, 3000]), c.bool('editable', 'Amount editable'), c.pick('gst', 'GST', ['Exempt', '18%']), c.pick('mapped', 'Mapped to', ['Examination', 'Administration', 'Library', 'Student affairs']), c.status('status', 'Status', ['Active', 'Inactive'], [9, 1]),
        ],
        count: 10, actions: [{ label: 'Add fee type', icon: 'Plus', message: 'Fee type form (sample)' }], exportName: 'other-fee-types',
      }) },
    ],
  }),

  'finance.fees.reports': tabs({
    title: 'Fee reports',
    tabs: [
      { id: 'daybook', label: 'Day book', screen: report({
        filters: [f.daterange('period', 'Period'), f.select('collectedBy', 'Collected by', CASHIER_LIST)],
        cols: [
          c.date('date', 'Date', ['2026-08-01', '2026-08-12']), c.num('receipts', 'Receipts', [8, 64]), c.money('cash', 'Cash', [20000, 380000]), c.money('chequeDd', 'Cheque and DD', [0, 600000]), c.money('upi', 'UPI and POS', [30000, 450000]),
          c.money('online', 'Online', [0, 700000]), c.money('total', 'Total collection', [0, 0], { gen: (_r, _i, row) => Number(row.cash) + Number(row.chequeDd) + Number(row.upi) + Number(row.online) }),
          c.money('refunds', 'Refunds', [0, 40000]), c.text('collectedBy', 'Collected by', CASHIER_LIST),
        ],
        count: 12, kpis: [k.sumMoney('Total collection', 'total'), k.sumMoney('Cash', 'cash'), k.sumMoney('Refunds', 'refunds'), k.sum('Receipts', 'receipts')],
        chart: { kind: 'area', title: 'Daily collection', groupBy: 'date', value: { agg: 'sum', key: 'total' }, label: 'Collection' }, exportName: 'fee-day-book', selectable: false,
      }) },
      { id: 'heads', label: 'Head-wise collection', screen: report({
        filters: [f.select('program', 'Programme', PROGS), f.select('head', 'Fee head', HEADS)],
        cols: [
          c.pick('head', 'Fee head', HEADS), c.pick('program', 'Programme', PROGS), c.money('demand', 'Demand', [800000, 9000000]),
          c.money('collected', 'Collected', [0, 0], { gen: (r, _i, row) => Math.round((Number(row.demand) * r.int(45, 96)) / 100 / 1000) * 1000 }),
          c.money('concession', 'Concession', [20000, 600000]), c.money('outstanding', 'Outstanding', [0, 0], { gen: (_r, _i, row) => Math.max(0, Number(row.demand) - Number(row.collected) - Number(row.concession)) }),
          c.pct('efficiency', 'Collection efficiency', [45, 98], 70),
        ],
        count: 18, kpis: [k.sumMoney('Demand', 'demand'), k.sumMoney('Collected', 'collected'), k.sumMoney('Concessions', 'concession'), k.avg('Average efficiency', 'efficiency', '%')],
        chart: { kind: 'hbar', title: 'Collected by fee head', groupBy: 'head', value: { agg: 'sum', key: 'collected' }, label: 'Collected' }, exportName: 'headwise-collection', selectable: false,
      }) },
      { id: 'modes', label: 'Mode-wise summary', screen: report({
        filters: [f.daterange('period', 'Period'), f.select('mode', 'Payment mode', MODES)],
        cols: [
          c.pick('mode', 'Payment mode', MODES), c.pick('month', 'Month', ['Jun 2026', 'Jul 2026', 'Aug 2026']), c.num('receipts', 'Receipts', [12, 420]), c.money('amount', 'Amount', [90000, 4800000]),
          c.num('cancelled', 'Cancelled', [0, 9]), c.pct('share', 'Share of month', [3, 45]),
        ],
        count: 21, kpis: [k.sumMoney('Total', 'amount'), k.sum('Receipts', 'receipts'), k.sum('Cancelled', 'cancelled')],
        chart: { kind: 'stacked', title: 'Collection by mode and month', groupBy: 'month', splitBy: 'mode', value: { agg: 'sum', key: 'amount' } }, exportName: 'modewise-collection', selectable: false,
      }) },
    ],
  }),

  // ───────────────────────────── Fee setup ─────────────────────────────
  'finance.setup.structure': list({
    title: 'Fee structure', description: 'Yearly fee plan per programme, admission year and category.',
    cols: [
      c.id('code', 'Code', 'FS-'), c.pick('program', 'Programme', PROGS), c.pick('admissionYear', 'Admission year', ADM_YEARS), c.pick('category', 'Category', ['General', 'Management quota', 'Government quota', 'NRI']),
      c.money('tuition', 'Tuition per year', [90000, 240000]), c.money('other', 'Other heads per year', [20000, 60000]), c.money('total', 'Total per year', [0, 0], { gen: (_r, _i, row) => Number(row.tuition) + Number(row.other) }),
      c.num('instalments', 'Instalments', [1, 4]), c.status('status', 'Status', ['Active', 'Draft', 'Archived'], [7, 2, 2]),
    ],
    count: 24, segments: { key: 'status', values: ['Active', 'Draft', 'Archived'] },
    kpis: [k.count('Structures'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Drafts', 'status', 'Draft'), k.avg('Average instalments', 'instalments')],
    actions: [{ label: 'Copy to next year', icon: 'Copy', message: 'Structures copied as drafts for 2027-28 (sample)' }, { label: 'Add structure', icon: 'Plus', variant: 'primary', message: 'Structure editor (sample)' }],
    rowActions: [{ label: 'Edit structure', icon: 'Pencil' }, { label: 'Duplicate', icon: 'Copy', message: 'Structure duplicated (sample)' }, { label: 'Archive', destructive: true, message: 'Structure archived (sample)' }], exportName: 'fee-structure',
  }),

  'finance.setup.heads': list({
    title: 'Fee heads', description: 'Heads that appear on fee structures and receipts.',
    cols: [
      c.text('name', 'Fee head', HEADS), c.id('code', 'Code', 'FH-'), c.pick('type', 'Type', ['Recurring', 'One-time', 'Refundable deposit']), c.bool('refundable', 'Refundable'), c.pick('gst', 'GST', ['Exempt', '18%']),
      c.pick('ledger', 'Ledger group', ['Tuition income', 'Other income', 'Deposits', 'Hostel income', 'Transport income']), c.num('order', 'Receipt order', [1, 12]), c.status('status', 'Status', ['Active', 'Inactive'], [9, 1]),
    ],
    count: 14, kpis: [k.count('Fee heads'), k.countWhere('Refundable', 'refundable', 'true'), k.countWhere('Inactive', 'status', 'Inactive')],
    actions: [{ label: 'Add fee head', icon: 'Plus', variant: 'primary', message: 'Fee head form (sample)' }],
    rowActions: [{ label: 'Edit', icon: 'Pencil' }, { label: 'Deactivate', destructive: true, message: 'Fee head deactivated (sample)' }], exportName: 'fee-heads',
  }),

  'finance.setup.breakoff': report({
    title: 'Instalments (break-off)', description: 'Split each fee head into instalments with due dates and late-fine rules.',
    filters: [f.select('program', 'Programme', PROGS), f.select('admissionYear', 'Admission year', ADM_YEARS), f.select('head', 'Fee head', HEADS.slice(0, 6))],
    cols: [
      c.pick('program', 'Programme', PROGS), c.pick('admissionYear', 'Admission year', ADM_YEARS), c.pick('head', 'Fee head', HEADS.slice(0, 6)), c.pick('instalment', 'Instalment', ['Term 1', 'Term 2', 'Annual']),
      c.date('dueDate', 'Due date', ['2026-07-15', '2027-01-15']), c.money('amount', 'Amount', [2500, 125000]), c.bool('fine', 'Late fine applies'), c.status('status', 'Status', ['Active', 'Draft'], [8, 1]),
    ],
    count: 40, kpis: [k.count('Instalment rows'), k.sumMoney('Scheduled value', 'amount'), k.countWhere('Drafts', 'status', 'Draft')],
    actions: [{ label: 'Bulk update due dates', icon: 'CalendarClock', message: 'Choose a date to shift (sample)' }], exportName: 'fee-instalments',
  }),

  'finance.setup.banks': tabs({
    title: 'Bank master', description: 'Banks available for cheque and DD entries on the counter.',
    tabs: [
      { id: 'banks', label: 'Banks', screen: list({
        cols: [c.text('name', 'Bank name', BANK_LIST), c.id('code', 'Short code', 'BNK'), c.text('ifsc', 'IFSC prefix', ['SBIN', 'HDFC', 'ICIC', 'BARB', 'UTIB', 'PUNB', 'CNRB', 'KKBK', 'UBIN', 'BKID']), c.num('cheques', 'Cheques this year', [0, 260]), c.status('status', 'Status', ['Active', 'Inactive'], [9, 1])],
        count: 10, exportName: 'bank-master', rowActions: [{ label: 'Edit', icon: 'Pencil' }, { label: 'Deactivate', destructive: true, message: 'Bank deactivated (sample)' }],
      }) },
      { id: 'add', label: 'Add bank', screen: form({
        sections: [{ title: 'Bank', columns: 2, fields: [f.text('name', 'Bank name', { required: true }), f.text('ifsc', 'IFSC prefix', { required: true, placeholder: 'HDFC', pattern: { re: '^[A-Za-z]{4}$', message: 'Enter the 4-letter bank code' } }), f.switch('active', 'Active', { default: true })] }],
        submitLabel: 'Add bank', successMessage: 'Bank added to the master',
      }) },
    ],
  }),

  'finance.setup.imprest': list({
    title: 'Imprest accounts', description: 'Petty cash floats issued to departments. Expenses are booked against the float and replenished on submission.',
    cols: [
      c.id('code', 'Account', 'IMP-'), c.faculty('holder', 'Custodian'), c.pick('department', 'Department', ['Computer Science', 'Mechanical', 'Examination cell', 'Library', 'Hostel', 'Administration']),
      c.money('limit', 'Sanctioned float', [10000, 50000]), c.money('spent', 'Spent', [1000, 40000]), c.money('balance', 'Cash in hand', [0, 0], { gen: (_r, _i, row) => Math.max(0, Number(row.limit) - Number(row.spent)) }),
      c.date('lastReplenished', 'Last replenished', ['2026-05-01', '2026-08-10']), c.status('status', 'Status', ['Active', 'Pending', 'Closed'], [8, 2, 1]),
    ],
    count: 14, kpis: [k.count('Accounts'), k.sumMoney('Sanctioned', 'limit'), k.sumMoney('Spent', 'spent'), k.sumMoney('Cash in hand', 'balance')],
    actions: [{ label: 'Open account', icon: 'Plus', variant: 'primary', message: 'Imprest account form (sample)' }],
    rowActions: [{ label: 'View vouchers' }, { label: 'Replenish', icon: 'Wallet', message: 'Replenishment request raised (sample)' }, { label: 'Close account', destructive: true, message: 'Account closed (sample)' }], exportName: 'imprest-accounts',
  }),

  'finance.setup.config': tabs({
    title: 'Fee configuration',
    tabs: [
      { id: 'general', label: 'General', screen: form({
        width: 'wide',
        sections: [
          { title: 'Receipts', columns: 2, fields: [
            f.text('prefix', 'Receipt prefix', { default: 'RCP/26-27/', required: true }), f.select('numbering', 'Numbering', ['Continuous across counters', 'Separate series per counter'], { default: 'Continuous across counters', required: true }),
            f.switch('cancelledKeep', 'Keep cancelled receipt numbers in the register', { default: true }), f.switch('rounding', 'Round amounts to the nearest rupee', { default: true }),
          ] },
          { title: 'Collection rules', columns: 2, fields: [
            f.checks('modes', 'Payment modes at the counter', ['Cash', 'Cheque', 'DD', 'UPI', 'POS', 'NACH'], { default: ['Cash', 'Cheque', 'DD', 'UPI', 'POS', 'NACH'] }),
            f.switch('partial', 'Allow part payment of an instalment', { default: true }), f.switch('advance', 'Allow advance payment of future instalments', { default: false }),
            f.money('cashLimit', 'Cash limit per receipt', { default: '199999', helper: 'Cash receipts of ₹2,00,000 or more are not accepted.' }), f.money('concessionLimit', 'Counter concession limit', { default: '5000', helper: 'Above this, a request needs approval.' }),
            f.money('bounceCharge', 'Cheque bounce charge', { default: '500' }), f.select('reminder', 'Dues reminder', ['7 days before due date', '3 days before due date', 'On due date', 'Off'], { default: '7 days before due date' }),
          ] },
        ],
        submitLabel: 'Save configuration', successMessage: 'Fee configuration saved',
      }) },
      { id: 'books', label: 'Receipt books', screen: list({
        cols: [
          c.text('name', 'Receipt book', ['Fees counter 1', 'Fees counter 2', 'Hostel office', 'Examination cell', 'Library fines']), c.text('prefix', 'Prefix', ['RCP/26-27/', 'RCP/26-27/', 'HST/26-27/', 'EXM/26-27/', 'LIB/26-27/']), c.num('from', 'From', [1, 1]), c.num('to', 'To', [9999, 9999]),
          c.num('current', 'Next number', [100, 900]), c.pick('type', 'Used for', ['Annual fees', 'Other fees', 'Hostel fees']), c.status('status', 'Status', ['Active', 'Closed'], [3, 1]),
        ],
        count: 5, actions: [{ label: 'Add receipt book', icon: 'Plus', message: 'Receipt book form (sample)' }], exportName: 'receipt-books', selectable: false,
      }) },
      { id: 'late', label: 'Late fine rules', screen: list({
        cols: [
          c.pick('program', 'Programme', PROGS), c.pick('applies', 'Applies on', ['Tuition fee', 'All heads']), c.num('grace', 'Grace days', [0, 7]), c.money('perDay', 'Fine per day', [25, 100]), c.money('cap', 'Maximum fine', [1000, 5000]), c.status('status', 'Status', ['Active', 'Inactive'], [5, 1]),
        ],
        count: 6, actions: [{ label: 'Add rule', icon: 'Plus', message: 'Late fine rule form (sample)' }], exportName: 'late-fine-rules', selectable: false,
      }) },
    ],
  }),

  // ───────────────────────────── Accounts (proposed design) ─────────────────────────────
  'finance.accounts.ledger': report({
    title: 'General ledger', description: 'Ledger entries by account group for the selected period.',
    filters: [f.select('group', 'Account group', ['Fee income', 'Salaries', 'Utilities', 'Maintenance', 'Cash and bank', 'Deposits']), f.daterange('period', 'Period'), f.text('voucher', 'Voucher number')],
    cols: [
      c.date('date', 'Date', ['2026-07-01', '2026-08-12']), c.id('voucher', 'Voucher', 'VCH-'), c.pick('type', 'Type', ['Receipt', 'Payment', 'Journal', 'Contra']), c.pick('group', 'Account group', ['Fee income', 'Salaries', 'Utilities', 'Maintenance', 'Cash and bank', 'Deposits']),
      c.text('particulars', 'Particulars', ['Term 1 tuition fee collection', 'July salary disbursement', 'Electricity bill for July', 'Lab equipment repair', 'Cheque deposited to bank', 'Caution deposit refund']),
      c.money('debit', 'Debit', [0, 600000]), c.money('credit', 'Credit', [0, 600000]),
    ],
    count: 40, kpis: [k.sumExact('Total debit', 'debit'), k.sumExact('Total credit', 'credit'), k.count('Entries')], exportName: 'general-ledger', selectable: false,
  }),

  'finance.accounts.vouchers': tabs({
    title: 'Vouchers',
    tabs: [
      { id: 'register', label: 'Voucher register', screen: list({
        cols: [
          c.id('no', 'Voucher no', 'VCH-'), c.date('date', 'Date', ['2026-07-01', '2026-08-12']), c.pick('type', 'Type', ['Payment', 'Receipt', 'Journal', 'Contra']), c.text('narration', 'Narration', ['Lab consumables purchase', 'Guest lecture honorarium', 'Cash deposited to bank', 'Telephone and internet', 'Vendor advance adjustment']),
          c.money('amount', 'Amount', [1500, 350000]), c.text('createdBy', 'Prepared by', CASHIER_LIST), c.status('status', 'Status', ['Approved', 'Pending', 'Draft', 'Rejected'], [6, 3, 1, 1]),
        ],
        segments: { key: 'status', values: ['Draft', 'Pending', 'Approved', 'Rejected'] }, kpis: [k.count('Vouchers'), k.sumMoney('Value', 'amount'), k.countWhere('Awaiting approval', 'status', 'Pending')],
        rowActions: [{ label: 'Approve', icon: 'Check', message: 'Voucher approved (sample)' }, { label: 'Print voucher', icon: 'Printer', message: 'Print view opened (sample)' }], exportName: 'vouchers',
      }) },
      { id: 'new', label: 'New voucher', screen: form({
        sections: [
          { title: 'Voucher', columns: 2, fields: [f.select('type', 'Voucher type', ['Payment', 'Receipt', 'Journal', 'Contra'], { required: true }), f.date('date', 'Date', { required: true }), f.select('ledger', 'Ledger account', ['Lab consumables', 'Honorarium', 'Telephone and internet', 'Cash in hand', 'Bank account'], { required: true }), f.money('amount', 'Amount', { required: true, min: 1 })] },
          { title: 'Details', columns: 1, fields: [f.textarea('narration', 'Narration', { required: true }), f.file('attachment', 'Bill or supporting document', { accept: '.pdf,.jpg,.png', maxSizeMB: 5 })] },
        ],
        submitLabel: 'Save voucher', successMessage: 'Voucher saved as draft',
      }) },
    ],
  }),

  'finance.accounts.expenses': list({
    title: 'Expenses', description: 'Expense claims and vendor bills awaiting approval and payment.',
    cols: [
      c.id('no', 'Claim no', 'EXP-'), c.date('date', 'Date', ['2026-07-01', '2026-08-12']), c.faculty('raisedBy', 'Raised by'), c.pick('category', 'Category', ['Lab consumables', 'Travel', 'Printing and stationery', 'Repairs', 'Events', 'Utilities']),
      c.text('vendor', 'Vendor', ['Shree Traders', 'Om Enterprises', 'Metro Print Hub', 'Bright Electricals', 'Campus Caterers']), c.money('amount', 'Amount', [800, 150000]), c.status('status', 'Status', ['Pending', 'Approved', 'Paid', 'Rejected'], [4, 3, 4, 1]),
    ],
    segments: { key: 'status', values: ['Pending', 'Approved', 'Paid', 'Rejected'] }, kpis: [k.count('Claims'), k.sumMoney('Total value', 'amount'), k.countWhere('Awaiting approval', 'status', 'Pending')],
    chart: { kind: 'donut', title: 'Expense by category', groupBy: 'category', value: { agg: 'sum', key: 'amount' } },
    actions: [{ label: 'New expense claim', icon: 'Plus', variant: 'primary', message: 'Expense claim form (sample)' }],
    rowActions: [{ label: 'Approve', icon: 'Check', message: 'Claim approved (sample)' }, { label: 'Reject', icon: 'X', destructive: true, message: 'Claim rejected (sample)' }], exportName: 'expenses',
  }),

  'finance.accounts.budget': list({
    title: 'Budget', description: 'Allocation against spend for financial year 2026-27.',
    cols: [
      c.pick('department', 'Department', DEPTS), c.pick('category', 'Category', ['Equipment', 'Consumables', 'Events', 'Maintenance', 'Staff development']),
      c.money('allocated', 'Allocated', [200000, 2500000]), c.money('spent', 'Spent', [0, 0], { gen: (r, _i, row) => Math.round((Number(row.allocated) * r.int(20, 105)) / 100 / 1000) * 1000 }),
      c.money('committed', 'Committed orders', [0, 300000]), c.pct('used', 'Utilisation', [0, 100], undefined, { gen: (_r, _i, row) => Math.min(100, Math.round(((Number(row.spent) + Number(row.committed)) / Number(row.allocated)) * 100)) }),
      c.status('status', 'Status', ['Active', 'Needs attention'], [4, 1]),
    ],
    count: 20, kpis: [k.sumMoney('Allocated', 'allocated'), k.sumMoney('Spent', 'spent'), k.sumMoney('Committed', 'committed'), k.avg('Average utilisation', 'used', '%')],
    chart: { kind: 'hbar', title: 'Spend by department', groupBy: 'department', value: { agg: 'sum', key: 'spent' }, label: 'Spent' }, exportName: 'budget',
  }),
};
