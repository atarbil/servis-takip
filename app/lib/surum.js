'use strict';
// Uygulama sürümü: masaustu/SURUM + derleme (public/sw.js'teki st-vNNN). Her derlemede sw.js değiştiği için
// masaüstü uygulaması sunucudaki sürümün farklı olduğunu kendiliğinden görür ve "güncelleme hazır" der.
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '..');
function oku(adaylar) { for (const p of adaylar) { try { return fs.readFileSync(p, 'utf8'); } catch { /* */ } } return null; }

module.exports = function uygulamaSurumu() {
  const ana = (oku([path.join(APP, '..', 'masaustu', 'SURUM'), path.join(APP, 'masaustu', 'SURUM')]) || '0').trim();
  const sw = oku([path.join(APP, 'public', 'sw.js')]);
  const derleme = sw && (sw.match(/const SURUM = '(st-v\d+)'/) || [])[1];
  return derleme ? `${ana}+${derleme}` : ana; // yalnız ASCII (HTTP başlığında da kullanılır)
};
