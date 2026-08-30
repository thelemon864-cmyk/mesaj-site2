const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Bellek içi veri deposu (In-Memory Data)
let links = [];
let messages = [];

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
  res.json(links);
});

// 3. YENİ LİNK OLUŞTUR
app.post('/api/links/create', (req, res) => {
  const code = Math.random().toString(36).substring(2, 8);
  const newLink = { code, created_at: new Date().toLocaleString('tr-TR') };
  links.push(newLink);
  res.json(newLink);
});

// 4. LİNK SİL
app.delete('/api/links/:code', (req, res) => {
  const { code } = req.params;
  links = links.filter(l => l.code !== code);
  res.json({ success: true });
});

// 5. MESAJLARI GETİR
app.get('/api/messages', (req, res) => {
  res.json(messages);
});

// 6. MESAJ GÖNDER (/m/:code)
app.post('/api/messages/:code', (req, res) => {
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
  messages.push(newMsg);
  res.json({ success: true });
});

// 7. MESAJ SAYFASI YÖNLENDİRMESİ (/m/:code)
// /m/kod şeklinde girildiğinde public/message.html dosyasını açar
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