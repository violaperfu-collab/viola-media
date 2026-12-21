const { app, BrowserWindow, Menu } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, 'app');
const PORT = 17845; // ثابت عشان تسجيل الدخول يفضل محفوظ
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf' };

// سيرفر محلي صغير يخدم ملفات التطبيق (Firebase بيحتاج http مش file://)
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      const f = path.join(ROOT, path.normalize(p));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        res.writeHead(404); return res.end();
      }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(PORT, '127.0.0.1', () => resolve(PORT));
  });
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  await serve();
  const win = new BrowserWindow({ width: 460, height: 820, minWidth: 360, title: 'قائمة المهام', backgroundColor: '#F7EFE8', icon: require('path').join(__dirname, 'build', 'icon.png') });
  win.loadURL(`http://localhost:${PORT}/`);
});
app.on('window-all-closed', () => app.quit());
