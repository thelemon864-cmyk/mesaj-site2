const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const ADMIN_PASS = 'lalade246';

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

// Upstash REST API Çağrısı (POST yöntemi ile güvenli veri transferi)
async function redis(command, key, value = null) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    let url = `${UPSTASH_URL}/${command}/${key}`;
    let options = {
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
    console.error("Redis İşlem Hatası:", e);
    return null;
  }
}

// 1. ADMIN GİRİŞ
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASS) {
    return res.json({ success: true });
  }
  return res.status(401).json({ error: 'Hatalı şifre' });
});

// 2. LİNKLERİ GETİR
app.get('/api/links', async (req, res) => {
  const data = await redis('GET', 'app_links');
  let links = [];
  try {
    if (data) links = typeof data === 'string' ? JSON.parse(data) : data;
  } catch (e) {
    links = [];
  }
  res.json(links);
});

// 3. YENİ LİNK OLUŞTUR
app.post('/api/links/create', async (req, res) => {
  const data = await redis('GET', 'app_links');
  let links = [];
  try {
    if (data) links = typeof data === 'string' ? JSON.parse(data) : data;
  } catch (e) {
    links = [];
  }

  const code = Math.random().toString(36).substring(2, 8);
  const newLink = { code, created_at: new Date().toLocaleString('tr-TR') };
  links.push(newLink);

  await redis('SET', 'app_links', JSON.stringify(links));
  res.json(newLink);
});

// 4. LİNK SİL
app.delete('/api/links/:code', async (req, res) => {
  const { code } = req.params;
  const data = await redis('GET', 'app_links');
  let links = [];
  try {
    if (data) links = typeof data === 'string' ? JSON.parse(data) : data;
  } catch (e) {
    links = [];
  }

  links = links.filter(l => l.code !== code);
  await redis('SET', 'app_links', JSON.stringify(links));
  res.json({ success: true });
});

// 5. MESAJLARI GETİR
app.get('/api/messages', async (req, res) => {
  const data = await redis('GET', 'app_messages');
  let messages = [];
  try {
    if (data) messages = typeof data === 'string' ? JSON.parse(data) : data;
  } catch (e) {
    messages = [];
  }
  res.json(messages);
});

// 6. MESAJ GÖNDER (/m/:code)
app.post('/api/messages/:code', async (req, res) => {
  const { code } = req.params;
  const { message } = req.body;
  
  if (!message) {
    return res.status(400).json({ error: 'Mesaj boş olamaz' });
  }

  const data = await redis('GET', 'app_messages');
  let messages = [];
  try {
    if (data) messages = typeof data === 'string' ? JSON.parse(data) : data;
  } catch (e) {
    messages = [];
  }

  const newMsg = {
    code,
    message,
    created_at: new Date().toLocaleString('tr-TR')
  };
  messages.push(newMsg);

  await redis('SET', 'app_messages', JSON.stringify(messages));
  res.json({ success: true, ok: true });
});

// 7. MESAJ SAYFASI YÖNLENDİRMESİ (/m/:code)
app.get('/m/:code', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'message.html'));
});

// Local ve Vercel Port Ayarı
const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`\n========================================`);
    console.log(` SİTE AKTİF: http://localhost:${PORT}`);
    console.log(` ADMIN ŞİFRESİ: ${ADMIN_PASS}`);
    console.log(`========================================\n`);
  });
}

module.exports = app;