const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'lalade246';

const DATA_FILE = path.join(__dirname, 'data.json');

// Vercel gibi read-only ortamlarda sistemin çökmemesi için RAM üzerinde geçici bellek tutucu
let memoryData = { links: [], messages: [] };

function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    return memoryData;
  }
  try {
    const content = fs.readFileSync(DATA_FILE, 'utf8');
    memoryData = JSON.parse(content);
    return memoryData;
  } catch (e) {
    return memoryData;
  }
}

function saveData(data) {
  memoryData = data;
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.log("Not: Canlı ortamda (Vercel) dosya sistemine yazma kısıtlı olduğu için veriler RAM üzerinde işlendi.");
  }
}

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

function generateCode() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// API Routes
app.post('/api/login', (req, res) => {
  const { password } = req.body || {};
  if (String(password) === String(ADMIN_PASSWORD)) {
    return res.json({ ok: true });
  }
  return res.status(401).json({ error: 'Şifre yanlış!' });
});

app.get('/api/links', (req, res) => {
  const data = loadData();
  res.json(data.links || []);
});

app.post('/api/links', (req, res) => {
  try {
    const data = loadData();
    if (!data.links) data.links = [];
    if (!data.messages) data.messages = [];

    let code = generateCode();
    while (data.links.some(l => l.code === code)) {
      code = generateCode();
    }
    const newLink = { code, created_at: new Date().toLocaleString('tr-TR') };
    data.links.unshift(newLink);
    saveData(data);
    res.json({ ok: true, code, url: `/m/${code}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// --- EKLENEN SİLME ENDPOİNT'İ ---
app.delete('/api/links/:code', (req, res) => {
  try {
    const { code } = req.params;
    const data = loadData();
    
    if (!data.links) data.links = [];
    
    // Seçilen linki diziden çıkarıyoruz
    data.links = data.links.filter(l => l.code !== code);
    
    saveData(data);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Link silinirken hata oluştu' });
  }
});

app.get('/api/messages', (req, res) => {
  const data = loadData();
  res.json(data.messages || []);
});

app.post('/api/messages/:code', (req, res) => {
  try {
    const { code } = req.params;
    const { message } = req.body || {};
    const data = loadData();

    if (!data.links) data.links = [];
    if (!data.messages) data.messages = [];

    const linkExists = data.links.some(l => l.code === code);
    if (!linkExists) {
      return res.status(404).json({ error: 'Bu link bulunamadı veya silinmiş!' });
    }

    const msgText = String(message || '').trim();
    if (!msgText) {
      return res.status(400).json({ error: 'Mesaj boş olamaz!' });
    }

    const newMsg = {
      id: Date.now(),
      code,
      message: msgText,
      created_at: new Date().toLocaleString('tr-TR')
    };

    data.messages.unshift(newMsg);
    saveData(data);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.get('/m/:code', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'message.html'));
});

app.listen(PORT, () => {
  console.log('\n========================================');
  console.log(` SİTE AKTİF: http://localhost:${PORT}`);
  console.log(` ADMIN ŞİFRESİ: lalade246`);
  console.log('========================================\n');
});