import pkg from 'whatsapp-web.js';
const { Client, LocalAuth, MessageMedia } = pkg;
import fetch from 'node-fetch';
import qrcode from 'qrcode-terminal';
import fs from 'fs';
import cron from 'node-cron';
import yaml from 'js-yaml';

const TARGET_GROUP_ID = '120363048169366360@g.us';

// 🔹 Load commands.yaml
let commands = [];
try {
  const file = fs.readFileSync('./commands.yaml', 'utf8');
  commands = yaml.load(file);
  console.log(`✅ Loaded ${commands.length} commands from commands.yaml`);
} catch (e) {
  console.error('❌ Gagal membaca commands.yaml:', e);
  process.exit(1);
}

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: '/usr/src/app/.wwebjs_auth' }),
  puppeteer: {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-extensions", "--disable-gpu"]
  }
});

client.on('qr', qr => {
  console.log('📱 Scan QR Code untuk login WhatsApp Web:\n');
  qrcode.generate(qr, { small: true });
});

async function runScreenshotService(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    console.error('❌ Gagal menjalankan service screenshot:', err);
    throw err;
  }
}

async function sendImageFromCommand(commandData, chatId) {
  try {
    if (commandData.serviceUrl) await runScreenshotService(commandData.serviceUrl);

    const response = await fetch(commandData.imageUrl);
    if (!response.ok) throw new Error('Gagal ambil gambar dari service');

    const buffer = await response.arrayBuffer();
    const base64 = Buffer.from(buffer).toString('base64');
    const media = new MessageMedia('image/png', base64, 'dashboard.png');

    const now = new Date();
    const options = { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false };
    const timeString = new Intl.DateTimeFormat('id-ID', options).format(now);
    const caption = `${commandData.caption} — ${timeString} WIB`;

    await client.sendMessage(chatId, media, { caption });
    console.log(`✅ ${commandData.command} terkirim ke ${chatId}`);
  } catch (err) {
    console.error(`❌ Error kirim gambar untuk ${commandData.command}:`, err);
    await client.sendMessage(chatId, `Gagal kirim gambar untuk ${commandData.command} 😢`);
  }
}

client.on('ready', () => {
  console.log('✅ WhatsApp client siap!');

  // Jadwalkan kirim otomatis tiap 2 jam untuk command pertama (biasanya uptime)
  const autoCommand = commands.find(c => c.command === '!uptime');
  if (autoCommand) {
    cron.schedule('0 */2 * * *', () => sendImageFromCommand(autoCommand, TARGET_GROUP_ID), {
      scheduled: true,
      timezone: "Asia/Jakarta"
    });
    console.log('⏰ Scheduler aktif tiap 2 jam untuk Uptime Kuma.');
  }
});

client.on('message', async msg => {
  console.log(`📩 ${msg.from}: ${msg.body}`);

  if (msg.body === '!ping') return msg.reply('pong 🏓');

  // Stiker masih bisa hardcoded
  if (msg.body === '!odin' || msg.body === '!intan') {
    const name = msg.body.slice(1);
    const stickerPath = `./${name}.webp`;

    try {
      const fileData = fs.readFileSync(stickerPath).toString('base64');
      const mediaSticker = new MessageMedia('image/webp', fileData, `${name}.webp`);
      await msg.reply(mediaSticker, undefined, { isSticker: true });
      console.log(`✅ Stiker ${name} terkirim!`);
    } catch {
      await msg.reply(`❌ File stiker ${stickerPath} tidak ditemukan`);
    }
    return;
  }

  // Cari command di YAML
  const commandData = commands.find(c => c.command === msg.body);
  if (!commandData) return;

  // Kalau command berupa teks biasa
  if (commandData.text) {
    await msg.reply(commandData.text);
  }
  // Kalau command berupa gambar/dashboard
  else if (commandData.imageUrl) {
    await sendImageFromCommand(commandData, msg.from);
  }
});

client.initialize();
