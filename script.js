const CONNECTED_KEY = 'idle_inbox_connected_v1';

let subscriptions = [];
let connected = localStorage.getItem(CONNECTED_KEY) === 'true';

const list = document.getElementById('subscriptionList');
const empty = document.getElementById('emptySubscriptions');
const connectBtn = document.getElementById('connectInboxBtn');
const scanBtn = document.getElementById('scanAgainBtn');
const statusEl = document.getElementById('connectionStatus');
const lastScan = document.getElementById('lastScan');
const manualForm = document.getElementById('manualForm');
const showManualBtn = document.getElementById('showManualBtn');
const modal = document.getElementById('cancelModal');
const modalClose = document.getElementById('cancelModalClose');
const modalTitle = document.getElementById('cancelTitle');
const modalCopy = document.getElementById('cancelCopy');
const modalActions = document.getElementById('cancelModalActions');

function money(v) {
  return `$${Number(v || 0).toFixed(2)}`;
}

function formatDate(iso) {
  if (!iso) return 'Unknown';
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

function dbToUi(row) {
  return {
    id: String(row.id),
    name: row.name,
    cost: Number(row.monthly_cost),
    renewal: row.renewal_date,
    source: row.source === 'manual'
      ? 'Added manually'
      : (row.detected_from || 'Detected from inbox'),
    status: row.status || 'active',
    lastSeen: row.source === 'manual' ? 'Manual entry' : 'Inbox signal',
    cancelType: row.cancellation_url ? 'link' : 'instructions',
    cancelUrl: row.cancellation_url || null
  };
}

async function getSession() {
  if (window.getIdleSession) return window.getIdleSession();

  const { data: { session }, error } = await supabaseClient.auth.getSession();
  if (error) throw error;
  return session;
}

function renderConnection() {
  if (!statusEl || !connectBtn || !scanBtn || !lastScan) return;

  if (connected) {
    statusEl.classList.add('connected');
    statusEl.innerHTML = '<span class="status-dot"></span><span>INBOX CONNECTED</span>';
    connectBtn.classList.add('hidden');
    scanBtn.classList.remove('hidden');
    lastScan.textContent = 'GMAIL CONNECTION COMING NEXT';
  } else {
    statusEl.classList.remove('connected');
    statusEl.innerHTML = '<span class="status-dot"></span><span>INBOX NOT CONNECTED</span>';
    connectBtn.classList.remove('hidden');
    scanBtn.classList.add('hidden');
    lastScan.textContent = '';
  }
}

function render() {
  if (!list || !empty) return;

  empty.style.display = subscriptions.length ? 'none' : 'block';
  list.innerHTML = '';

  subscriptions.forEach(sub => {
    const item = document.createElement('article');
    item.className = 'subscription-row';
    item.innerHTML = `
      <div class="subscription-main">
        <div class="subscription-name-line">
          <h3>${escapeHtml(sub.name)}</h3>
          <span class="sub-status ${sub.status === 'review' ? 'review' : 'active'}">${sub.status === 'review' ? 'REVIEW' : 'ACTIVE'}</span>
        </div>
        <p>${escapeHtml(sub.source || 'Added manually')}</p>
      </div>
      <div class="subscription-data">
        <span class="data-label">MONTHLY</span>
        <strong>${money(sub.cost)}</strong>
      </div>
      <div class="subscription-data">
        <span class="data-label">RENEWS</span>
        <strong>${formatDate(sub.renewal)}</strong>
      </div>
      <div class="subscription-data usage">
        <span class="data-label">LAST SIGNAL</span>
        <strong>${escapeHtml(sub.lastSeen || 'Unknown')}</strong>
      </div>
      <div class="subscription-action">
        <button class="cancel-route" data-cancel="${sub.id}">CANCEL →</button>
        <button class="remove-sub" data-remove="${sub.id}" aria-label="Remove ${escapeHtml(sub.name)}">×</button>
      </div>`;
    list.appendChild(item);
  });

  const monthly = subscriptions.reduce((sum, s) => sum + Number(s.cost || 0), 0);
  const reviewMonthly = subscriptions
    .filter(s => s.status === 'review')
    .reduce((sum, s) => sum + Number(s.cost || 0), 0);

  document.getElementById('subscriptionCount').textContent = subscriptions.length;
  document.getElementById('monthlyTotal').textContent = money(monthly);
  document.getElementById('yearlyTotal').textContent = money(monthly * 12);
  document.getElementById('reviewTotal').textContent = money(reviewMonthly * 12);

  document.querySelectorAll('[data-cancel]').forEach(btn => {
    btn.addEventListener('click', () => openCancel(btn.dataset.cancel));
  });

  document.querySelectorAll('[data-remove]').forEach(btn => {
    btn.addEventListener('click', () => removeSubscription(btn.dataset.remove));
  });
}

async function loadSubscriptions() {
  const session = await getSession();
  if (!session) return;

  const { data, error } = await supabaseClient
    .from('Subscriptions')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Could not load subscriptions:', error);
    alert(`Could not load subscriptions: ${error.message}`);
    return;
  }

  subscriptions = (data || []).map(dbToUi);
  render();
}

async function addManualSubscription(name, cost, renewal) {
  const session = await getSession();
  if (!session) {
    window.location.replace('login.html');
    return false;
  }

  const { error } = await supabaseClient
    .from('Subscriptions')
    .insert({
      user_id: session.user.id,
      name,
      monthly_cost: cost,
      renewal_date: renewal,
      status: 'active',
      source: 'manual',
      cancellation_url: null,
      detected_from: null
    });

  if (error) {
    console.error('Could not add subscription:', error);
    alert(`Could not add subscription: ${error.message}`);
    return false;
  }

  await loadSubscriptions();
  return true;
}

async function removeSubscription(id) {
  const { error } = await supabaseClient
    .from('Subscriptions')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Could not remove subscription:', error);
    alert(`Could not remove subscription: ${error.message}`);
    return;
  }

  await loadSubscriptions();
}

// Start the real Google OAuth flow through the Supabase Edge Function.
if (connectBtn) {
  connectBtn.addEventListener('click', async () => {
    connectBtn.disabled = true;
    connectBtn.textContent = 'CONNECTING…';

    try {
      const { data: { session }, error: sessionError } =
        await supabaseClient.auth.getSession();

      if (sessionError || !session) {
        window.location.replace('login.html');
        return;
      }

      const response = await fetch(
        'https://hcfmhaonpqpwkfxmkwkm.supabase.co/functions/v1/gmail-oauth-start',
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': SUPABASE_PUBLISHABLE_KEY,
            'Content-Type': 'application/json'
          }
        }
      );

      const result = await response.json();

      if (!response.ok || !result.url) {
        throw new Error(result.error || 'Could not start Gmail connection.');
      }

      window.location.href = result.url;
    } catch (error) {
      console.error(error);
      alert(error.message || 'Could not connect Gmail.');
      connectBtn.disabled = false;
      connectBtn.textContent = 'CONNECT INBOX →';
    }
  });
}
async function loadSubscriptionsFromDatabase() {
  const { data: { session }, error: sessionError } =
    await supabaseClient.auth.getSession();

  if (sessionError || !session) {
    window.location.replace('login.html');
    return;
  }

  const { data, error } = await supabaseClient
    .from('Subscriptions')
    .select('*')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Could not load subscriptions:', error);
    throw new Error('Could not load subscriptions.');
  }

  subscriptions = (data || []).map(row => ({
    id: String(row.id),
    name: row.name,
    cost: Number(row.monthly_cost || 0),
    renewal: row.renewal_date,
    source: row.source || 'Detected from Gmail',
    status: row.status || 'active',
    lastSeen: row.detected_from === 'gmail' ? 'Detected from Gmail' : 'Manual entry',
    cancelType: row.cancellation_url ? 'link' : 'instructions',
    cancelUrl: row.cancellation_url || null
  }));

  saveSubs(subscriptions);
  render();
}
// The scan endpoint is the next backend feature after OAuth connection.
if (scanBtn) {
  scanBtn.addEventListener('click', async () => {
    scanBtn.disabled = true;
    scanBtn.textContent = 'SCANNING…';

    try {
      const { data: { session }, error: sessionError } =
        await supabaseClient.auth.getSession();

      if (sessionError || !session) {
        window.location.replace('login.html');
        return;
      }

      const response = await fetch(
        'https://hcfmhaonpqpwkfxmkwkm.supabase.co/functions/v1/gmail-scan',
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': SUPABASE_PUBLISHABLE_KEY,
            'Content-Type': 'application/json'
          }
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Gmail scan failed.');
      }

      console.log('Gmail scan result:', result);

      await loadSubscriptionsFromDatabase();

      lastScan.textContent = 'LAST SCAN: JUST NOW';

      alert(
        `Scan complete. Idle found ${result.found} possible subscription${result.found === 1 ? '' : 's'} from Gmail.`
      );

    } catch (error) {
      console.error('Gmail scan error:', error);

      alert(
        error.message || 'Something went wrong while scanning Gmail.'
      );
    } finally {
      scanBtn.disabled = false;
      scanBtn.textContent = 'SCAN AGAIN';
    }
  });
}

if (showManualBtn && manualForm) {
  showManualBtn.addEventListener('click', () => {
    manualForm.classList.toggle('hidden');
    showManualBtn.textContent = manualForm.classList.contains('hidden')
      ? '+ ADD MANUALLY'
      : 'CLOSE';
  });

  manualForm.addEventListener('submit', async e => {
    e.preventDefault();

    const name = document.getElementById('manualName').value.trim();
    const cost = Number(document.getElementById('manualCost').value);
    const renewal = document.getElementById('manualRenewal').value;

    if (!name || !renewal || Number.isNaN(cost)) return;

    const submitBtn = manualForm.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'ADDING…';
    }

    const success = await addManualSubscription(name, cost, renewal);

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'ADD';
    }

    if (!success) return;

    manualForm.reset();
    manualForm.classList.add('hidden');
    showManualBtn.textContent = '+ ADD MANUALLY';
  });
}

function openCancel(id) {
  const sub = subscriptions.find(s => s.id === String(id));
  if (!sub) return;

  modalTitle.textContent = `Cancel ${sub.name}`;
  modalActions.innerHTML = '';

  if (sub.cancelType === 'link' && sub.cancelUrl) {
    modalCopy.textContent = `Idle found a direct account page for ${sub.name}. You’ll complete the final cancellation on their site.`;

    const a = document.createElement('a');
    a.className = 'primary-action modal-primary';
    a.href = sub.cancelUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = 'OPEN CANCELLATION PAGE →';
    modalActions.appendChild(a);
  } else {
    modalCopy.textContent = `No cancellation URL is stored for ${sub.name} yet. Gmail detection will populate cancellation routes when available.`;

    const btn = document.createElement('button');
    btn.className = 'secondary-action';
    btn.textContent = 'GOT IT';
    btn.addEventListener('click', closeModal);
    modalActions.appendChild(btn);
  }

  modal.classList.add('open');
}

function closeModal() {
  modal.classList.remove('open');
}

if (modalClose) modalClose.addEventListener('click', closeModal);
if (modal) modal.addEventListener('click', e => {
  if (e.target === modal) closeModal();
});


function handleGmailCallbackResult() {
  const params = new URLSearchParams(window.location.search);
  const gmail = params.get('gmail');

  if (gmail === 'connected') {
    connected = true;
    localStorage.setItem(CONNECTED_KEY, 'true');
    renderConnection();

    params.delete('gmail');
    params.delete('reason');
    const clean = `${window.location.pathname}${params.toString() ? `?${params}` : ''}`;
    window.history.replaceState({}, '', clean);
  } else if (gmail === 'error') {
    const reason = params.get('reason') || 'Gmail connection failed.';
    console.error('Gmail OAuth error:', reason);
    alert(`Could not connect Gmail: ${reason}`);

    params.delete('gmail');
    params.delete('reason');
    const clean = `${window.location.pathname}${params.toString() ? `?${params}` : ''}`;
    window.history.replaceState({}, '', clean);
  }
}

async function initDashboard() {
  handleGmailCallbackResult();
  renderConnection();
  render();

  try {
    const session = await getSession();
    if (!session) return;
    await loadSubscriptions();
  } catch (error) {
    console.error('Dashboard initialization failed:', error);
  }
}

initDashboard();
