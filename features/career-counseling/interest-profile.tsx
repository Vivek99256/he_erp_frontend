'use client';
import { PageHeader } from '@/components/layout/page-header';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { THEAD, th } from '@/features/hrms/shared';
import { fetchCounsellingCourses, type CounsellingCourse } from '@/services/career';
import { Loaded, SafeHtml, useCareer } from './shared';

/** Career Counseling > Career Counselling > Interest Profile: counselling short courses and the attempts on them. */
export function InterestProfileScreen({ label }: { label: string }) {
  const query = useCareer(['counselling-courses'], fetchCounsellingCourses);
  return (
    <div className="space-y-4">
      <PageHeader title={label} description="Today, the art of talking therapies such as counselling are used to help people come to terms with many problems they are facing, with an ultimate aim of overcoming them." />
      <h2 className="text-card-title text-navy">Suggested short courses in counselling</h2>
      <p className="text-support text-text-secondary">The tests themselves are taken in the K12 ERP; HE ERP has no test page for them yet.</p>
      <Loaded query={query}>{(courses) => (courses.length
        ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{courses.map((c) => <CourseCard key={c.id} course={c} />)}</div>
        : <Card><EmptyState title="No counselling courses" description="No counselling courses are available for this institute yet." /></Card>)}
      </Loaded>
    </div>
  );
}

function CourseCard({ course }: { course: CounsellingCourse }) {
  const mbti = course.title === 'MBTI';
  return (
    <Card className="p-5">
      <h3 className="text-card-title text-navy">{course.title}</h3>
      <SafeHtml html={course.description} className="mt-2 text-text-secondary" />
      {course.attempts.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded-control border border-border">
          <table className="w-full text-sm">
            <thead className={THEAD}>
              <tr>{['Name', 'Attempt date', ...(mbti ? ['Result'] : ['Marks', 'Right', 'Wrong'])].map((h) => <th key={h} className={`${th} text-left`}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {course.attempts.map((a) => (
                <tr key={a.id} className="border-t border-border">
                  <td className={th}>{a.person || '-'}</td>
                  <td className={th}>{a.exam_date}</td>
                  {mbti ? <td className={th}>{a.obtain_marks}</td> : (
                    <>
                      <td className={th}>{a.obtain_marks} / {course.total_points}</td>
                      <td className={th}>{a.total_right ?? 0} / {course.total_ques}</td>
                      <td className={th}>{a.total_wrong ?? 0} / {course.total_ques}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
