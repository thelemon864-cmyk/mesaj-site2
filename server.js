const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const ADMIN_PASS = 'lalade246';

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

// Zaman aşımlı güvenli Redis isteği (Max 2000ms bekler, kilitlenmeyi önler)
async function redis(command, key, value = null) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2000);

  try {
    let url = `${UPSTASH_URL}/${command}/${key}`;
    let options = {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
      signal: controller.signal
    };

    if (command === 'SET' && value !== null) {
      options.method = 'POST';
      options.body = typeof value === 'object' ? JSON.stringify(value) : value;
    }

    const res = await fetch(url, options);
    clearTimeout(timeoutId);
    const data = await res.json();
    return data.result;
  } catch (e) {
    clearTimeout(timeoutId);
    console.error("Redis İşlem Zaman Aşımı/Hata:", e.name);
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
  try {
    const data = await redis('GET', 'app_links');
    if (data) {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data;
      return res.json(parsed);
    }
  } catch (e) {}
  res.json([]);
});

// 3. YENİ LİNK OLUŞTUR
app.post('/api/links/create', async (req, res) => {
  const code = Math.random().toString(36).substring(2, 8);
  const newLink = { code, created_at: new Date().toLocaleString('tr-TR') };

  try {
    const data = await redis('GET', 'app_links');
    let links = [];
    if (data) {
      links = typeof data === 'string' ? JSON.parse(data) : data;
    }
    links.push(newLink);
    
    // Arka planda Redis'e kaydet (bekletme yapmadan yanıt dön)
    redis('SET', 'app_links', JSON.stringify(links));
  } catch (e) {
    console.error("Link oluşturma Redis hatası", e);
  }

  // Butonun kilitlenmemesi için anında yanıt veriyoruz
  return res.json(newLink);
});

// 4. LİNK SİL
app.delete('/api/links/:code', async (req, res) => {
  const { code } = req.params;
  try {
    const data = await redis('GET', 'app_links');
    let links = [];
    if (data) {
      links = typeof data === 'string' ? JSON.parse(data) : data;
    }
    links = links.filter(l => l.code !== code);
    redis('SET', 'app_links', JSON.stringify(links));
  } catch (e) {}
  
  res.json({ success: true });
});

// 5. MESAJLARI GETİR
app.get('/api/messages', async (req, res) => {
  try {
    const data = await redis('GET', 'app_messages');
    if (data) {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data;
      return res.json(parsed);
    }
  } catch (e) {}
  res.json([]);
});

// 6. MESAJ GÖNDER (/m/:code)
app.post('/api/messages/:code', async (req, res) => {
  const { code } = req.params;
  const { message } = req.body;
  
  if (!message) {
    return res.status(400).json({ error: 'Mesaj boş olamaz' });
  }

  const newMsg = {
    code,
    message,
    created_at: new Date().toLocaleString('tr-TR')
  };

  try {
    const data = await redis('GET', 'app_messages');
    let messages = [];
    if (data) {
      messages = typeof data === 'string' ? JSON.parse(data) : data;
    }
    messages.push(newMsg);
    redis('SET', 'app_messages', JSON.stringify(messages));
  } catch (e) {}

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