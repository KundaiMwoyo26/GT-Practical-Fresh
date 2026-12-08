import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, getRecipient, initials, quote, statuses, transferDate, usd } from './transfers.js';
import './styles.css';

const iconPaths = {
  arrows: 'M4 8h15m-5-5 5 5-5 5M20 16H5m5-5-5 5 5 5',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  upRight: 'M6 18 18 6M8 6h10v10',
  downLeft: 'M18 6 6 18m10 0H6V8',
  chevron: 'm6 9 6 6 6-6',
  close: 'm6 6 12 12M18 6 6 18',
  history: 'M3 12a9 9 0 1 1 2.8 6.5M3 12V6m0 6h6m3-5v5l3 2',
  info: 'M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
};

function Icon({ name, size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={iconPaths[name]} />
    </svg>
  );
}

function Header({ customer, customers, onCustomerChange }) {
  const [health, setHealth] = useState('Checking service');

  useEffect(() => {
    const controller = new AbortController();
    api('/health', { signal: controller.signal })
      .then(({ status }) => setHealth(status === 'ok' ? 'Service online' : 'Service unavailable'))
      .catch(() => {
        if (!controller.signal.aborted) setHealth('Service unavailable');
      });
    return () => controller.abort();
  }, []);

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <a className="wordmark" href="#overview" aria-label="Wiremit overview">
          <span className="brand-mark"><Icon name="arrows" size={22} /></span>
          <span>wiremit<span className="brand-stop">.</span></span>
        </a>
        <nav className="site-nav" aria-label="Transfers navigation">
          <a className="overview-link" href="#overview">Overview</a>
          <a className="activity-link" href="#activity">Activity</a>
        </nav>
        <div className="header-actions">
          <span className="service-health" role="status" data-state={health}>
            <span className="health-dot" />{health}
          </span>
          {customer && <label className="account-control">
            <span className="avatar account-avatar" aria-hidden="true">{initials(customer.name)}</span>
            <span className="account-name" aria-hidden="true">
              <strong>{customer.name}</strong>
              <small>Demo account</small>
            </span>
            <Icon name="chevron" size={15} />
            <select aria-label="Demo customer" value={customer.id} onChange={onCustomerChange}>
              {customers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>}
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" aria-labelledby="page-title">
      <div className="hero-copy">
        <h1 id="page-title">Money transfers</h1>
        <p>Send USD to your saved recipients and track each transfer.</p>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="orbit orbit-outer" />
        <div className="orbit orbit-middle" />
        <div className="orbit orbit-inner" />
        <div className="art-glint" />
        <div className="art-tile art-tile-back"><Icon name="downLeft" size={32} /></div>
        <div className="art-tile art-tile-front"><Icon name="upRight" size={43} /></div>
      </div>
    </section>
  );
}

function StatusBadge({ status }) {
  return <span className={'status-badge status-' + status.toLowerCase()}>{statuses[status]}</span>;
}

function TransferForm({ customer, onCreated }) {
  const [recipientId, setRecipientId] = useState('');
  const [amount, setAmount] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const estimate = quote(amount);

  async function submit(event) {
    event.preventDefault();
    setFeedback(null);
    if (!estimate) {
      setFeedback({ type: 'error', text: 'Enter an amount from $10.00 to $1,000.00 with at most two decimal places.' });
      event.currentTarget.elements.amount.focus();
      return;
    }

    setSubmitting(true);
    try {
      const transfer = await api('/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: customer.id, recipientId: Number(recipientId), amount: estimate.amount }),
      });
      setRecipientId('');
      setAmount('');
      setFeedback({ type: 'success', text: 'Transfer #' + transfer.id + ' created. It is now pending.' });
      onCreated();
    } catch (error) {
      setFeedback({ type: 'error', text: error.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel form-panel" aria-labelledby="form-title">
      <div className="panel-heading">
        <span className="panel-icon"><Icon name="upRight" /></span>
        <h2 id="form-title">New transfer</h2>
      </div>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="recipient">Recipient</label>
          <div className="select-wrap">
            <select id="recipient" value={recipientId} required disabled={submitting}
              onChange={(event) => { setRecipientId(event.target.value); setFeedback(null); }}>
              <option value="">{customer.recipients.length ? 'Choose a saved recipient' : 'No saved recipients'}</option>
              {customer.recipients.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
            <Icon name="chevron" size={16} />
          </div>
        </div>
        <div className="field amount-field">
          <label htmlFor="amount">Amount to send</label>
          <div className="amount-input">
            <span aria-hidden="true">$</span>
            <input id="amount" name="amount" inputMode="decimal" placeholder="0.00" required
              aria-describedby="amount-limit" value={amount} disabled={submitting}
              onChange={(event) => { setAmount(event.target.value); setFeedback(null); }} />
            <span className="currency">USD</span>
          </div>
          <span className="field-hint" id="amount-limit">$10.00 to $1,000.00 per transfer</span>
        </div>
        <dl className="quote">
          <div><dt>Transfer fee <small>3% · $2.00 min.</small></dt><dd>{estimate ? usd.format(estimate.fee) : '—'}</dd></div>
          <div className="quote-total"><dt>Total to pay</dt><dd>{estimate ? usd.format(estimate.total) : '—'}</dd></div>
        </dl>
        {feedback && (
          <p className={'form-feedback ' + feedback.type} role={feedback.type === 'error' ? 'alert' : 'status'}>
            {feedback.text}
          </p>
        )}
        <button className="primary-button send-button" type="submit" disabled={submitting || customer.recipients.length === 0}>
          {submitting ? 'Creating transfer…' : 'Create transfer'}<Icon name="arrow" size={19} />
        </button>
      </form>
    </section>
  );
}

function Activity({ customer, transfers, error, filter, setFilter, retry, onSelect }) {
  const shown = transfers?.filter((transfer) => filter === '' || transfer.status === filter);

  return (
    <section id="activity" className="panel activity-panel" aria-labelledby="activity-title">
      <div className="panel-heading activity-heading">
        <div><h2 id="activity-title">Transfer activity</h2><p>Transfers for {customer.name}</p></div>
        <span className="panel-icon activity-icon"><Icon name="history" /></span>
      </div>
      <div className="filters" role="group" aria-label="Filter by status">
        <button type="button" aria-pressed={filter === ''} onClick={() => setFilter('')}>All</button>
        {Object.entries(statuses).map(([status, label]) => (
          <button key={status} type="button" aria-pressed={filter === status} onClick={() => setFilter(status)}>{label}</button>
        ))}
      </div>
      {error ? (
        <div className="activity-state" role="alert">
          <Icon name="info" /><p>{error}</p><button className="secondary-button" onClick={retry}>Try again</button>
        </div>
      ) : shown === undefined ? (
        <div className="activity-state" role="status"><p>Loading transfers…</p></div>
      ) : shown.length === 0 ? (
        <div className="activity-state" role="status"><Icon name="history" />
          <p>{filter ? 'No ' + statuses[filter].toLowerCase() + ' transfers' : 'No transfers yet'}</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table aria-label="Transfer activity">
            <thead><tr><th scope="col">Recipient</th><th scope="col">Date</th>
              <th scope="col">Status</th><th scope="col">Amount</th></tr></thead>
            <tbody>
              {shown.map((transfer) => {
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
      )}
    </section>
  );
}

function TransferDetails({ id, customer, onClose, onCancelled }) {
  const dialog = useRef(null);
  const [transfer, setTransfer] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    dialog.current.showModal();
    const controller = new AbortController();
    api('/transfers/' + id, { signal: controller.signal })
      .then(setTransfer)
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      });
    return () => controller.abort();
  }, [id]);

  async function cancelTransfer() {
    setCancelling(true);
    setError('');
    try {
      const updated = await api('/transfers/' + id + '/cancel', { method: 'PATCH' });
      setTransfer(updated);
      setConfirming(false);
      onCancelled();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <dialog className="details-dialog" ref={dialog} aria-labelledby="details-title" onClose={onClose}
      onCancel={(event) => { if (cancelling) event.preventDefault(); }}>
      <div className="dialog-heading">
        <div><h2 id="details-title">Transfer #{id}</h2>
          {transfer && <p>To {getRecipient(customer, transfer.recipientId)}</p>}</div>
        <button className="icon-button" type="button" aria-label="Close transfer details" disabled={cancelling}
          onClick={() => dialog.current.close()}><Icon name="close" /></button>
      </div>
      {error && <p className="form-feedback error" role="alert">{error}</p>}
      {!transfer && !error && <p role="status">Loading transfer…</p>}
      {transfer && <>
        <div className="details-status"><StatusBadge status={transfer.status} />
          <span>{transferDate.format(new Date(transfer.createdAt))}</span></div>
        <dl className="quote">
          <div><dt>Amount</dt><dd>{usd.format(transfer.amount)}</dd></div>
          <div><dt>Transfer fee</dt><dd>{usd.format(transfer.fee)}</dd></div>
          <div className="quote-total"><dt>Total</dt><dd>{usd.format(transfer.total)}</dd></div>
        </dl>
        {confirming ? (
          <div className="cancel-confirmation">
            <p>Cancel this pending transfer?</p>
            <div className="dialog-actions">
              <button className="secondary-button" disabled={cancelling} onClick={() => setConfirming(false)}>Keep transfer</button>
              <button className="danger-button" disabled={cancelling} onClick={cancelTransfer}>
                {cancelling ? 'Cancelling…' : 'Confirm cancellation'}
              </button>
            </div>
          </div>
        ) : transfer.status === 'PENDING' &&
          <button className="secondary-button cancel-button" onClick={() => setConfirming(true)}>Cancel transfer</button>}
      </>}
    </dialog>
  );
}

function Workspace({ customer }) {
  const [transfers, setTransfers] = useState(undefined);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api('/customers/' + customer.id + '/transfers', { signal: controller.signal })
      .then((data) => { setTransfers(data); setError(''); })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [customer.id, revision]);

  function reload() {
    setRevision((value) => value + 1);
  }

  return (
    <div className="workspace">
      <TransferForm customer={customer} onCreated={() => { setFilter(''); reload(); }} />
      <Activity customer={customer} transfers={transfers} error={error} filter={filter} setFilter={setFilter}
        retry={reload} onSelect={setSelected} />
      {selected !== null && <TransferDetails key={selected} id={selected} customer={customer}
        onClose={() => setSelected(null)} onCancelled={reload} />}
    </div>
  );
}

function App() {
  const [customers, setCustomers] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const customer = customers?.find(({ id }) => id === selectedId) ?? customers?.[0];

  useEffect(() => {
    const controller = new AbortController();
    api('/customers', { signal: controller.signal })
      .then((data) => { setCustomers(data); setError(''); })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [revision]);

  return (
    <>
      <Header customer={customer} customers={customers}
        onCustomerChange={(event) => setSelectedId(Number(event.target.value))} />
      <main className="shell main-content" id="overview">
        <Hero />
        {customer ? <Workspace key={customer.id} customer={customer} /> : (
          <div className="panel activity-state directory-state" role={error ? 'alert' : 'status'}>
            <p>{error || (customers === null ? 'Loading demo accounts…' : 'No demo accounts available')}</p>
            {error && <button className="secondary-button" onClick={() => setRevision((value) => value + 1)}>
              Try again
            </button>}
          </div>
        )}
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
