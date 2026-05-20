const form = document.getElementById('loginForm');
const input = document.getElementById('nickname');
const btn = document.getElementById('submitBtn');
const err = document.getElementById('err');

if (localStorage.getItem('moomin.userId')) {
  location.replace('/');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.textContent = '';
  const nickname = input.value.trim();
  if (!nickname) return;
  btn.disabled = true;
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ошибка входа');
    localStorage.setItem('moomin.userId', String(data.userId));
    localStorage.setItem('moomin.nickname', data.nickname);
    location.replace('/');
  } catch (e) {
    err.textContent = e.message || 'Ошибка входа';
    btn.disabled = false;
  }
});
