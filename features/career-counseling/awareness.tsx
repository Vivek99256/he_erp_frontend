'use client';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CertaintyCard, WithStudent } from './student';

/** Career Counseling > Career Awareness. The texts are the K12 ERP's own. */
const TEXT = {
  certainty: {
    description: 'Name and investigate an occupation you may want at age 30.',
    blocks: [
      ['Aim & objective', "We are developing career guidance, coaching, and counselling for K-12 students: from grade 8 onward, students build knowledge about their career. Careers play an important role in an individual's life; detailed knowledge helps them plan well in advance."],
      ['Why career certainty matters', 'Career certainty is the ability to name a job expected at age 30: articulating, as a teenager, an occupational ambition or career expectation for adult life. It does not require the expectation to be fixed, only that the student has a view on the type of job they envision in adulthood. Teenage career certainty is significantly associated with higher earnings than for those who were uncertain as teenagers.'],
    ],
  },
  ambition: {
    description: 'Connect your interests and strengths to a professional or managerial goal.',
    blocks: [
      ['Expecting professional or managerial employment by age 30', 'Career ambition, the expectation of working in a job classified as managerial or professional, is associated with higher earnings, reduced unemployment, and greater career satisfaction, even after controlling for background variables.'],
      ['Understand yourself', 'Reflect on your passions, strengths, and values. Identifying these helps guide you toward a career that keeps you motivated and fulfilled.'],
      ['Establish objectives', 'Define achievable, specific goals, such as earning a promotion or acquiring a new skill. Clear goals provide direction and keep you motivated toward your ambitions.'],
    ],
  },
  alignment: {
    description: 'Check that your educational plan matches your career goal.',
    blocks: [
      ['Plans matched to ambition', "Career alignment refers to young people having educational plans that match their occupational ambitions. Misalignment means a student's educational plan is not aligned with their occupational ambition, often confusion about the levels of education or qualifications typically required to reach the desired role."],
      ['Why it matters', 'Misalignment tends to focus on teenagers who underestimate the level of education required to secure their career expectation. Teenage career alignment is significantly associated with higher earnings and greater career satisfaction than for those who were misaligned as teenagers.'],
    ],
  },
  originality: {
    description: 'Challenge assumptions and explore pathways beyond the obvious choice.',
    blocks: [
      ['Thinking beyond the obvious choice', "Career originality refers to how original a student's career expectations are. Students with more original career aspirations are likely to have given greater thought to their plans for the future: career originality can be a sign of greater critical reflection and career maturity."],
      ['Exploring vocational pathways', 'Career originality is characterised by high levels of teenage participation in vocational education and training programmes, which may help explain a greater variety of career interests. Teenagers anticipating such programmes can be expected to have received support from their schools in exploring the labour market prior to key decision-making.'],
    ],
  },
} as const;

function Awareness({ label, section }: { label: string; section: keyof typeof TEXT }) {
  const { description, blocks } = TEXT[section];
  return (
    <div className="space-y-4">
      <PageHeader title={label} description={description} />
      {section === 'certainty' && <WithStudent>{(record) => <CertaintyCard record={record} />}</WithStudent>}
      <Card>
        <CardHeader><CardTitle>Why it matters</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {blocks.map(([title, text]) => (
            <div key={title}>
              <h4 className="text-sm font-semibold text-foreground">{title}</h4>
              <p className="mt-1 text-sm leading-6 text-text-secondary">{text}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export const CertaintyScreen = ({ label }: { label: string }) => <Awareness label={label} section="certainty" />;
export const AmbitionScreen = ({ label }: { label: string }) => <Awareness label={label} section="ambition" />;
export const AlignmentScreen = ({ label }: { label: string }) => <Awareness label={label} section="alignment" />;
export const OriginalityScreen = ({ label }: { label: string }) => <Awareness label={label} section="originality" />;
