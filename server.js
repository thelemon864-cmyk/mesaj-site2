const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const ADMIN_PASS = 'lalade246';

// Bellek içi yedek depo (Yedekleme için)
let fallbackLinks = [];
let fallbackMessages = [];

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

// Redis REST API Yardımcı Fonksiyonu
async function redis(command, ...args) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) {
    return null;
  }
  try {
    const res = await fetch(`${UPSTASH_URL}/${command}/${args.map(encodeURIComponent).join('/')}`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
    });
    const data = await res.json();
    return data.result;
  } catch (e) {
    console.error("Redis Hatası:", e);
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
    const data = await redis('GET', 'links');
    if (data !== null) {
      return res.json(JSON.parse(data || '[]'));
    }
  } catch (e) {}
  res.json(fallbackLinks);
});

// 3. YENİ LİNK OLUŞTUR
app.post('/api/links/create', async (req, res) => {
  try {
    const code = Math.random().toString(36).substring(2, 8);
    const newLink = { code, created_at: new Date().toLocaleString('tr-TR') };

    // Önce Redis'e yazmayı dene
    const data = await redis('GET', 'links');
    let links = data ? JSON.parse(data) : fallbackLinks;
    links.push(newLink);
    fallbackLinks = links;

    await redis('SET', 'links', JSON.stringify(links));

    return res.json(newLink);
  } catch (err) {
    return res.status(500).json({ error: 'Link oluşturma hatası' });
  }
});

// 4. LİNK SİL
app.delete('/api/links/:code', async (req, res) => {
  try {
    const { code } = req.params;
    
    const data = await redis('GET', 'links');
    let links = data ? JSON.parse(data) : fallbackLinks;

    links = links.filter(l => l.code !== code);
    fallbackLinks = links;

    await redis('SET', 'links', JSON.stringify(links));

    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Silme hatası' });
  }
});

// 5. MESAJLARI GETİR
app.get('/api/messages', async (req, res) => {
  try {
    const data = await redis('GET', 'messages');
    if (data !== null) {
      return res.json(JSON.parse(data || '[]'));
    }
  } catch (e) {}
  res.json(fallbackMessages);
});

// 6. MESAJ GÖNDER (/m/:code)
app.post('/api/messages/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const { message } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: 'Mesaj boş olamaz' });
    }

    const data = await redis('GET', 'messages');
    let messages = data ? JSON.parse(data) : fallbackMessages;

    const newMsg = {
      code,
      message,
      created_at: new Date().toLocaleString('tr-TR')
    };

    messages.push(newMsg);
    fallbackMessages = messages;

    await redis('SET', 'messages', JSON.stringify(messages));

    return res.json({ success: true, ok: true });
  } catch (err) {
    return res.status(500).json({ error: 'Mesaj hatası' });
  }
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