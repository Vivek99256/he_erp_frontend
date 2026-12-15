import { z } from 'zod';

export const studentSchema = z.object({
  firstName: z.string().min(2, 'Enter at least 2 characters'),
  lastName: z.string().min(1, 'Last name is required'),
  dob: z.string().min(1, 'Date of birth is required'),
  gender: z.string().min(1, 'Select a gender'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
  department: z.string().min(1, 'Select a department'),
  program: z.string().min(1, 'Select a program'),
  semester: z.number({ error: 'Enter a semester' }).min(1, 'Minimum 1').max(8, 'Maximum 8'),
  admissionDate: z.string().min(1, 'Admission date is required'),
  subjects: z.array(z.string()).min(1, 'Choose at least one elective'),
  address: z.string().optional(),
  hostel: z.boolean(),
  documents: z.array(z.custom<File>()).min(1, 'Upload at least one document'),
  consent: z.literal(true, { error: 'Consent is required' }),
});
export type StudentForm = z.infer<typeof studentSchema>;

export const departmentOptions = ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Sciences'].map((d) => ({ value: d, label: d }));
export const programOptions = ['B.Tech', 'M.Tech', 'MBA', 'B.Sc', 'M.Sc'].map((d) => ({ value: d, label: d }));
export const genderOptions = ['Female', 'Male', 'Other'].map((d) => ({ value: d, label: d }));
export const electiveOptions = ['Machine Learning', 'Cloud Computing', 'Robotics', 'Data Analytics', 'Cyber Security', 'Entrepreneurship'].map((d) => ({ value: d, label: d }));
