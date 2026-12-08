import { ArrowDownLeftIcon, ArrowRightIcon, ArrowUpRightIcon, ArrowsLeftRightIcon, CheckCircleIcon, ClockIcon } from '@phosphor-icons/react';
import { ActivityState, TransactionTable } from './Transactions.jsx';
import { usd } from './transfers.js';

function Summary({ transfers }) {
  const pending = transfers?.filter(({ status }) => status === 'PENDING').length;
  const paidCents = transfers?.reduce((total, { status, amount }) =>
    status === 'PAID' ? total + Math.round(Number(amount) * 100) : total, 0);
  const stats = [
    { label: 'Total transfers', value: transfers?.length, Icon: ArrowsLeftRightIcon, className: 'summary-total' },
    { label: 'Pending transfers', value: pending, Icon: ClockIcon, className: 'summary-pending' },
    { label: 'Paid amount', value: paidCents === undefined ? undefined : usd.format(paidCents / 100),
      Icon: CheckCircleIcon, className: 'summary-paid' },
  ];

  return (
    <dl className="summary-grid" aria-label="Transfer summary">
      {stats.map(({ label, value, Icon, className }) => (
        <div className={'panel summary-card ' + className} key={label}>
          <span className="panel-icon"><Icon size={21} /></span>
          <dt>{label}</dt>
          <dd>{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Dashboard({ customer, transfers, error, retry, onSelect }) {
  return (
    <>
      <section className="hero" aria-labelledby="page-title">
        <div className="hero-copy">
          <h1 id="page-title">Transfer dashboard</h1>
          <p>Account overview for {customer.name}</p>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-outer" />
          <div className="orbit orbit-middle" />
          <div className="orbit orbit-inner" />
          <div className="art-glint" />
          <div className="art-tile art-tile-back"><ArrowDownLeftIcon size={32} /></div>
          <div className="art-tile art-tile-front"><ArrowUpRightIcon size={43} /></div>
        </div>
      </section>
      <Summary transfers={transfers} />
      <section className="panel activity-panel" aria-labelledby="recent-title">
        <div className="panel-heading activity-heading">
          <h2 id="recent-title">Recent transfers</h2>
          <a className="history-link" href="#transactions">View all transactions <ArrowRightIcon size={16} /></a>
        </div>
        {error || !transfers?.length ? (
          <ActivityState error={error} retry={retry} message={transfers ? 'No transfers yet' : 'Loading transfers…'} />
        ) : (
          <TransactionTable customer={customer} transfers={transfers.slice(0, 5)}
            label="Recent transfers" onSelect={onSelect} />
        )}
      </section>
    </>
  );
}
