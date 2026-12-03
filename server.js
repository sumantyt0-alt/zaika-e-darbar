const fs = require('fs'), path = require('path');
const express = require('express'), QRCode = require('qrcode');
const { Server } = require('socket.io');

// simple .env loader
if (fs.existsSync('.env')) {
  fs.readFileSync('.env', 'utf8').split('\n').forEach(l => {
    const m = l.match(/^([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim();
  });
}

const E = process.env, PORT = E.PORT || 3000, BASE = E.BASE_URL || `http://localhost:${PORT}`, ADMIN = E.ADMIN_PASS || 'admin123';
const app = express(), http = require('http').createServer(app), io = new Server(http);
app.use(express.json());
app.use(express.static('public'));

const DB_FILE = 'db.json';
let db = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE)) : {
  menu: [
    // --- STARTERS (1 to 4) ---
    { id: 1, name: 'Tandoori Paneer Tikka', price: 240, cat: 'Starters', stock: true, img: '/images/Paneer-tikka.jpg' },
    { id: 2, name: 'Crispy Veg Spring Rolls', price: 180, cat: 'Starters', stock: true, img: '/images/Spring-Roll-Recipe.jpg' },
    { id: 3, name: 'Hara Bhara Kabab (6 Pcs)', price: 190, cat: 'Starters', stock: true, img: '/images/hara-bhara-kabab.jpg' },
    { id: 4, name: 'Chilli Paneer Dry', price: 230, cat: 'Starters', stock: true, img: '/images/veg-chilli-paneer.jpg' },

    // --- MAIN COURSE (5 to 11) ---
    { id: 5, name: 'Shahi Paneer Butter Masala', price: 260, cat: 'Main', stock: true, img: '/images/shahi-paneer-masala.jpg' },
    { id: 6, name: 'Punjabi Dal Makhani', price: 220, cat: 'Main', stock: true, img: '/images/Punjabi-dal-makhani.jpg' },
    { id: 7, name: 'Kadai Paneer Special', price: 250, cat: 'Main', stock: true, img: '/images/kadai-paneer-special.jpg' },
    { id: 8, name: 'Malai Kofta Curry', price: 270, cat: 'Main', stock: true, img: '/images/malai-kofta-curry.jpg' },
    { id: 9, name: 'Mix Veg Handi', price: 210, cat: 'Main', stock: true, img: '/images/mix-veg-handi.jpg' },
    { id: 10, name: 'Chana Masala Pindi', price: 190, cat: 'Main', stock: true, img: '/images/chana-masala-pindi.jpg' },
    { id: 11, name: 'Subz Dum Handi Biryani', price: 280, cat: 'Main', stock: true, img: '/images/handi-biryani.jpg' },

    // --- TANDOORI BREADS (12 to 15) ---
    { id: 12, name: 'Butter Garlic Naan', price: 65, cat: 'Breads', stock: true, img: '/images/butter-garlic-naan.jpg' },
    { id: 13, name: 'Plain Tandoori Butter Roti', price: 30, cat: 'Breads', stock: true, img: '/images/plain-tandoori-butter-roti.jpg' },
    { id: 14, name: 'Lachha Paratha', price: 55, cat: 'Breads', stock: true, img: '/images/lachha-paratha.jpg' },
    { id: 15, name: 'Amritsari Aloo Kulcha', price: 85, cat: 'Breads', stock: true, img: '/images/amritsari-aloo-kulcha.jpg' },

    // --- DRINKS & DESSERTS (16 to 20) ---
    { id: 16, name: 'Kulhad Masala Chai', price: 40, cat: 'Drinks', stock: true, img: '/images/kulhad-masala-chai.jpg' },
    { id: 17, name: 'Punjabi Sweet Lassi', price: 90, cat: 'Drinks', stock: true, img: '/images/punjabi-sweet-lassi.jpg' },
    { id: 18, name: 'Fresh Mint Mojito', price: 110, cat: 'Drinks', stock: true, img: '/images/fresh-mint-mojito.jpg' },
    { id: 19, name: 'Hot Gulab Jamun (2 Pcs)', price: 80, cat: 'Dessert', stock: true, img: '/images/hot-gulab-jamun.jpg' },
    { id: 20, name: 'Shahi Rasmalai (2 Pcs)', price: 120, cat: 'Dessert', stock: true, img: '/images/shahi-rasmalai.jpg' }
  ],
  orders: [], reviews: [], seq: 100
};

const save = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 1));
const auth = (req, res, next) => req.headers['x-admin'] === ADMIN ? next() : res.status(401).json({ error: 'unauthorized' });
const live = () => db.orders.filter(o => o.status !== 'paid_done');

async function whatsapp(text) {
  if (!E.WA_TOKEN || !E.WA_PHONE_ID || !E.WA_OWNER_NUMBER) return console.log('[WA skipped]', text);
  try {
    await fetch(`https://facebook.com{E.WA_PHONE_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${E.WA_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: E.WA_OWNER_NUMBER, type: 'text', text: { body: text } })
    });
  } catch (e) { console.error('WA error', e.message); }
}

// ---- public (customer) ----
app.get('/t/:table', (_, res) => res.sendFile(path.join(__dirname, 'public/menu.html')));
app.get('/api/config', (_, res) => res.json({ google: E.GOOGLE_REVIEW_URL || '#', wifi: { name: E.WIFI_NAME, pass: E.WIFI_PASS } }));
app.get('/api/menu', (_, res) => res.json(db.menu));
app.post('/api/orders', (req, res) => {
  const { table, items, payMode } = req.body;
  if (!table || !items?.length) return res.status(400).json({ error: 'empty' });
  let total = 0; const lines = [];
  for (const i of items) {
    const m = db.menu.find(x => x.id === i.id);
    if (!m || !m.stock) return res.status(400).json({ error: `${m?.name || 'Item'} unavailable` });
    lines.push({ id: m.id, name: m.name, price: m.price, qty: i.qty });
    total += m.price * i.qty;
  }
  const o = { id: ++db.seq, table, items: lines, total, payMode: payMode || 'cash', status: 'new', paid: false, eta: 15 + lines.length * 2, time: Date.now() };
  db.orders.push(o); save(); io.emit('orders', live());
  whatsapp(`🆕 Order #${o.id} Table ${table}\n${lines.map(l => `${l.qty}x ${l.name}`).join(', ')}\nTotal ₹${total} (${o.payMode})`);
  res.json(o);
});
app.get('/api/orders/:id', (req, res) => { const o = db.orders.find(x => x.id == req.params.id); o ? res.json(o) : res.sendStatus(404); });
app.get('/api/table/:t/bill', (req, res) => {
  const os = db.orders.filter(o => o.table == req.params.t && !o.paid);
  res.json({ orders: os, total: os.reduce((s, o) => s + o.total, 0) });
});
app.post('/api/call', (req, res) => { io.emit('call', { table: req.body.table, type: req.body.type, time: Date.now() }); res.json({ ok: true }); });
app.post('/api/pay', (req, res) => {
  db.orders.filter(o => o.table == req.body.table && !o.paid).forEach(o => o.paid = true);
  save(); io.emit('orders', live()); res.json({ ok: true });
});
app.post('/api/reviews', (req, res) => { db.reviews.push({ ...req.body, time: Date.now() }); save(); res.json({ ok: true }); });

// ---- kitchen / admin ----
app.get('/api/orders', auth, (_, res) => res.json(live()));
app.patch('/api/orders/:id', auth, (req, res) => {
  const o = db.orders.find(x => x.id == req.params.id);
  if (!o) return res.sendStatus(404);
  Object.assign(o, { status: req.body.status }); save(); io.emit('orders', live()); io.emit('status', o); res.json(o);
});
app.post('/api/menu', auth, (req, res) => { const m = { id: Date.now(), stock: true, ...req.body }; db.menu.push(m); save(); res.json(m); });
app.patch('/api/menu/:id', auth, (req, res) => { const m = db.menu.find(x => x.id == req.params.id); Object.assign(m, req.body); save(); res.json(m); });
app.delete('/api/menu/:id', auth, (req, res) => { db.menu = db.menu.filter(x => x.id != req.params.id); save(); res.json({ ok: true }); });
app.get('/api/stats', auth, (_, res) => {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const t = db.orders.filter(o => o.time >= d);
  res.json({ orders: t.length, sales: t.reduce((s, o) => s + o.total, 0), reviews: db.reviews.slice(-10) });
});
app.get('/api/qr/:table', async (req, res) => { res.type('png'); res.send(await QRCode.toBuffer(`${BASE}/t/${req.params.table}`, { width: 400, margin: 2 })); });

io.on('connection', s => s.emit('orders', live()));
http.listen(PORT, () => console.log(`Running → ${BASE}\nAdmin: ${BASE}/admin.html | Kitchen: ${BASE}/kitchen.html | Counter: ${BASE}/counter.html`));
