import { APPLICATION_STAGES, type ApplicationStage, type JobApplication, type JobApplicationFields } from '@/lib/applications';

// Minimal RFC 4180 CSV parser: quoted fields, escaped quotes, commas and
// newlines inside quotes, CRLF line endings and a leading BOM.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  // Excel saves "CSV" with semicolons in some locales and tabs for .txt/.tsv.
  const firstLine = src.slice(0, src.indexOf('\n') === -1 ? src.length : src.indexOf('\n'));
  const delimiter = [',', ';', '\t'].reduce((best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best), ',');

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim()));
}

const normalizeHeader = (header: string) => header.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

// Each field accepts several header spellings so both tracker.csv and the
// app's own column names work.
const COLUMN_ALIASES = {
  company: ['company', 'company_name', 'employer', 'organization'],
  role: ['role', 'title', 'job_title', 'position'],
  appliedOn: ['applied_on', 'date_applied', 'applied_date', 'applied', 'appliedon'],
  dateFound: ['date_found', 'date', 'found_on'],
  stage: ['stage', 'status'],
  link: ['link', 'url', 'job_link', 'job_url', 'posting'],
  followUp: ['follow_up', 'followup', 'follow_up_on'],
  notes: ['notes', 'note', 'comments'],
  source: ['source', 'platform'],
  location: ['location'],
  experience: ['exp_required', 'experience'],
  fit: ['fit', 'match'],
} as const;

type Column = keyof typeof COLUMN_ALIASES;

// tracker.csv statuses → app stages. Anything mapping to null (skipped,
// closed, needs-deepak, todo-…) never became an application, so it isn't imported.
function toStage(status: string): ApplicationStage | null {
  const s = status.trim().toLowerCase();
  if (!s) return 'Applied';
  const exact = APPLICATION_STAGES.find((stage) => stage.toLowerCase() === s);
  if (exact) return exact;
  if (/^(applied|already-applied|submitted)/.test(s)) return 'Applied';
  if (/assess|test|assignment/.test(s)) return 'Assessment';
  if (/interview|screen/.test(s)) return 'Interview';
  if (/offer/.test(s)) return 'Offer';
  if (/reject|declined/.test(s)) return 'Rejected';
  if (/withdr/.test(s)) return 'Withdrawn';
  return null;
}

// Accepts YYYY-MM-DD, and the day-first D/M/YYYY or D-M-YYYY that Excel
// writes for en-IN locales.
function toDayKey(value: string): string | undefined {
  const v = value.trim();
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return undefined;
}

export interface ImportResult {
  applications: JobApplicationFields[];
  skippedStatus: number;
  duplicates: number;
  invalid: number;
}

// Company + role + link: job boards like Instahyre/Cutshort give every row the
// same generic URL, so the link alone can't identify an application.
const dedupeKey = (a: Pick<JobApplication, 'company' | 'role' | 'link'>) =>
  `${a.company}|${a.role}|${(a.link ?? '').replace(/\/+$/, '')}`.toLowerCase().replace(/\s+/g, ' ');

export function importApplications(text: string, existing: JobApplication[], today: string): ImportResult {
  const [headerRow, ...rows] = parseCsv(text);
  if (!headerRow) throw new Error('The file is empty.');

  const headers = headerRow.map(normalizeHeader);
  const index = Object.fromEntries(
    (Object.keys(COLUMN_ALIASES) as Column[]).map((col) => [col, headers.findIndex((h) => (COLUMN_ALIASES[col] as readonly string[]).includes(h))])
  ) as Record<Column, number>;
  if (index.company === -1 || index.role === -1) throw new Error('The file needs "company" and "role" columns.');

  const seen = new Set(existing.map(dedupeKey));
  const result: ImportResult = { applications: [], skippedStatus: 0, duplicates: 0, invalid: 0 };

  for (const row of rows) {
    const get = (col: Column) => (index[col] === -1 ? '' : (row[index[col]] ?? '').trim());
    const stage = toStage(get('stage'));
    if (!stage) {
      result.skippedStatus++;
      continue;
    }
    const company = get('company').slice(0, 100);
    const role = get('role').slice(0, 120);
    if (!company || !role || role === '-') {
      result.invalid++;
      continue;
    }

    const rawLink = get('link');
    const link = /^https?:\/\/\S+$/i.test(rawLink) ? rawLink.slice(0, 500) : undefined;
    const value = (col: Column) => (get(col) === '-' ? '' : get(col));
    const details = [value('source'), value('location'), value('experience') && `Exp ${value('experience')}`, value('fit') && `Fit: ${value('fit')}`]
      .filter(Boolean)
      .join(' · ');
    const notes = [details, get('notes'), !link && rawLink && rawLink !== '-' ? `Ref: ${rawLink}` : '']
      .filter(Boolean)
      .join('\n')
      .slice(0, 2000);

    const application: JobApplicationFields = {
      company,
      role,
      appliedOn: toDayKey(get('appliedOn')) ?? toDayKey(get('dateFound')) ?? today,
      stage,
      link,
      followUp: toDayKey(get('followUp')),
      notes: notes || undefined,
    };

    const key = dedupeKey(application);
    if (seen.has(key)) {
      result.duplicates++;
      continue;
    }
    seen.add(key);
    result.applications.push(application);
  }
  return result;
}
