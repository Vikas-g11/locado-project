// account.js
document.addEventListener('DOMContentLoaded', () => {
  const userId = localStorage.getItem('userId');
  const nameEl = document.getElementById('nameText');
  const emailEl = document.getElementById('emailText');
  const avatarEl = document.getElementById('avatarImg');
  const wlCount = document.getElementById('wlCount');
  const storeCount = document.getElementById('storeCount');
  const addressCount = document.getElementById('addressCount');

  // Defaults
  nameEl.textContent = 'Guest';
  emailEl.textContent = '';

  if (!userId) {
    // redirect to login if no user
    window.location.href = '/login.html';
    return;
  }

  // fetch user details (server must implement /api/user/:id)
  fetch(`/api/user/${userId}`).then(r => r.json()).then(data => {
    if (data && data.ok && data.user) {
      const u = data.user;
      nameEl.textContent = u.name || 'Your name';
      emailEl.textContent = u.email || '';
      if (u.avatar) avatarEl.src = u.avatar;
      wlCount.textContent = (u.wishlist || []).length || 0;
      storeCount.textContent = (u.savedStores || []).length || 0;
      addressCount.textContent = (u.addresses || []).length || 0;
    }
  }).catch(err => {
    console.warn('Could not load user', err);
  });

  // Password change
  document.getElementById('pwdForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const curr = document.getElementById('currPwd').value.trim();
    const nw = document.getElementById('newPwd').value.trim();
    const cn = document.getElementById('confirmPwd').value.trim();
    if (!curr || !nw || nw !== cn) { alert('Please check passwords'); return; }
    try {
      const res = await fetch('/api/change-password', {
        method: 'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ userId, curr, newPass: nw })
      });
      const json = await res.json();
      if (json.ok) alert('Password updated');
      else alert(json.message || 'Failed');
    } catch (err) { alert('Error'); }
  });

  // Add address (simple flow, can be replaced with modal)
  document.getElementById('addAddressBtn').addEventListener('click', async () => {
    const label = prompt('Address label (Home / Work)');
    if (!label) return;
    const line1 = prompt('Address line 1');
    if (!line1) return;
    try {
      const res = await fetch('/api/user/add-address', {
        method: 'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ userId, address:{ label, line1 } })
      });
      const json = await res.json();
      if (json.ok) {
        alert('Address added');
        location.reload();
      } else alert('Failed to add');
    } catch (err) { alert('Error'); }
  });

  // Open support ticket
  document.getElementById('openTicketBtn').addEventListener('click', () => {
    alert('Support ticket system coming soon — we will open a modal here.');
  });

});
