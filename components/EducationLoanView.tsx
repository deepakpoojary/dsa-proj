'use client';

import { useEffect, useMemo, useState } from 'react';
import SiteNav from '@/components/SiteNav';

const card: React.CSSProperties = {
  background: '#161b22', border: '1px solid #30363d', borderRadius: '12px', padding: '1.25rem',
};
const label: React.CSSProperties = {
  display: 'block', fontSize: '0.72rem', color: '#8b949e', marginBottom: '6px',
};
const input: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', background: '#0d1117', border: '1px solid #30363d',
  borderRadius: '8px', padding: '0.55rem 0.7rem', color: '#e6edf3', fontSize: '0.9rem', outline: 'none',
};

const STORAGE_KEY = 'education-loan-planner-v1';

const inr = (n: number) => `₹${Math.round(Math.max(0, n)).toLocaleString('en-IN')}`;

interface LoanState {
  balance: number;
  rate: number;
  basePayment: number;
  extraPayment: number;
  monthlyPrincipalPayments: Record<number, number>;
  targetMonths: number;
  uncheckedMonths: number[];
}

interface MonthRow {
  month: number;
  date: string;
  payment: number;
  principal: number;
  interest: number;
  balance: number;
}

function requiredPayment(principal: number, annualRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRate / 100 / 12;
  if (r === 0) return principal / months;
  return principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
}

function payoff(principal: number, annualRate: number, payment: number, monthlyPrincipalPayments: Record<number, number> = {}): { months: number; totalInterest: number; schedule: MonthRow[] } {
  if (principal <= 0) return { months: 0, totalInterest: 0, schedule: [] };
  if (payment <= 0) return { months: -1, totalInterest: 0, schedule: [] };

  const r = annualRate / 100 / 12;
  let balance = principal;
  let totalInterest = 0;
  const schedule: MonthRow[] = [];

  const start = new Date();
  start.setDate(1);

  for (let month = 1; month <= 6000 && balance > 0.005; month++) {
    const monthPrincipal = Math.max(0, monthlyPrincipalPayments[month] ?? 10000);
    const monthlyPayment = payment + monthPrincipal;
    const interest = balance * r;
    if (interest >= monthlyPayment && r > 0) return { months: -1, totalInterest: 0, schedule: [] };
    const paid = Math.min(monthlyPayment, balance + interest);
    const principalPaid = Math.max(0, paid - interest);
    balance = Math.max(0, balance - principalPaid);
    totalInterest += interest;

    const date = new Date(start);
    date.setMonth(start.getMonth() + month - 1);
    schedule.push({
      month,
      date: date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }),
      payment: paid,
      principal: principalPaid,
      interest,
      balance,
    });
  }

  return { months: schedule.length, totalInterest, schedule };
}

export default function EducationLoanView() {
  const [loan, setLoan] = useState<LoanState>({
    balance: 500000,
    rate: 10.5,
    basePayment: 10000,
    extraPayment: 0,
    monthlyPrincipalPayments: {},
    targetMonths: 36,
    uncheckedMonths: [],
  });
  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) setLoan((current) => {
          const saved = JSON.parse(raw) as Partial<LoanState>;
          return {
            ...current,
            ...saved,
            monthlyPrincipalPayments: saved.monthlyPrincipalPayments && typeof saved.monthlyPrincipalPayments === 'object'
              ? saved.monthlyPrincipalPayments
              : {},
            uncheckedMonths: Array.isArray(saved.uncheckedMonths) ? saved.uncheckedMonths : [],
          };
        });
      } finally {
        setLoaded(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(loan)); } catch { /* ignore */ }
  }, [loan, loaded]);

  const patch = (key: keyof LoanState, value: number) => {
    setLoan((s) => ({ ...s, [key]: Number.isFinite(value) ? Math.max(0, value) : 0 }));
  };

  const totalPayment = loan.basePayment + loan.extraPayment;
  const result = useMemo(
    () => payoff(loan.balance, loan.rate, totalPayment, loan.monthlyPrincipalPayments),
    [loan.balance, loan.rate, totalPayment, loan.monthlyPrincipalPayments],
  );
  const targetRequired = useMemo(() => requiredPayment(loan.balance, loan.rate, loan.targetMonths), [loan.balance, loan.rate, loan.targetMonths]);
  const targetGap = Math.max(0, targetRequired - loan.basePayment);
  const targetExtraNeeded = Math.max(0, targetRequired - totalPayment);

  const finishDate = useMemo(() => {
    if (result.months <= 0) return null;
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + result.months);
    return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }, [result.months]);

  const yearlyInterest = loan.balance * loan.rate / 100;

  const patchMonthPrincipal = (month: number, value: number) => {
    setLoan((current) => ({
      ...current,
      monthlyPrincipalPayments: {
        ...current.monthlyPrincipalPayments,
        [month]: Number.isFinite(value) ? Math.max(0, value) : 0,
      },
    }));
  };

  const togglePaidMonth = (month: number) => {
    setLoan((current) => ({
      ...current,
      uncheckedMonths: current.uncheckedMonths.includes(month)
        ? current.uncheckedMonths.filter((uncheckedMonth) => uncheckedMonth !== month)
        : [...current.uncheckedMonths, month].sort((a, b) => a - b),
    }));
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0d1117', padding: '2rem 1.5rem 4rem' }}>
      <div style={{ maxWidth: '760px', margin: '0 auto' }}>
        <div style={{ marginBottom: '1.5rem' }}><SiteNav /></div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#e6edf3' }}>🎓 Education Loan Payoff</h1>
            <p style={{ margin: '4px 0 0', color: '#8b949e', fontSize: '0.82rem' }}>Plan the fastest affordable way to become debt-free.</p>
          </div>
          <button
            type="button"
            onClick={() => { setSaved(true); setTimeout(() => setSaved(false), 1500); }}
            style={{ background: '#21262d', border: '1px solid #30363d', borderRadius: '999px', color: '#8b949e', padding: '5px 10px', fontSize: '0.72rem' }}
          >{saved ? '✓ Saved' : 'Changes save automatically'}</button>
        </div>

        <div style={{ ...card, marginTop: '1.25rem', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
          <div><label style={label}>Outstanding loan balance</label><input type="number" min="0" value={loan.balance} onChange={(e) => patch('balance', Number(e.target.value))} style={input} /></div>
          <div><label style={label}>Annual interest rate (%)</label><input type="number" min="0" step="0.1" value={loan.rate} onChange={(e) => patch('rate', Number(e.target.value))} style={input} /></div>
          <div><label style={label}>Regular monthly payment</label><input type="number" min="0" value={loan.basePayment} onChange={(e) => patch('basePayment', Number(e.target.value))} style={input} /></div>
          <div><label style={label}>Extra payment each month</label><input type="number" min="0" value={loan.extraPayment} onChange={(e) => patch('extraPayment', Number(e.target.value))} style={input} /></div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginTop: '0.75rem' }}>
          {[
            { label: 'Payoff time', value: result.months < 0 ? 'Never' : `${result.months} months`, color: result.months < 0 ? '#f85149' : '#58a6ff' },
            { label: 'Finish date', value: finishDate ?? '—', color: '#3fb950' },
            { label: 'Total interest', value: inr(result.totalInterest), color: '#d29922' },
          ].map((x) => (
            <div key={x.label} style={{ ...card, textAlign: 'center', padding: '1rem 0.5rem' }}>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: x.color }}>{x.value}</div>
              <div style={{ fontSize: '0.68rem', color: '#8b949e', marginTop: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{x.label}</div>
            </div>
          ))}
        </div>

        {result.months < 0 && (
          <div style={{ ...card, marginTop: '0.75rem', borderColor: 'rgba(248,81,73,0.45)', color: '#f85149' }}>
            Your total monthly payment is too low to cover interest. Increase it above <strong>{inr(yearlyInterest / 12)}</strong> per month.
          </div>
        )}

        <div style={{ ...card, marginTop: '0.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'end' }}>
            <div>
              <div style={{ fontSize: '0.72rem', color: '#8b949e', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Choose a payoff target</div>
              <div style={{ color: '#e6edf3', fontWeight: 700, marginTop: '4px' }}>{loan.targetMonths} months ({Math.floor(loan.targetMonths / 12)}y {loan.targetMonths % 12}m)</div>
            </div>
            <div style={{ width: '220px' }}>
              <input type="range" min="1" max="120" value={Math.min(120, loan.targetMonths)} onChange={(e) => patch('targetMonths', Number(e.target.value))} style={{ width: '100%', accentColor: '#238636' }} />
            </div>
          </div>
          <div style={{ marginTop: '1rem', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
            <div><div style={{ color: '#8b949e', fontSize: '0.7rem' }}>Required / month</div><div style={{ color: '#58a6ff', fontSize: '1.1rem', fontWeight: 800, marginTop: '3px' }}>{inr(targetRequired)}</div></div>
            <div><div style={{ color: '#8b949e', fontSize: '0.7rem' }}>Base payment shortfall</div><div style={{ color: '#d29922', fontSize: '1.1rem', fontWeight: 800, marginTop: '3px' }}>{inr(targetGap)}</div></div>
            <div><div style={{ color: '#8b949e', fontSize: '0.7rem' }}>Extra needed today</div><div style={{ color: targetExtraNeeded === 0 ? '#3fb950' : '#f85149', fontSize: '1.1rem', fontWeight: 800, marginTop: '3px' }}>{inr(targetExtraNeeded)}</div></div>
          </div>
        </div>

        <div style={{ ...card, marginTop: '0.75rem' }}>
          <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: '0.86rem', marginBottom: '0.75rem' }}>Monthly plan</div>
          {result.schedule.length === 0 ? (
            <div style={{ color: '#8b949e', fontSize: '0.78rem' }}>Enter a monthly payment that covers at least the interest.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
                <thead><tr>{['Paid', 'No.', 'Month', 'Payment', 'Principal', 'Extra principal', 'Interest', 'Balance'].map((h) => <th key={h} style={{ textAlign: 'center', color: '#8b949e', padding: '7px', borderBottom: '1px solid #30363d' }}>{h}</th>)}</tr></thead>
                <tbody>
                  {result.schedule.map((row) => {
                    const paid = !loan.uncheckedMonths.includes(row.month);
                    return (
                      <tr key={row.month} style={{ opacity: paid ? 0.55 : 1 }}>
                        <td style={{ textAlign: 'center', padding: '7px', borderBottom: '1px solid #21262d' }}>
                          <input type="checkbox" checked={paid} onChange={() => togglePaidMonth(row.month)} aria-label={`Mark ${row.date} as paid`} style={{ width: '15px', height: '15px', accentColor: '#3fb950', cursor: 'pointer' }} />
                        </td>
                        <td style={{ textAlign: 'center', color: '#8b949e', padding: '7px', borderBottom: '1px solid #21262d' }}>{row.month}</td>
                        <td style={{ textAlign: 'right', color: paid ? '#3fb950' : '#8b949e', padding: '7px', borderBottom: '1px solid #21262d', textDecoration: paid ? 'line-through' : 'none', whiteSpace: 'nowrap' }}>{row.date}</td>
                        <td style={{ textAlign: 'right', color: '#e6edf3', padding: '7px', borderBottom: '1px solid #21262d' }}>{inr(row.payment)}</td>
                        <td style={{ textAlign: 'right', color: '#3fb950', padding: '7px', borderBottom: '1px solid #21262d' }}>{inr(row.principal)}</td>
                        <td style={{ textAlign: 'center', padding: '7px', borderBottom: '1px solid #21262d' }}>
                          <input
                            type="number"
                            min="0"
                            value={loan.monthlyPrincipalPayments[row.month] ?? 10000}
                            onChange={(e) => patchMonthPrincipal(row.month, Number(e.target.value))}
                            aria-label={`Extra principal payment for ${row.date}`}
                            style={{ width: '110px', background: '#0d1117', border: '1px solid #30363d', borderRadius: '6px', color: '#e6edf3', padding: '4px 6px', textAlign: 'right' }}
                          />
                        </td>
                        <td style={{ textAlign: 'right', color: '#d29922', padding: '7px', borderBottom: '1px solid #21262d' }}>{inr(row.interest)}</td>
                        <td style={{ textAlign: 'right', color: '#58a6ff', padding: '7px', borderBottom: '1px solid #21262d' }}>{inr(row.balance)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={{ marginTop: '0.75rem', color: '#6e7681', fontSize: '0.68rem', lineHeight: 1.5 }}>
          Estimate only. Lenders may use daily interest, processing charges, prepayment rules, or partial-month calculations.
        </div>
      </div>
    </div>
  );
}
