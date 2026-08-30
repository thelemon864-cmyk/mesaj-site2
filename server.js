const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const DB_FILE = path.join(__dirname, 'db.json');

// Veritabanı dosyasını okuma fonksiyonu
function readData() {
  if (!fs.existsSync(DB_FILE)) {
    const defaultData = { links: [], messages: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(defaultData, null, 2));
    return defaultData;
  }
  try {
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (e) {
    return { links: [], messages: [] };
  }
}

// Veritabanı dosyasına yazma fonksiyonu
function saveData(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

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
  const db = readData();
  res.json(db.links);
});

// 3. YENİ LİNK OLUŞTUR
app.post('/api/links/create', (req, res) => {
  const db = readData();
  const code = Math.random().toString(36).substring(2, 8);
  const newLink = { code, created_at: new Date().toLocaleString('tr-TR') };
  db.links.push(newLink);
  saveData(db);
  res.json(newLink);
});

// 4. LİNK SİL
app.delete('/api/links/:code', (req, res) => {
  const { code } = req.params;
  const db = readData();
  db.links = db.links.filter(l => l.code !== code);
  saveData(db);
  res.json({ success: true });
});

// 5. MESAJLARI GETİR
app.get('/api/messages', (req, res) => {
  const db = readData();
  res.json(db.messages);
});

// 6. MESAJ GÖNDER (/m/:code)
app.post('/api/messages/:code', (req, res) => {
  const { code } = req.params;
  const { message } = req.body;
  
  if (!message) {
    return res.status(400).json({ error: 'Mesaj boş olamaz' });
  }

  const db = readData();
  const newMsg = {
    code,
    message,
    created_at: new Date().toLocaleString('tr-TR')
  };
  db.messages.push(newMsg);
  saveData(db);
  res.json({ success: true });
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