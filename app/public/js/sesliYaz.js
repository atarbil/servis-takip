// Sesle yazma düğmesi (🎤): bir metin kutusunun sağ alt köşesine konur.
//  · Kısa dokunuş: sesle yazma açılır, konuştukça yazar; tekrar dokununca durur.
//  · Basılı tutma: tuttuğun sürece dinler, bırakınca durur (bas-konuş).
// Tarayıcının konuşma tanıma özelliği (Safari / Chrome, Türkçe) kullanılır; yoksa klavyedeki mikrofon önerilir.
import { bildir } from './ui.js';

const Tanima = window.SpeechRecognition || window.webkitSpeechRecognition;
const BASILI_MS = 350;

const MIK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

// iPhone ana ekran web uygulaması mikrofon iznini hatırlamaz (her açılışta, hatta sayfa değişince sorar).
// Bir kez bilgi ver: kısayolu Safari'de açılacak şekilde eklemek gerekir.
function standaloneUyar() {
  if (!(navigator.standalone || matchMedia('(display-mode: standalone)').matches) || !/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
  try { if (localStorage.getItem('ses-izin-bilgi')) return; localStorage.setItem('ses-izin-bilgi', '1'); } catch { return; }
  bildir('iPhone, ana ekrandan açılan uygulamalarda mikrofon iznini hatırlamıyor. Sormasın istiyorsanız kısayolu silip Safari\'de yeniden ekleyin ve "Web uygulaması olarak aç"ı kapatın; Safari\'de "aA → Web Sitesi Ayarları → Mikrofon → İzin Ver" seçin.', 'uyari', 15000);
}

// Metin kutusunu sarar ve düğmeyi ekler
export function sesliYaz(alan) {
  if (!alan || alan.dataset.sesli) return;
  alan.dataset.sesli = '1';
  const kap = document.createElement('div');
  kap.className = 'ses-kap';
  alan.before(kap); kap.append(alan);
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'ses-btn'; btn.innerHTML = MIK;
  btn.setAttribute('aria-label', 'Sesle yaz (dokun: aç/kapat, basılı tut: konuş-bırak)');
  const durum = document.createElement('span'); durum.className = 'ses-durum'; durum.hidden = true;
  kap.append(btn, durum);

  let tanima = null; let mod = null; // null | 'basili' | 'acik'
  let basZaman = 0; let basiliZamanlayici = null; let oncekiMod = null;
  let temel = ''; let kesin = ''; let sonGecici = '';

  const yaz = (gecici = '') => {
    const ek = (kesin + gecici).replace(/\s+/g, ' ').trim();
    alan.value = temel + (temel && ek && !/\s$/.test(temel) ? ' ' : '') + ek;
    alan.dispatchEvent(new Event('input', { bubbles: true }));
    alan.scrollTop = alan.scrollHeight;
  };
  const gorunum = () => {
    btn.classList.toggle('dinliyor', !!mod);
    durum.hidden = !mod;
    durum.textContent = mod === 'basili' ? 'Dinliyorum… bırakınca biter' : 'Dinliyorum… durdurmak için 🎤 dokunun';
  };
  // Tek dinleme nesnesi: her başlatmada yeniden kurulmaz (Safari'nin izni tekrar tekrar sormasını azaltır)
  let calisiyor = false; let yazma = false;
  const kur = () => {
    const t = new Tanima();
    t.lang = 'tr-TR'; t.interimResults = true; t.continuous = true; t.maxAlternatives = 1;
    t.onresult = (e) => {
      let gecici = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) kesin += r[0].transcript + ' '; else gecici += r[0].transcript;
      }
      sonGecici = gecici; yaz(gecici);
    };
    t.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { mod = null; bildir('Mikrofon izni verilmedi. Safari\'de "aA" → Web Sitesi Ayarları → Mikrofon → İzin Ver.', 'uyari', 7000); }
      else if (e.error !== 'no-speech' && e.error !== 'aborted') bildir('Ses anlaşılamadı, tekrar deneyin.', 'uyari');
    };
    t.onend = () => {
      calisiyor = false;
      // Durdurulurken kesinleşmemiş son söz de kalsın
      if (sonGecici) { kesin += sonGecici + ' '; sonGecici = ''; }
      if (yazma) yazma = false; else yaz();
      // Sesle yazma açıkken tarayıcı kendiliğinden durdurursa (sessizlik) aynı nesneyle yeniden dinle
      if (mod === 'acik' && alan.isConnected) { setTimeout(() => { if (mod === 'acik') baslat(); }, 150); return; }
      mod = null; gorunum();
    };
    return t;
  };
  const baslat = () => {
    if (calisiyor) return;
    tanima ||= kur();
    temel = alan.value; kesin = ''; sonGecici = ''; yazma = false;
    try { tanima.start(); calisiyor = true; } catch { mod = null; }
    gorunum();
  };
  const durdur = (o = {}) => { if (o.yazma === false && calisiyor) yazma = true; mod = null; gorunum(); if (calisiyor) try { tanima.stop(); } catch { /* */ } };

  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!Tanima) return;
    standaloneUyar();
    try { btn.setPointerCapture(e.pointerId); } catch { /* */ }
    oncekiMod = mod; basZaman = Date.now();
    if (!mod) { mod = 'basili'; baslat(); navigator.vibrate?.(15); }
    clearTimeout(basiliZamanlayici);
    basiliZamanlayici = setTimeout(() => { if (mod) { mod = 'basili'; gorunum(); } }, BASILI_MS);
  });
  const birak = () => {
    clearTimeout(basiliZamanlayici);
    if (!Tanima) { alan.focus(); bildir('Bu cihazda sesle yazma desteklenmiyor. Klavyedeki 🎤 tuşunu kullanabilirsiniz.', 'bilgi', 5000); return; }
    if (!basZaman) return;
    const kisa = Date.now() - basZaman < BASILI_MS; basZaman = 0;
    if (!kisa) return durdur(); // basılı tutuldu → bırakınca biter
    if (oncekiMod === 'acik') return durdur(); // açıkken dokunuldu → kapat
    mod = 'acik'; gorunum(); // kısa dokunuş → sesle yazma açık kalsın
  };
  btn.addEventListener('pointerup', birak);
  btn.addEventListener('pointercancel', () => { clearTimeout(basiliZamanlayici); basZaman = 0; if (mod === 'basili') durdur(); });
  btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (mod) durdur(); else if (Tanima) { mod = 'acik'; baslat(); } else birak(); } });

  // Pencere kapanınca dinlemeyi bırak
  alan.closest('dialog')?.addEventListener('close', () => durdur());
  const gozcu = new MutationObserver(() => { if (!alan.isConnected) { durdur(); gozcu.disconnect(); } });
  gozcu.observe(document.body, { childList: true, subtree: true });
  return { durdur };
}
