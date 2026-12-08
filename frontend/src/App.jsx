import { useEffect, useState } from 'react';
import { ArrowsLeftRightIcon, CaretDownIcon, ListBulletsIcon, PlusIcon, SquaresFourIcon } from '@phosphor-icons/react';
import Dashboard from './Dashboard.jsx';
import { ActivityState, Transactions } from './Transactions.jsx';
import { CreateTransferDialog, TransferDetails } from './TransferDialogs.jsx';
import { api, initials } from './transfers.js';

function Header({ view, customer, customers, onCustomerChange, onCreate }) {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <a className="wordmark" href="#dashboard" aria-label="Wiremit dashboard">
          <span className="brand-mark"><ArrowsLeftRightIcon size={22} weight="bold" /></span>
          <span>wiremit<span className="brand-stop">.</span></span>
        </a>
        <nav className="site-nav" aria-label="Main navigation">
          <a href="#dashboard" aria-current={view === 'dashboard' ? 'page' : undefined}>
            <SquaresFourIcon size={17} />Dashboard
          </a>
          <a href="#transactions" aria-current={view === 'transactions' ? 'page' : undefined}>
            <ListBulletsIcon size={17} />Transactions
          </a>
        </nav>
        <div className="header-actions">
          {customer && <label className="account-control">
            <span className="avatar account-avatar" aria-hidden="true">{initials(customer.name)}</span>
            <span className="account-name" aria-hidden="true">
              <strong>{customer.name}</strong><small>Demo account</small>
            </span>
            <CaretDownIcon size={14} />
            <select aria-label="Demo customer" value={customer.id} onChange={onCustomerChange}>
              {customers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>}
          <button className="primary-button header-create" type="button" onClick={onCreate}
            disabled={!customer} aria-label="New transfer">
            <PlusIcon size={19} weight="bold" /><span>New transfer</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function useApiData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((result) => { setData(result); setError(''); })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [path, revision]);
  function reload() {
    setError('');
    setRevision((value) => value + 1);
  }
  return { data, error, reload };
}

function Workspace({ view, customer, creating, onCloseCreate }) {
  const { data: transfers, error, reload } = useApiData('/customers/' + customer.id + '/transfers');
  const [selected, setSelected] = useState(null);
  const [created, setCreated] = useState(null);
  const activity = { customer, transfers, error, retry: reload, onSelect: setSelected };

  return (
    <>
      {created && <p className="workspace-notice" role="status">
        Transfer #{created.id} created. It is now pending.
      </p>}
      {view === 'dashboard' ? <Dashboard {...activity} /> : <Transactions {...activity} />}
      {creating && <CreateTransferDialog customer={customer} onClose={onCloseCreate}
        onCreated={(transfer) => { setCreated(transfer); reload(); }} />}
      {selected !== null && <TransferDetails key={selected} id={selected} customer={customer}
        onClose={() => setSelected(null)} onCancelled={reload} />}
    </>
  );
}

function currentView() {
  return window.location.hash === '#transactions' ? 'transactions' : 'dashboard';
}

export default function App() {
  const [view, setView] = useState(currentView);
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(false);
  const { data: customers, error, reload } = useApiData('/customers');
  const customer = customers?.find(({ id }) => id === selectedId) ?? customers?.[0];

  useEffect(() => {
    function navigate() {
      setView(currentView());
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  return (
    <>
      <Header view={view} customer={customer} customers={customers}
        onCustomerChange={(event) => { setCreating(false); setSelectedId(Number(event.target.value)); }}
        onCreate={() => setCreating(true)} />
      <main className="shell main-content">
        {customer ? <Workspace key={customer.id} view={view} customer={customer} creating={creating}
          onCloseCreate={() => setCreating(false)} /> : (
          <div className="panel">
            <ActivityState error={error} retry={reload}
              message={customers === null ? 'Loading demo accounts…' : 'No demo accounts available'} />
          </div>
        )}
      </main>
    </>
  );
}
