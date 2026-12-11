export const APPLICATION_STAGES = [
  'Applied',
  'Assessment',
  'Interview',
  'Offer',
  'Rejected',
  'Withdrawn',
] as const;

export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export interface JobApplication {
  company: string;
  role: string;
  appliedOn: string;
  stage: ApplicationStage;
  link?: string;
  followUp?: string;
  notes?: string;
  createdAt: number;
}

export type JobApplicationFields = Omit<JobApplication, 'createdAt'>;

export const APPLICATION_STAGE_COLORS: Record<ApplicationStage, string> = {
  Applied: '#58a6ff',
  Assessment: '#d29922',
  Interview: '#a371f7',
  Offer: '#3fb950',
  Rejected: '#f85149',
  Withdrawn: '#8b949e',
};
