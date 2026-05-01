const { WebSocketServer } = require('ws');
const { SerialPort } = require('serialport');
const http = require('http');
const fs = require('fs');
const path = require('path');

// ── Arduino серийн порт ──────────────────────────────
// Windows: 'COM3' гэх мэт, Mac/Linux: '/dev/ttyUSB0' эсвэл '/dev/ttyACM0'
const SERIAL_PORT = process.platform === 'win32' ? 'COM3' : '/dev/ttyACM0';

const arduino = new SerialPort({
  path: SERIAL_PORT,
  baudRate: 9600,
  autoOpen: false,
});

arduino.open((err) => {
  if (err) {
    console.warn('⚠️  Arduino холбогдсонгүй:', err.message);
    console.warn('   Сервер ажиллана — Arduino байхгүйгээр тест хийж болно.');
  } else {
    console.log('✅  Arduino холбогдлоо:', SERIAL_PORT);
  }
});

arduino.on('data', (data) => {
  console.log('Arduino:', data.toString().trim());
});

// ── Дохионыг Arduino командт хөрвүүлэх ─────────────
const GESTURE_MAP = {
  'One Finger':    '1',   // 1-р гэрэл асаах
  'Two Fingers':   '2',   // 1-р гэрэл унтраах
  'Three Fingers': '3',   // 2-р гэрэл асаах
  'Open Palm':     '0',   // бүгд унтраах
  'Pinch':         'p',   // бүгд асаах
  'Fist':          '0',   // бүгд унтраах
};

function sendToArduino(cmd) {
  if (!arduino.isOpen) {
    console.log('[Симуляц] Arduino команд:', cmd);
    return;
  }
  arduino.write(cmd, (err) => {
    if (err) console.error('Serial алдаа:', err.message);
  });
}

// ── HTTP сервер (frontend файл өгнө) ─────────────────
const httpServer = http.createServer((req, res) => {
  const filePath = path.join(__dirname, 'public',
    req.url === '/' ? 'index.html' : req.url);
  const ext = path.extname(filePath);
  const mime = {
    '.html': 'text/html',
    '.js':   'application/javascript',
    '.css':  'text/css',
  };

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': mime[ext] || 'text/plain' });
    res.end(data);
  });
});

// ── WebSocket сервер ──────────────────────────────────
const wss = new WebSocketServer({ server: httpServer });

let lastGesture = '';
let lastSentAt = 0;
const DEBOUNCE_MS = 1200; // 1.2 секундэд нэг удаа илгээнэ

wss.on('connection', (ws) => {
  console.log('🌐  Браузер холбогдлоо');

  ws.on('message', (raw) => {
    const data = JSON.parse(raw);

    if (data.type === 'gesture') {
      const gesture = data.gesture;
      const now = Date.now();

      // Давтагдах дохио болон хэт хурдан дохиог шүүх
      if (gesture === lastGesture && now - lastSentAt < DEBOUNCE_MS) return;
      if (!GESTURE_MAP[gesture]) return;

      lastGesture = gesture;
      lastSentAt = now;

      const cmd = GESTURE_MAP[gesture];
      console.log(`✋  Дохио: "${gesture}" → '${cmd}'`);
      sendToArduino(cmd);

      // Браузерт баталгаа илгээх
      ws.send(JSON.stringify({
        type: 'ack',
        gesture,
        cmd,
        time: new Date().toLocaleTimeString('mn-MN'),
      }));
    }
  });

  ws.on('close', () => console.log('🔌  Браузер саллаа'));
});

httpServer.listen(3000, () => {
  console.log('🚀  Сервер асаалттай: http://localhost:3000');
});