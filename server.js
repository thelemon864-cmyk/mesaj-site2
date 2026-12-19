const express = require('express');
const path = require('path');
const crypto = require('crypto');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const UPSTASH_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';

// Upstash REST API (En stabil JSON array yöntemi)
async function redis(commandArray) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) {
    throw new Error('Upstash ortam değişkenleri (URL/TOKEN) eksik.');
  }
  const res = await fetch(UPSTASH_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(commandArray),
    cache: 'no-store'
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function getUsers() {
  const data = await redis(['GET', 'chat_users']);
  if (!data) return [];
  return typeof data === 'string' ? JSON.parse(data) : data;
}

async function getMessages() {
  const data = await redis(['GET', 'chat_messages']);
  if (!data) return [];
  return typeof data === 'string' ? JSON.parse(data) : data;
}

// 1. KAYIT OL
app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    const cleanUser = (username || '').trim();

    if (cleanUser.length < 2) {
      return res.status(400).json({ error: 'Kullanıcı adı en az 2 karakter olmalı.' });
    }
    if (!password || password.length < 3) {
      return res.status(400).json({ error: 'Şifre en az 3 karakter olmalı.' });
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

    await redis(['SET', 'chat_users', JSON.stringify(users)]);
    return res.json({ success: true, message: 'Kayıt başarılı! Şimdi giriş yapabilirsin.' });
  } catch (err) {
    console.error('Register hatası:', err);
    return res.status(500).json({ error: 'Kayıt hatası: ' + err.message });
  }
});

// 2. GİRİŞ YAP
app.post('/api/login', async (req, res) => {
  try {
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
  } catch (err) {
    console.error('Login hatası:', err);
    return res.status(500).json({ error: 'Giriş hatası: ' + err.message });
  }
});

// 3. GRUP MESAJLARINI GETİR
app.get('/api/messages', async (req, res) => {
  try {
    const messages = await getMessages();
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: 'Mesajlar alınamadı: ' + err.message });
  }
});

// 4. GRUBA MESAJ GÖNDER
app.post('/api/messages', async (req, res) => {
  try {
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
    await redis(['SET', 'chat_messages', JSON.stringify(messages)]);
    res.json({ success: true, message: newMsg });
  } catch (err) {
    res.status(500).json({ error: 'Mesaj gönderilemedi: ' + err.message });
  }
});

// Ana sayfa yönlendirmesi
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => console.log(`Sunucu aktif: http://localhost:${PORT}`));
}

module.exports = app;

// t est
