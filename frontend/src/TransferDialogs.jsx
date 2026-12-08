import { useEffect, useRef, useState } from 'react';
import { ArrowRightIcon, CaretDownIcon, XIcon } from '@phosphor-icons/react';
import { StatusBadge } from './Transactions.jsx';
import { api, getRecipient, transferDate, usd, validateAmount } from './transfers.js';

function Modal({ dialog, title, subtitle, busy, onClose, children }) {
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector('[data-initial-focus]')?.focus();
  }, [dialog]);

  return (
    <dialog className="transfer-dialog" ref={dialog} aria-labelledby="dialog-title" onClose={onClose}
      onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <div className="dialog-heading">
        <div><h2 id="dialog-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <button className="icon-button" type="button" aria-label="Close dialog" disabled={busy}
          onClick={() => dialog.current.close()}><XIcon size={20} /></button>
      </div>
      {children}
    </dialog>
  );
}

function CreateTransferDialog({ customer, onCreated, onClose }) {
  const dialog = useRef(null);
  const [recipientId, setRecipientId] = useState('');
  const [amount, setAmount] = useState('');
  const [recipientTouched, setRecipientTouched] = useState(false);
  const [amountTouched, setAmountTouched] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hasRecipients = customer.recipients.length > 0;
  const recipient = customer.recipients.find(({ id }) => String(id) === recipientId);
  const { estimate, error: amountError } = validateAmount(amount);
  const shownAmountError = amountTouched && amountError;
  const recipientError = !hasRecipients ? 'This customer has no saved recipients.' :
    recipientTouched && !recipient ? 'Choose a saved recipient.' : '';
  const canSubmit = Boolean(recipient && estimate && !submitting);

  async function submit(event) {
    event.preventDefault();
    if (!canSubmit) return;

    setRequestError('');
    setSubmitting(true);
    try {
      const transfer = await api('/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: customer.id, recipientId: recipient.id, amount: estimate.amount }),
      });
      onCreated(transfer);
      dialog.current.close();
    } catch (failure) {
      setRequestError(failure.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal dialog={dialog} title="New transfer" subtitle={'From ' + customer.name} busy={submitting} onClose={onClose}>
      <form className="transfer-form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="recipient">Recipient</label>
          <div className="select-wrap">
            <select id="recipient" value={recipientId} required data-initial-focus
              disabled={submitting || !hasRecipients} aria-invalid={Boolean(recipientError)}
              aria-describedby={recipientError ? 'recipient-error' : undefined}
              onBlur={() => setRecipientTouched(true)}
              onChange={(event) => {
                setRecipientId(event.target.value);
                setRecipientTouched(true);
                setRequestError('');
              }}>
              <option value="">Choose a saved recipient</option>
              {customer.recipients.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
            <CaretDownIcon size={16} />
          </div>
          {recipientError && <span id="recipient-error" className="field-error" role="alert">{recipientError}</span>}
        </div>
        <div className="field">
          <label htmlFor="amount">Amount to send</label>
          <div className="amount-input">
            <span aria-hidden="true">$</span>
            <input id="amount" name="amount" inputMode="decimal" placeholder="0.00" required
              aria-describedby="amount-hint" aria-invalid={Boolean(shownAmountError)}
              value={amount} disabled={submitting} onBlur={() => setAmountTouched(true)}
              onChange={(event) => {
                setAmount(event.target.value);
                setAmountTouched(true);
                setRequestError('');
              }} />
            <span className="currency">USD</span>
          </div>
          <span className={shownAmountError ? 'field-error' : 'field-hint'} id="amount-hint" aria-live="polite">
            {shownAmountError || '$10.00 to $1,000.00 per transfer'}
          </span>
        </div>
        <dl className="quote">
          <div><dt>Transfer fee <small>3% · $2.00 min.</small></dt><dd>{estimate ? usd.format(estimate.fee) : '—'}</dd></div>
          <div className="quote-total"><dt>Total to pay</dt><dd>{estimate ? usd.format(estimate.total) : '—'}</dd></div>
        </dl>
        {requestError && <p className="form-error" role="alert">{requestError}</p>}
        <button className="primary-button send-button" type="submit" disabled={!canSubmit}>
          {submitting ? 'Creating transfer…' : 'Create transfer'}<ArrowRightIcon size={19} />
        </button>
      </form>
    </Modal>
  );
}

function TransferDetails({ id, customer, onClose, onCancelled }) {
  const dialog = useRef(null);
  const [transfer, setTransfer] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api('/transfers/' + id, { signal: controller.signal })
      .then(setTransfer)
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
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
    <Modal dialog={dialog} title={'Transfer #' + id}
      subtitle={transfer && 'To ' + getRecipient(customer, transfer.recipientId)} busy={cancelling} onClose={onClose}>
      {error && <p className="form-error" role="alert">{error}</p>}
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
    </Modal>
  );
}

export { CreateTransferDialog, TransferDetails };
