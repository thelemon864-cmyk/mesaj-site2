<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>7-C Grubu</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
    body { background: #0f172a; color: #f8fafc; height: 100vh; display: flex; align-items: center; justify-content: center; }
    .card { background: #1e293b; width: 100%; max-width: 400px; padding: 28px; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.4); }
    .card h1 { text-align: center; font-size: 20px; margin-bottom: 18px; color: #60a5fa; }
    .tabs { display: flex; gap: 8px; margin-bottom: 20px; }
    .tab { flex: 1; padding: 10px; border: none; border-radius: 8px; background: #334155; color: #cbd5e1; cursor: pointer; font-weight: 600; }
    .tab.active { background: #3b82f6; color: #fff; }
    input { width: 100%; padding: 12px; margin-bottom: 12px; border: 1px solid #475569; border-radius: 8px; background: #0f172a; color: #fff; outline: none; }
    input:focus { border-color: #3b82f6; }
    .btn { width: 100%; padding: 12px; border: none; border-radius: 8px; background: #3b82f6; color: #fff; font-weight: 600; cursor: pointer; }
    .btn:hover { background: #2563eb; }
    .status { margin-top: 12px; font-size: 14px; text-align: center; min-height: 20px; }
    .error { color: #f87171; }
    .success { color: #4ade80; }

    .chat-wrap { display: none; width: 100%; max-width: 680px; height: 92vh; background: #1e293b; border-radius: 14px; flex-direction: column; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.4); }
    .chat-header { padding: 14px 18px; background: #0f172a; border-bottom: 1px solid #334155; display: flex; justify-content: space-between; align-items: center; }
    .chat-header h2 { font-size: 16px; }
    .logout-btn { background: #ef4444; color: #fff; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 13px; }
    .messages { flex: 1; padding: 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
    .msg { max-width: 78%; padding: 10px 14px; border-radius: 12px; background: #334155; align-self: flex-start; word-break: break-word; }
    .msg.mine { background: #2563eb; align-self: flex-end; }
    .msg-meta { font-size: 11px; color: #cbd5e1; margin-bottom: 4px; display: flex; gap: 8px; justify-content: space-between; }
    .chat-form { display: flex; gap: 8px; padding: 12px; background: #0f172a; border-top: 1px solid #334155; }
    .chat-form input { margin-bottom: 0; flex: 1; }
    .chat-form button { padding: 0 18px; border: none; border-radius: 8px; background: #3b82f6; color: #fff; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>

  <div class="card" id="authCard">
    <h1>7-C Sınıf Grubu</h1>
    <div class="tabs">
      <button class="tab active" id="loginTab" onclick="switchMode('login')">Giriş Yap</button>
      <button class="tab" id="registerTab" onclick="switchMode('register')">Kayıt Ol</button>
    </div>
    <form id="authForm">
      <input type="text" id="username" placeholder="Kullanıcı adı" required />
      <input type="password" id="password" placeholder="Şifre" required />
      <button class="btn" type="submit" id="authBtn">Giriş Yap</button>
    </form>
    <div class="status" id="authStatus"></div>
  </div>

  <div class="chat-wrap" id="chatWrap">
    <div class="chat-header">
      <h2>7-C Grubu (<span id="currentUserLabel"></span>)</h2>
      <button class="logout-btn" onclick="logout()">Çıkış</button>
    </div>
    <div class="messages" id="messages"></div>
    <form class="chat-form" id="chatForm">
      <input type="text" id="messageInput" placeholder="7-C grubuna mesaj yaz..." autocomplete="off" required />
      <button type="submit">Gönder</button>
    </form>
  </div>

  <script>
    let mode = 'login';
    let currentUser = localStorage.getItem('chat_user') || null;
    let pollTimer = null;

    function switchMode(newMode) {
      mode = newMode;
      document.getElementById('loginTab').classList.toggle('active', mode === 'login');
      document.getElementById('registerTab').classList.toggle('active', mode === 'register');
      document.getElementById('authBtn').textContent = mode === 'login' ? 'Giriş Yap' : 'Kayıt Ol';
      document.getElementById('authStatus').textContent = '';
    }

    document.getElementById('authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('username').value.trim();
      const password = document.getElementById('password').value;
      const statusEl = document.getElementById('authStatus');
      statusEl.textContent = '';
      statusEl.className = 'status';

      const endpoint = mode === 'login' ? '/api/login' : '/api/register';
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (!res.ok) {
          statusEl.textContent = data.error || 'İşlem başarısız.';
          statusEl.classList.add('error');
          return;
        }

        if (mode === 'register') {
          statusEl.textContent = data.message || 'Kayıt tamam, giriş yapabilirsin.';
          statusEl.classList.add('success');
          switchMode('login');
          document.getElementById('password').value = '';
        } else {
          currentUser = data.username;
          localStorage.setItem('chat_user', currentUser);
          openChat();
        }
      } catch {
        statusEl.textContent = 'Sunucuya ulaşılamadı.';
        statusEl.classList.add('error');
      }
    });

    function openChat() {
      document.getElementById('authCard').style.display = 'none';
      document.getElementById('chatWrap').style.display = 'flex';
      document.getElementById('currentUserLabel').textContent = currentUser;
      loadMessages();
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = setInterval(loadMessages, 3000);
    }

    function logout() {
      localStorage.removeItem('chat_user');
      currentUser = null;
      if (pollTimer) clearInterval(pollTimer);
      document.getElementById('chatWrap').style.display = 'none';
      document.getElementById('authCard').style.display = 'block';
    }

    async function loadMessages() {
      try {
        const res = await fetch('/api/messages');
        const list = await res.json();
        const box = document.getElementById('messages');
        const wasAtBottom = box.scrollHeight - box.scrollTop <= box.clientHeight + 60;

        box.innerHTML = '';
        list.forEach(m => {
          const div = document.createElement('div');
          div.className = 'msg' + (m.username === currentUser ? ' mine' : '');

          const meta = document.createElement('div');
          meta.className = 'msg-meta';
          meta.textContent = `${m.username} • ${m.created_at || ''}`;

          const text = document.createElement('div');
          text.textContent = m.text;

          div.appendChild(meta);
          div.appendChild(text);
          box.appendChild(div);
        });

        if (wasAtBottom) box.scrollTop = box.scrollHeight;
      } catch (e) {}
    }

    document.getElementById('chatForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('messageInput');
      const text = input.value.trim();
      if (!text) return;

      input.value = '';
      try {
        await fetch('/api/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: currentUser, text })
        });
        loadMessages();
      } catch (e) {}
    });

    if (currentUser) {
      openChat();
    }
  </script>
</body>
</html>
