// Package yang di gunakan﻿
import pkg from 'whatsapp-web.js';
const { Client, LocalAuth, MessageMedia } = pkg;
import fetch from 'node-fetch';
import qrcode from 'qrcode-terminal';
import fs from 'fs';
import yaml from 'js-yaml';
import cron from 'node-cron'; // Import pustaka node-cron
import { fileURLToPath } from 'url';
import path from 'path';

// Setup path absolut
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const COMMANDS_FILE = path.resolve(__dirname, './commands.yaml');


// Load commands.yaml
//let commands = [];
//try {
//  const file = fs.readFileSync('./commands.yaml', 'utf8');
//  commands = yaml.load(file);
//  console.log(`✅ Loaded ${commands.length} commands from commands.yaml`);
//} catch (e) {
//  console.error('❌ Gagal membaca commands.yaml:', e);
//  process.exit(1);
//}

let commands = [];
function loadCommands() {
  try {
    const file = fs.readFileSync(COMMANDS_FILE, 'utf8');
    const parsed = yaml.load(file);
    commands = Array.isArray(parsed) ? parsed : [];
    console.log(`✅ Loaded ${commands.length} commands from commands.yaml`);
  } catch (e) {
    console.error('❌ Gagal membaca commands.yaml:', e);
  }
}

loadCommands();

// Watch file agar auto reload saat diubah
fs.watchFile(COMMANDS_FILE, { interval: 1000 }, () => {
  console.log('♻️  Detected changes in commands.yaml, reloading...');
  loadCommands();
});

﻿// Membuat Client Baru﻿
const client = new Client({
  authStrategy: new LocalAuth({
    dataPath: '/usr/src/app/.wwebjs_auth'
  }),
  puppeteer: {
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-extensions",
      "--disable-gpu",
    ]
  }
});


﻿//Proses Masuk whatsappjs menggunakan qrcode yang akan di kirim oleh whatsapp-web.js﻿
client﻿.﻿on﻿(﻿'qr'﻿,﻿ ﻿(﻿qr﻿)﻿ ﻿=>﻿ ﻿{﻿
    qrcode﻿.﻿generate﻿(﻿qr﻿,﻿ ﻿{﻿small﻿:﻿ ﻿true﻿}﻿)﻿;﻿
﻿}﻿)﻿;﻿

﻿//Proses Dimana Whatsapp-web.js Siap digunakan﻿
client﻿.﻿on﻿(﻿'ready'﻿,﻿ ﻿(﻿)﻿ ﻿=>﻿ ﻿{﻿
    console﻿.﻿log﻿(﻿'Udah Siap!'﻿)﻿;﻿
﻿}﻿)﻿;﻿

//message
//client﻿.﻿on﻿(﻿'message'﻿,﻿ ﻿async﻿ ﻿message﻿ ﻿=>﻿ ﻿{﻿
//    console.log(`📩 Message from ${msg.from}: ${msg.body}`);
    ﻿//Mengecek Pesan yang masuk sama dengan halo jika benar balas dengan Haii!!﻿
//    ﻿if﻿(﻿message﻿.﻿body ﻿===﻿ ﻿'!ping'﻿)﻿ ﻿{﻿
        ﻿// Membalas Pesan﻿
//        message﻿.﻿reply﻿(﻿'pong'﻿)﻿
//    ﻿}﻿
﻿//}﻿)﻿

// Handler pesan masuk
client.on('message', async message => {
  console.log(`📩 Message from ${message.from}: ${message.body}`);

  // Cari command yang cocok di YAML
  const cmd = commands.find(c => c.command === message.body);
  if (!cmd) return; // kalau tidak cocok, abaikan

  try {
    // Balasan teks
    if (cmd.text) {
      await message.reply(cmd.text);
      console.log(`💬 Replied with text: ${cmd.text}`);
    }

    // Balasan gambar
    else if (cmd.imageUrl) {
      const response = await fetch(cmd.imageUrl);
      if (!response.ok) throw new Error('Gagal ambil gambar');

      const buffer = await response.arrayBuffer();
      const base64 = Buffer.from(buffer).toString('base64');
      const media = new MessageMedia('image/png', base64, 'image.png');

      await client.sendMessage(message.from, media, { caption: cmd.caption || '' });
      console.log(`🖼️ Sent image for command ${cmd.command}`);
    }

    else if (cmd.imagePath) {
      if (!fs.existsSync(cmd.imagePath)) {
        await message.reply(`❌ File tidak ditemukan: ${cmd.imagePath}`);
        console.error(`❌ File not found: ${cmd.imagePath}`);
        return;
      }

      const fileBuffer = fs.readFileSync(cmd.imagePath);
      const base64 = fileBuffer.toString('base64');
      const fileName = cmd.imagePath.split('/').pop();
      const media = new MessageMedia('image/png', base64, fileName);

      await client.sendMessage(message.from, media, { caption: cmd.caption || '' });
      console.log(`🖼️ Sent local image for command ${cmd.command}`);
    }

  } catch (err) {
    console.error(`❌ Error handling command ${cmd.command}:`, err);
    await message.reply('Terjadi kesalahan saat memproses perintah 😢');
  }
});


﻿//Proses Dimana klient disconnect dari Whatsapp-web﻿
client﻿.﻿on﻿(﻿'disconnected'﻿,﻿ ﻿(﻿reason﻿)﻿ ﻿=>﻿ ﻿{﻿
    console﻿.﻿log﻿(﻿'disconnect Whatsapp-bot'﻿,﻿ reason﻿)﻿;﻿
﻿}﻿)﻿;﻿

client﻿.﻿initialize﻿(﻿)﻿;
