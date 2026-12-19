const express = require('express');
const path = require('path');
const crypto = require('crypto');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

// Upstash Redis REST API
async function redis(command, key, value = null) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const url = `${UPSTASH_URL}/${command}/${key}`;
    const options = {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store'
    };
    if (command === 'SET' && value !== null) {
      options.method = 'POST';
      options.body = typeof value === 'object' ? JSON.stringify(value) : value;
    }
    const res = await fetch(url, options);
    const data = await res.json();
    return data.result;
  } catch (e) {
    console.error('Redis Hatası:', e);
    return null;
  }
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function getUsers() {
  const data = await redis('GET', 'chat_users');
  if (!data) return [];
  try {
    return typeof data === 'string' ? JSON.parse(data) : data;
  } catch {
    return [];
  }
}

async function getMessages() {
  const data = await redis('GET', 'chat_messages');
  if (!data) return [];
  try {
    return typeof data === 'string' ? JSON.parse(data) : data;
  } catch {
    return [];
  }
}

// 1. KAYIT OL
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  const cleanUser = (username || '').trim();

  if (cleanUser.length < 3) {
    return res.status(400).json({ error: 'Kullanıcı adı en az 3 karakter olmalı.' });
  }
  if (!password || password.length < 4) {
    return res.status(400).json({ error: 'Şifre en az 4 karakter olmalı.' });
  }

  const users = await getUsers();
  const exists = users.find(u => u.username.toLowerCase() === cleanUser.toLowerCase());
  if (exists) {
    return res.status(400).json({ error: 'Bu kullanıcı adı zaten alınmış.' });
  }

  users.push({
    username: cleanUser,
    password: hashPassword(password),
    created_at: new Date().toLocaleString('tr-TR')
  });

  await redis('SET', 'chat_users', JSON.stringify(users));
  return res.json({ success: true, message: 'Kayıt başarılı. Giriş yapabilirsin.' });
});

// 2. GİRİŞ YAP
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const cleanUser = (username || '').trim();

  if (!cleanUser || !password) {
    return res.status(400).json({ error: 'Kullanıcı adı ve şifre gerekli.' });
  }

  const users = await getUsers();
  const user = users.find(
    u => u.username.toLowerCase() === cleanUser.toLowerCase() && u.password === hashPassword(password)
  );

  if (!user) {
    return res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
  }

  return res.json({ success: true, username: user.username });
});

// 3. GRUP MESAJLARINI GETİR
app.get('/api/messages', async (req, res) => {
  const messages = await getMessages();
  res.json(messages);
});

// 4. GRUBA MESAJ GÖNDER
app.post('/api/messages', async (req, res) => {
  const { username, text } = req.body;
  const cleanText = (text || '').trim();

  if (!username || !cleanText) {
    return res.status(400).json({ error: 'Mesaj boş olamaz.' });
  }

  const messages = await getMessages();
  const newMsg = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    username,
    text: cleanText,
    created_at: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  };

  messages.push(newMsg);
  await redis('SET', 'chat_messages', JSON.stringify(messages));
  res.json({ success: true, message: newMsg });
});

// Ana sayfa yönlendirmesi
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`Sunucu aktif: http://localhost:${PORT}`);
  });
}

module.exports = app;
