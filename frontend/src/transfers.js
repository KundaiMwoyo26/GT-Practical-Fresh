const statuses = {
  PENDING: 'Pending',
  PAID: 'Paid',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
};

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const transferDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Harare',
});

function initials(name) {
  return name.split(' ').slice(0, 2).map((part) => part[0]).join('');
}

function getRecipient(customer, id) {
  return customer.recipients.find((recipient) => recipient.id === id)?.name ?? 'Recipient #' + id;
}

function validateAmount(amount) {
  const value = amount.trim();
  if (!value) return { error: 'Enter the amount to send.' };
  if (!/^\d+(?:\.\d*)?$/.test(value)) {
    return { error: 'Enter a USD amount using digits and a decimal point, such as 25.50.' };
  }

  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > 2) return { error: 'Use at most two decimal places.' };

  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (cents < 1000) return { error: 'Enter at least $10.00.' };
  if (cents > 100000) return { error: 'Enter $1,000.00 or less.' };

  const fee = Math.max(200, Math.floor((cents * 3 + 50) / 100));
  return { estimate: { amount: cents / 100, fee: fee / 100, total: (cents + fee) / 100 } };
}

async function api(path, options) {
  let response;
  try {
    response = await fetch('/api' + path, options);
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new Error('Unable to reach the transfer service. Try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new Error(data?.message ?? 'Unable to reach the transfer service. Try again.');
  }
  return data;
}

export { api, getRecipient, initials, statuses, transferDate, usd, validateAmount };
