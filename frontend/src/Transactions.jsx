import { useState } from 'react';
import { CaretRightIcon, MagnifyingGlassIcon, ReceiptIcon, WarningCircleIcon, XIcon } from '@phosphor-icons/react';
import { getRecipient, initials, statuses, transferDate, usd } from './transfers.js';

function StatusBadge({ status }) {
  return <span className={'status-badge status-' + status.toLowerCase()}>{statuses[status]}</span>;
}

function ActivityState({ error, message, retry }) {
  return (
    <div className="activity-state" role={error ? 'alert' : 'status'}>
      {error ? <WarningCircleIcon size={22} /> : <ReceiptIcon size={22} />}
      <p>{error || message}</p>
      {error && <button type="button" className="secondary-button" onClick={retry}>Try again</button>}
    </div>
  );
}

function TransactionTable({ customer, transfers, label, onSelect }) {
  return (
    <div className="table-wrap">
      <table aria-label={label}>
        <thead><tr><th scope="col">Recipient</th><th scope="col">Date</th>
          <th scope="col">Status</th><th scope="col">Amount</th></tr></thead>
        <tbody>
          {transfers.map((transfer) => {
            const name = getRecipient(customer, transfer.recipientId);
            const date = transferDate.format(new Date(transfer.createdAt));
            return (
              <tr key={transfer.id}>
                <td>
                  <button className="recipient-button" onClick={() => onSelect(transfer.id)}
                    aria-label={'View transfer #' + transfer.id + ' to ' + name}>
                    <span className={'avatar recipient-avatar tone-' + (transfer.recipientId % 3)}>{initials(name)}</span>
                    <span><strong>{name}</strong><small className="transfer-reference">Transfer #{transfer.id}</small>
                      <small className="mobile-date">{date}</small></span>
                    <CaretRightIcon className="recipient-chevron" size={14} />
                  </button>
                </td>
                <td>{date}</td>
                <td><StatusBadge status={transfer.status} /></td>
                <td><strong>{usd.format(transfer.amount)}</strong></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Transactions({ customer, transfers, error, retry, onSelect }) {
  const [filter, setFilter] = useState('');
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const filtered = transfers?.filter((transfer) => {
    const name = getRecipient(customer, transfer.recipientId).toLowerCase();
    const reference = 'transfer #' + transfer.id;
    return (!filter || transfer.status === filter) && (name.includes(search) || reference.includes(search));
  });

  return (
    <>
      <div className="page-heading">
        <h1>Transactions</h1>
        <p>Transfer history for {customer.name}</p>
      </div>
      <section className="panel activity-panel history-panel" aria-label="Transaction history">
        <div className="history-toolbar">
          <div className="filters" role="group" aria-label="Filter by status">
            <button type="button" aria-pressed={filter === ''} onClick={() => setFilter('')}>All</button>
            {Object.entries(statuses).map(([status, label]) => (
              <button key={status} type="button" aria-pressed={filter === status} onClick={() => setFilter(status)}>{label}</button>
            ))}
          </div>
          <div className="search-field" role="search">
            <MagnifyingGlassIcon size={19} />
            <input type="search" aria-label="Search transactions" placeholder="Search recipient or transfer ID"
              value={query} onChange={(event) => setQuery(event.target.value)} />
            {query && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
              <XIcon size={16} />
            </button>}
          </div>
        </div>
        {error ? <ActivityState error={error} retry={retry} /> : filtered === undefined ? (
          <ActivityState message="Loading transactions…" />
        ) : filtered.length === 0 ? (
          <ActivityState message={search || filter ? 'No transactions match your search and filters.' : 'No transactions yet.'} />
        ) : (
          <TransactionTable customer={customer} transfers={filtered} label="Transactions" onSelect={onSelect} />
        )}
        {filtered && !error && <div className="results-count" role="status">
          {filtered.length} {filtered.length === 1 ? 'transaction' : 'transactions'}
        </div>}
      </section>
    </>
  );
}

export { ActivityState, StatusBadge, Transactions, TransactionTable };
