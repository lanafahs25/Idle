const SUPABASE_URL = 'https://hcfmhaonpqpwkfxmkwkm.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_xKGcCjgZb5k4hJH4usEKBA_q6ftph4J';

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

function setAuthMessage(message, isSuccess = false) {
  const el = document.getElementById('authError');
  if (!el) return;
  el.textContent = message;
  el.style.color = isSuccess ? '#1B3A2F' : '';
}

function setSubmitLoading(button, loading, loadingText) {
  if (!button) return;
  if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
  button.disabled = loading;
  button.textContent = loading ? loadingText : button.dataset.originalText;
}

async function redirectIfAlreadySignedIn() {
  const onAuthPage = document.getElementById('loginForm') || document.getElementById('signupForm');
  if (!onAuthPage) return;

  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) window.location.replace('dashboard.html');
}

const signupForm = document.getElementById('signupForm');
if (signupForm) {
  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = document.getElementById('signupEmail').value.trim().toLowerCase();
    const password = document.getElementById('signupPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const submitBtn = signupForm.querySelector('button[type="submit"]');

    setAuthMessage('');

    if (password.length < 8) {
      setAuthMessage('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthMessage('Passwords do not match.');
      return;
    }

    setSubmitLoading(submitBtn, true, 'CREATING ACCOUNT…');

    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: new URL('login.html', window.location.href).href
      }
    });

    setSubmitLoading(submitBtn, false);

    if (error) {
      setAuthMessage(error.message);
      return;
    }

    if (data.session) {
      window.location.href = 'dashboard.html';
      return;
    }

    setAuthMessage('Account created. Check your email to confirm it, then log in.', true);
    signupForm.reset();
  });
}

const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const password = document.getElementById('loginPassword').value;
    const submitBtn = loginForm.querySelector('button[type="submit"]');

    setAuthMessage('');
    setSubmitLoading(submitBtn, true, 'LOGGING IN…');

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });

    setSubmitLoading(submitBtn, false);

    if (error) {
      setAuthMessage(error.message);
      return;
    }

    window.location.href = 'dashboard.html';
  });
}

async function protectDashboard() {
  const accountEmail = document.getElementById('accountEmail');
  if (!accountEmail) return;

  const { data: { session }, error } = await supabaseClient.auth.getSession();

  if (error || !session) {
    window.location.replace('login.html');
    return;
  }

  accountEmail.textContent = session.user.email || '';
}

const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
  logoutBtn.addEventListener('click', async () => {
    logoutBtn.disabled = true;
    await supabaseClient.auth.signOut();
    window.location.replace('login.html');
  });
}

supabaseClient.auth.onAuthStateChange((event, session) => {
  const accountEmail = document.getElementById('accountEmail');
  if (accountEmail && session?.user?.email) accountEmail.textContent = session.user.email;
  if (accountEmail && event === 'SIGNED_OUT') window.location.replace('login.html');
});

redirectIfAlreadySignedIn();
protectDashboard();

// Shared helper for dashboard/database operations.
window.getIdleSession = async function () {
  const { data: { session }, error } = await supabaseClient.auth.getSession();
  if (error) throw error;
  return session;
};

