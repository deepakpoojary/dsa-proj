'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import SiteNav from '@/components/SiteNav';
import { useDocs, DOC_STATUS_LABEL } from '@/lib/use-docs';
import { dayKey, newId, parseDayKey } from '@/lib/journal';
import {
  APPLICATION_STAGE_COLORS,
  APPLICATION_STAGES,
  type ApplicationStage,
  type JobApplication,
  type JobApplicationFields,
} from '@/lib/applications';
import { importApplications } from '@/lib/application-import';

const cardStyle: React.CSSProperties = {
  background: '#161b22',
  border: '1px solid #30363d',
  borderRadius: '12px',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.58rem 0.7rem',
  borderRadius: '8px',
  border: '1px solid #30363d',
  background: '#0d1117',
  color: '#e6edf3',
  fontSize: '0.85rem',
  fontFamily: 'inherit',
  outline: 'none',
  colorScheme: 'dark',
};

function formatDate(value: string) {
  return parseDayKey(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function ApplicationForm({
  initial,
  today,
  onSave,
  onCancel,
  saveSuccess,
}: {
  initial?: JobApplication;
  today: string;
  onSave: (fields: JobApplicationFields) => void;
  onCancel: () => void;
  saveSuccess: boolean;
}) {
  const [company, setCompany] = useState(initial?.company ?? '');
  const [role, setRole] = useState(initial?.role ?? '');
  const [appliedOn, setAppliedOn] = useState(initial?.appliedOn ?? today);
  const [stage, setStage] = useState<ApplicationStage>(initial?.stage ?? 'Applied');
  const [link, setLink] = useState(initial?.link ?? '');
  const [followUp, setFollowUp] = useState(initial?.followUp ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!company.trim() || !role.trim()) return;
    onSave({
      company: company.trim(),
      role: role.trim(),
      appliedOn,
      stage,
      link: link.trim() || undefined,
      followUp: followUp || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <form className="ja-form" onSubmit={submit}>
      <div className="ja-form-heading">
        <div>
          <div className="ja-eyebrow">{initial ? 'Update your tracker' : 'New opportunity'}</div>
          <h2>{initial ? 'Edit application' : 'Add an application'}</h2>
        </div>
        <button type="button" className="ja-icon-button" onClick={onCancel} aria-label="Close form">×</button>
      </div>
      <div className="ja-form-grid">
        <label>
          <span>Company <b>*</b></span>
          <input required autoFocus value={company} onChange={(event) => setCompany(event.target.value)} placeholder="e.g. Acme" maxLength={100} style={inputStyle} />
        </label>
        <label>
          <span>Role <b>*</b></span>
          <input required value={role} onChange={(event) => setRole(event.target.value)} placeholder="e.g. Frontend Engineer" maxLength={120} style={inputStyle} />
        </label>
        <label>
          <span>Date applied</span>
          <input required type="date" max={today} value={appliedOn} onChange={(event) => setAppliedOn(event.target.value)} style={inputStyle} />
        </label>
        <label>
          <span>Current stage</span>
          <select value={stage} onChange={(event) => setStage(event.target.value as ApplicationStage)} style={inputStyle}>
            {APPLICATION_STAGES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>
          <span>Job link <small>Optional</small></span>
          <input type="url" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://…" maxLength={500} style={inputStyle} />
        </label>
        <label>
          <span>Follow up <small>Optional</small></span>
          <input type="date" value={followUp} onChange={(event) => setFollowUp(event.target.value)} style={inputStyle} />
        </label>
        <label className="ja-notes-field">
          <span>Notes <small>Optional</small></span>
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Contact, salary range, or anything to remember…" rows={3} maxLength={2000} style={{ ...inputStyle, resize: 'vertical' }} />
        </label>
      </div>
      <div className="ja-form-actions">
        <button type="button" className="ja-button" onClick={onCancel}>Cancel</button>
        <button type="submit" className={`ja-button ja-primary${saveSuccess ? ' ja-save-success' : ''}`} disabled={saveSuccess}>
          {saveSuccess ? '✓ Saved' : initial ? 'Save changes' : 'Save application'}
        </button>
      </div>
    </form>
  );
}

function ApplicationCard({
  id,
  application,
  today,
  onChange,
  onDelete,
  onEdit,
}: {
  id: string;
  application: JobApplication;
  today: string;
  onChange: (application: JobApplication) => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const followUpDue = application.followUp && application.followUp <= today && !['Offer', 'Rejected', 'Withdrawn'].includes(application.stage);

  return (
    <article className="ja-application">
      <div className="ja-company-mark" aria-hidden>{application.company.trim().charAt(0).toUpperCase()}</div>
      <div className="ja-application-main">
        <div className="ja-company-line">
          <div className="ja-company-title">
            <h3>{application.company}</h3>
            <span className="ja-role">{application.role}</span>
          </div>
          <select
            aria-label={`Stage for ${application.company}`}
            className="ja-stage-select"
            style={{ color: APPLICATION_STAGE_COLORS[application.stage], borderColor: `${APPLICATION_STAGE_COLORS[application.stage]}66` }}
            value={application.stage}
            onChange={(event) => onChange({ ...application, stage: event.target.value as ApplicationStage })}
          >
            {APPLICATION_STAGES.map((stage) => <option key={stage}>{stage}</option>)}
          </select>
        </div>
        <div className="ja-application-meta">
          <span>Applied {formatDate(application.appliedOn)}</span>
          {application.followUp && (
            <span className={followUpDue ? 'ja-follow-up due' : 'ja-follow-up'}>
              {followUpDue ? 'Follow up · ' : 'Follow up '}
              {formatDate(application.followUp)}
            </span>
          )}
          {application.link && <a href={application.link} target="_blank" rel="noreferrer">Job posting ↗</a>}
        </div>
        {application.notes && <p className="ja-notes">{application.notes}</p>}
      </div>
      <div className="ja-card-actions">
        <button type="button" className="ja-icon-button" onClick={onEdit} aria-label={`Edit ${application.company}`} title="Edit">✎</button>
        <button type="button" className="ja-icon-button delete" onClick={onDelete} aria-label={`Delete ${application.company}`} title="Delete">×</button>
      </div>
      <span className="ja-id" aria-hidden>{id}</span>
    </article>
  );
}

export default function ApplicationsView({ signedIn }: { signedIn: boolean }) {
  const { docs, setDoc, status } = useDocs<JobApplication>('application', signedIn);
  const today = dayKey();
  const [showForm, setShowForm] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [filter, setFilter] = useState<ApplicationStage | 'All'>('All');
  const [query, setQuery] = useState('');
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const applications = useMemo(
    () => Object.entries(docs).sort(([, a], [, b]) => b.appliedOn.localeCompare(a.appliedOn) || b.createdAt - a.createdAt),
    [docs]
  );
  const todayCount = applications.filter(([, item]) => item.appliedOn === today).length;
  const weekStart = parseDayKey(today);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekStartKey = dayKey(weekStart);
  const thisWeekCount = applications.filter(([, item]) => item.appliedOn >= weekStartKey && item.appliedOn <= today).length;
  const monthStartKey = `${today.slice(0, 7)}-01`;
  const thisMonthCount = applications.filter(([, item]) => item.appliedOn >= monthStartKey && item.appliedOn <= today).length;
  const activeCount = applications.filter(([, item]) => !['Offer', 'Rejected', 'Withdrawn'].includes(item.stage)).length;
  const interviewCount = applications.filter(([, item]) => item.stage === 'Interview').length;
  const offerCount = applications.filter(([, item]) => item.stage === 'Offer').length;
  const calendarMonth = parseDayKey(today);
  calendarMonth.setDate(1);
  calendarMonth.setMonth(calendarMonth.getMonth() + monthOffset);
  const calendarYear = calendarMonth.getFullYear();
  const calendarMonthIndex = calendarMonth.getMonth();
  const calendarDays = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
  const calendarStartOffset = (new Date(calendarYear, calendarMonthIndex, 1).getDay() + 6) % 7;
  const monthApplications = applications.filter(([, item]) => {
    const date = parseDayKey(item.appliedOn);
    return date.getFullYear() === calendarYear && date.getMonth() === calendarMonthIndex;
  }).length;
  const visibleApplications = applications.filter(([, item]) => {
    const matchesStage = filter === 'All' || item.stage === filter;
    const matchesQuery = `${item.company} ${item.role}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesStage && matchesQuery && (!selectedDate || item.appliedOn === selectedDate);
  });
  const editing = editingId && editingId !== 'new' ? docs[editingId] : undefined;

  useEffect(() => {
    if (!saveSuccess) return;
    const timeout = window.setTimeout(() => setSaveSuccess(false), 1600);
    return () => window.clearTimeout(timeout);
  }, [saveSuccess]);

  const importFile = async (file: File) => {
    if (/\.xlsx?$/i.test(file.name)) {
      setImportMessage({ text: 'Excel workbooks aren’t supported yet. In Excel use File → Save As → CSV, then import that.', error: true });
      return;
    }
    try {
      const result = importApplications(await file.text(), Object.values(docs), today);
      result.applications.forEach((fields, i) => setDoc(newId(), { ...fields, createdAt: Date.now() + i }));
      const extras = [
        result.duplicates && `${result.duplicates} already tracked`,
        result.skippedStatus && `${result.skippedStatus} not applied (skipped/closed/pending)`,
        result.invalid && `${result.invalid} missing company or role`,
      ].filter(Boolean);
      setImportMessage({
        text: `Imported ${result.applications.length} application${result.applications.length === 1 ? '' : 's'}${extras.length ? ` · ignored ${extras.join(', ')}` : ''}.`,
      });
    } catch (error) {
      setImportMessage({ text: error instanceof Error ? error.message : 'Could not read that file.', error: true });
    }
  };

  const save = (fields: JobApplicationFields) => {
    const isEditing = editingId !== null && editingId !== 'new' && !!editing;
    if (isEditing && editingId && editing) {
      setDoc(editingId, { ...editing, ...fields });
    } else {
      setDoc(newId(), { ...fields, createdAt: Date.now() });
    }
    setSaveSuccess(true);
    if (!isEditing) {
      setEditingId(null);
      setShowForm(true);
    }
  };

  return (
    <main className="ja-page">
      <style>{CSS}</style>
      <div className="ja-shell">
        <SiteNav />
        <header className="ja-header">
          <div>
            <div className="ja-eyebrow">Career workspace</div>
            <h1>Job applications</h1>
            <p>Keep every opportunity, follow-up, and next step in one place.</p>
          </div>
          <div className="ja-header-actions">
            <span className="ja-save-status">{status ? DOC_STATUS_LABEL[status] : signedIn ? 'Saves automatically' : 'Saved on this device · log in to sync'}</span>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void importFile(file);
              }}
            />
            <button type="button" className="ja-button" onClick={() => fileInput.current?.click()} title="Columns: company, role, status, applied_on, link, notes…">⇪ Import CSV</button>
            <button type="button" className="ja-button ja-primary" onClick={() => { setEditingId('new'); setShowForm(true); }}>＋ Add application</button>
          </div>
        </header>

        {importMessage && (
          <div className={`ja-import-message${importMessage.error ? ' error' : ''}`} role="status">
            <span>{importMessage.text}</span>
            <button type="button" className="ja-icon-button" onClick={() => setImportMessage(null)} aria-label="Dismiss">×</button>
          </div>
        )}

        <section className="ja-stats" aria-label="Application summary">
          <Stat label="Applied today" value={todayCount} accent="#58a6ff" />
          <Stat label="Applied this week" value={thisWeekCount} accent="#39c5cf" />
          <Stat label="Applied this month" value={thisMonthCount} accent="#a371f7" />
          <Stat label="In progress" value={activeCount} accent="#d29922" />
          <Stat label="Interviews" value={interviewCount} accent="#a371f7" />
          <Stat label="Offers" value={offerCount} accent="#3fb950" />
        </section>

        {showForm && (
          <ApplicationForm
            key={editingId}
            initial={editing}
            today={today}
            onSave={save}
            onCancel={() => { setShowForm(false); setEditingId(null); }}
            saveSuccess={saveSuccess}
          />
        )}

        <section className="ja-calendar" aria-label="Applications by date">
          <div className="ja-calendar-heading">
            <div>
              <div className="ja-eyebrow">Application activity</div>
              <h2>{calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h2>
            </div>
            <div className="ja-calendar-controls">
              <strong>{monthApplications} applied</strong>
              <button type="button" className="ja-icon-button" onClick={() => setMonthOffset((offset) => offset - 1)} aria-label="Previous month">‹</button>
              <button type="button" className="ja-icon-button" onClick={() => setMonthOffset((offset) => Math.min(0, offset + 1))} disabled={monthOffset === 0} aria-label="Next month">›</button>
            </div>
          </div>
          <div className="ja-calendar-grid" role="grid" aria-label="Application count calendar">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((weekday) => (
              <div key={weekday} className="ja-calendar-weekday" role="columnheader">{weekday}</div>
            ))}
            {Array.from({ length: calendarStartOffset }, (_, index) => (
              <div key={`blank-${index}`} className="ja-calendar-blank" aria-hidden />
            ))}
            {Array.from({ length: calendarDays }, (_, index) => {
              const date = dayKey(new Date(calendarYear, calendarMonthIndex, index + 1));
              const count = applications.filter(([, item]) => item.appliedOn === date).length;
              const future = date > today;
              return (
                <button
                  key={date}
                  type="button"
                  className={`ja-calendar-day${date === today ? ' today' : ''}${selectedDate === date ? ' selected' : ''}${count ? ' has-applications' : ''}`}
                  disabled={future}
                  onClick={() => setSelectedDate((current) => current === date ? null : date)}
                  aria-label={`${formatDate(date)}: ${count} application${count === 1 ? '' : 's'}${selectedDate === date ? ', selected' : ''}`}
                  aria-pressed={selectedDate === date}
                  title={count ? `${count} application${count === 1 ? '' : 's'}` : undefined}
                >
                  <span>{index + 1}</span>
                  {count > 0 && <span className="ja-calendar-count">{count}</span>}
                </button>
              );
            })}
          </div>
          <div className="ja-calendar-footer">
            <span><i /> Days with applications</span>
            {selectedDate && (
              <button type="button" className="ja-clear-date" onClick={() => setSelectedDate(null)}>
                Showing {formatDate(selectedDate)} · Clear
              </button>
            )}
          </div>
        </section>

        <section className="ja-list-section">
          <div className="ja-list-heading">
            <div>
              <h2>Your pipeline</h2>
              <span>{selectedDate ? `${visibleApplications.length} on ${formatDate(selectedDate)}` : `${applications.length} application${applications.length === 1 ? '' : 's'}`}</span>
            </div>
            <div className="ja-filters">
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search company or role" aria-label="Search applications" />
              <select value={filter} onChange={(event) => setFilter(event.target.value as ApplicationStage | 'All')} aria-label="Filter by stage">
                <option>All</option>
                {APPLICATION_STAGES.map((stage) => <option key={stage}>{stage}</option>)}
              </select>
            </div>
          </div>

          {visibleApplications.length > 0 ? (
            <div className="ja-list">
              {visibleApplications.map(([id, application]) => (
                <ApplicationCard
                  key={id}
                  id={id}
                  application={application}
                  today={today}
                  onChange={(updated) => setDoc(id, updated)}
                  onDelete={() => {
                    if (window.confirm(`Delete the ${application.role} application at ${application.company}?`)) setDoc(id, null);
                  }}
                  onEdit={() => { setEditingId(id); setShowForm(true); }}
                />
              ))}
            </div>
          ) : applications.length === 0 ? (
            <div className="ja-empty">
              <span aria-hidden>📋</span>
              <h3>Your job search, organized.</h3>
              <p>Add your first application to start tracking dates, stages, and follow-ups.</p>
              <button type="button" className="ja-button ja-primary" onClick={() => { setEditingId('new'); setShowForm(true); }}>＋ Add your first application</button>
            </div>
          ) : (
            <div className="ja-empty ja-empty-small">
              <h3>No matching applications</h3>
              <p>Try a different search or stage filter.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className="ja-stat">
      <span>{label}</span>
      <strong style={{ color: accent }}>{value}</strong>
    </div>
  );
}

const CSS = `
.ja-page { min-height: 100vh; padding: 2rem 1rem 4rem; background: #0d1117; color: #e6edf3; }
.ja-shell { max-width: 1000px; margin: 0 auto; display: flex; flex-direction: column; gap: 1.4rem; }
.ja-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; }
.ja-eyebrow { color: #8b949e; font-size: .68rem; letter-spacing: .1em; text-transform: uppercase; font-weight: 650; }
.ja-header h1 { margin: .28rem 0 .35rem; font-size: clamp(1.7rem, 4vw, 2.2rem); letter-spacing: -.04em; }
.ja-header p { color: #8b949e; font-size: .88rem; margin: 0; }
.ja-header-actions { display: flex; gap: .8rem; align-items: center; flex-wrap: wrap; }
.ja-save-status { color: #8b949e; font-size: .72rem; }
.ja-button { display: inline-flex; align-items: center; justify-content: center; gap: .35rem; border: 1px solid #30363d; border-radius: 8px; background: #0d1117; color: #c9d1d9; padding: .55rem .85rem; font: inherit; font-size: .8rem; cursor: pointer; }
.ja-button:hover { border-color: #6e7681; }
.ja-primary { border-color: #238636; background: #238636; color: white; font-weight: 650; }
.ja-primary:hover { border-color: #2ea043; background: #2ea043; }
.ja-save-success, .ja-save-success:hover { border-color: #3fb950; background: #238636; color: #fff; animation: ja-save-pop .28s ease-out; }
@keyframes ja-save-pop { 50% { transform: scale(1.05); box-shadow: 0 0 0 4px rgba(63,185,80,.18); } }
@media (prefers-reduced-motion: reduce) { .ja-save-success { animation: none; } }
.ja-import-message { display: flex; justify-content: space-between; align-items: center; gap: .75rem; padding: .6rem .6rem .6rem .9rem; border: 1px solid rgba(63,185,80,.4); border-radius: 10px; background: rgba(63,185,80,.08); color: #c9d1d9; font-size: .8rem; }
.ja-import-message.error { border-color: rgba(248,81,73,.45); background: rgba(248,81,73,.08); }
.ja-stats { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: .75rem; }
.ja-stat { ${Object.entries(cardStyle).map(([key, value]) => `${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`).join(';')}; padding: .9rem 1rem; display: flex; flex-direction: column; gap: .45rem; }
.ja-stat span { font-size: .72rem; color: #8b949e; }
.ja-stat strong { font-size: 1.65rem; line-height: 1; font-variant-numeric: tabular-nums; }
.ja-calendar { ${Object.entries(cardStyle).map(([key, value]) => `${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`).join(';')}; padding: 1rem; }
.ja-calendar-heading { display: flex; justify-content: space-between; align-items: center; gap: .75rem; margin-bottom: .8rem; }
.ja-calendar-heading h2 { margin: .25rem 0 0; font-size: .95rem; }
.ja-calendar-controls { display: flex; align-items: center; gap: .35rem; }
.ja-calendar-controls strong { color: #8b949e; font-size: .74rem; margin-right: .4rem; }
.ja-calendar-controls .ja-icon-button { font-size: 1.15rem; width: 30px; height: 30px; padding: 0; }
.ja-calendar-controls .ja-icon-button:disabled { opacity: .35; cursor: default; }
.ja-calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: .35rem; }
.ja-calendar-weekday { padding: .25rem 0; text-align: center; color: #6e7681; font-size: .67rem; }
.ja-calendar-blank { min-height: 48px; }
.ja-calendar-day { min-height: 48px; display: flex; justify-content: space-between; align-items: flex-start; padding: .42rem; border: 1px solid transparent; border-radius: 8px; background: #0d1117; color: #c9d1d9; font: inherit; font-size: .75rem; text-align: left; }
.ja-calendar-day:not(:disabled) { cursor: pointer; }
.ja-calendar-day:not(:disabled):hover { border-color: #484f58; }
.ja-calendar-day.today { border-color: #58a6ff; }
.ja-calendar-day.selected { background: rgba(88,166,255,.15); border-color: #58a6ff; }
.ja-calendar-day:disabled { opacity: .35; }
.ja-calendar-day.has-applications { background: rgba(63,185,80,.11); color: #e6edf3; }
.ja-calendar-day.has-applications.selected { background: rgba(88,166,255,.15); }
.ja-calendar-count { min-width: 20px; height: 20px; display: grid; place-items: center; border-radius: 999px; background: #238636; color: #fff; font-size: .66rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.ja-calendar-footer { display: flex; justify-content: space-between; align-items: center; gap: .5rem; flex-wrap: wrap; margin-top: .75rem; color: #6e7681; font-size: .68rem; }
.ja-calendar-footer > span { display: flex; align-items: center; gap: .4rem; }
.ja-calendar-footer i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; background: rgba(63,185,80,.65); }
.ja-clear-date { border: 0; padding: 0; background: transparent; color: #58a6ff; font: inherit; cursor: pointer; }
.ja-list-section { display: flex; flex-direction: column; gap: .8rem; }
.ja-list-heading { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
.ja-list-heading h2 { display: inline; margin: 0 .55rem 0 0; font-size: 1rem; }
.ja-list-heading > div:first-child > span { color: #6e7681; font-size: .75rem; }
.ja-filters { display: flex; gap: .5rem; }
.ja-filters input, .ja-filters select { border: 1px solid #30363d; border-radius: 8px; background: #0d1117; color: #c9d1d9; padding: .48rem .65rem; font: inherit; font-size: .77rem; outline: none; color-scheme: dark; }
.ja-filters input:focus, .ja-filters select:focus, .ja-form input:focus, .ja-form select:focus, .ja-form textarea:focus { border-color: #58a6ff !important; }
.ja-filters input { width: min(230px, 42vw); }
.ja-list { display: flex; flex-direction: column; gap: .55rem; }
.ja-application { ${Object.entries(cardStyle).map(([key, value]) => `${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`).join(';')}; padding: .9rem 1rem; display: flex; align-items: flex-start; gap: .85rem; }
.ja-company-mark { width: 38px; height: 38px; flex: 0 0 38px; display: grid; place-items: center; border-radius: 10px; background: #21262d; color: #c9d1d9; font-size: .95rem; font-weight: 700; }
.ja-application-main { flex: 1; min-width: 0; }
.ja-company-line { display: flex; justify-content: space-between; align-items: flex-start; gap: .8rem; }
.ja-company-title { min-width: 0; }
.ja-company-title h3 { margin: 0; font-size: .92rem; font-weight: 650; }
.ja-role { display: block; margin-top: .18rem; color: #8b949e; font-size: .8rem; }
.ja-stage-select { appearance: none; flex: 0 0 auto; border: 1px solid; border-radius: 999px; background: #0d1117; padding: .28rem .65rem; font: inherit; font-size: .7rem; font-weight: 600; cursor: pointer; color-scheme: dark; }
.ja-application-meta { display: flex; align-items: center; gap: .8rem; flex-wrap: wrap; margin-top: .6rem; color: #6e7681; font-size: .72rem; }
.ja-application-meta a { color: #58a6ff; text-decoration: none; }
.ja-application-meta a:hover { text-decoration: underline; }
.ja-follow-up { color: #8b949e; }
.ja-follow-up.due { color: #d29922; }
.ja-notes { margin: .6rem 0 0; color: #8b949e; font-size: .78rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.ja-card-actions { display: flex; gap: .1rem; }
.ja-icon-button { border: 0; background: transparent; color: #8b949e; border-radius: 6px; padding: .25rem .4rem; font: inherit; font-size: .9rem; cursor: pointer; }
.ja-icon-button:hover { background: #21262d; color: #e6edf3; }
.ja-icon-button.delete:hover { color: #f85149; }
.ja-id { display: none; }
.ja-empty { ${Object.entries(cardStyle).map(([key, value]) => `${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`).join(';')}; padding: 3rem 1rem; text-align: center; }
.ja-empty > span { font-size: 1.8rem; }
.ja-empty h3 { margin: .6rem 0 .35rem; font-size: .95rem; }
.ja-empty p { margin: 0 auto 1rem; color: #8b949e; font-size: .8rem; }
.ja-empty-small { padding: 2rem 1rem; }
.ja-empty-small h3 { margin-top: 0; }
.ja-empty-small p { margin-bottom: 0; }
.ja-form { ${Object.entries(cardStyle).map(([key, value]) => `${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`).join(';')}; padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.ja-form-heading { display: flex; justify-content: space-between; align-items: flex-start; }
.ja-form-heading h2 { margin: .25rem 0 0; font-size: 1rem; }
.ja-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .8rem; }
.ja-form-grid label { display: flex; flex-direction: column; gap: .35rem; min-width: 0; }
.ja-form-grid label > span { color: #c9d1d9; font-size: .76rem; }
.ja-form-grid label b { color: #f85149; }
.ja-form-grid label small { color: #6e7681; font-size: .68rem; }
.ja-notes-field { grid-column: 1 / -1; }
.ja-form-actions { display: flex; justify-content: flex-end; gap: .5rem; }
@media (max-width: 640px) {
  .ja-page { padding: 1rem .55rem 3rem; }
  .ja-shell { gap: 1rem; }
  .ja-header { align-items: flex-start; }
  .ja-header-actions { width: 100%; justify-content: space-between; }
  .ja-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
  .ja-stat { padding: .75rem; }
  .ja-stat strong { font-size: 1.4rem; }
  .ja-calendar { padding: .75rem; }
  .ja-calendar-grid { gap: .2rem; }
  .ja-calendar-day { min-height: 40px; padding: .28rem; font-size: .68rem; }
  .ja-calendar-count { min-width: 17px; height: 17px; font-size: .6rem; }
  .ja-calendar-blank { min-height: 40px; }
  .ja-list-heading { align-items: flex-start; }
  .ja-filters { width: 100%; }
  .ja-filters input { flex: 1; width: auto; min-width: 0; }
  .ja-filters select { max-width: 42%; }
  .ja-application { padding: .75rem; gap: .6rem; }
  .ja-company-mark { width: 32px; height: 32px; flex-basis: 32px; }
  .ja-company-line { flex-direction: column; gap: .5rem; }
  .ja-card-actions { gap: 0; }
  .ja-form-grid { grid-template-columns: 1fr; }
  .ja-notes-field { grid-column: auto; }
}
`;
