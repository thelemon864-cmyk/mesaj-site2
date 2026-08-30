const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Serverless uyumlu bellek içi depolama
global.links = global.links || [];
global.messages = global.messages || [];

const ADMIN_PASS = 'lalade246';

// 1. ADMIN GİRİŞ
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASS) {
    return res.json({ success: true });
  }
  return res.status(401).json({ error: 'Hatalı şifre' });
});

// 2. LİNKLERİ GETİR
app.get('/api/links', (req, res) => {
  res.json(global.links);
});

// 3. YENİ LİNK OLUŞTUR
app.post('/api/links/create', (req, res) => {
  try {
    const code = Math.random().toString(36).substring(2, 8);
    const newLink = { code, created_at: new Date().toLocaleString('tr-TR') };
    global.links.push(newLink);
    return res.json(newLink);
  } catch (err) {
    return res.status(500).json({ error: 'Link oluşturulamadı' });
  }
});

// 4. LİNK SİL
app.delete('/api/links/:code', (req, res) => {
  try {
    const { code } = req.params;
    global.links = global.links.filter(l => l.code !== code);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Silinemedi' });
  }
});

// 5. MESAJLARI GETİR
app.get('/api/messages', (req, res) => {
  res.json(global.messages);
});

// 6. MESAJ GÖNDER (/m/:code)
app.post('/api/messages/:code', (req, res) => {
  try {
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
    global.messages.push(newMsg);
    return res.json({ success: true, ok: true });
  } catch (err) {
    return res.status(500).json({ error: 'Mesaj gönderilemedi' });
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