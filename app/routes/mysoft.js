'use strict';
// Mysoft e-Belge bağlantısı: ayar (yalnız yönetici), bağlantı denemesi, gelen/giden faturaları çekme.
// Çekilen UBL XML dosyaları istemciye verilir; istemci bunları bugünkü "resmi fatura yükleme" akışına (/resmi/yukle) gönderir.
const ms = require('../lib/mysoft');

module.exports = (r, { db, web, Y }) => {
  const hataCevir = (e) => { if (e instanceof ms.MysoftHata) throw web.hata(400, e.message, 'MYSOFT'); throw e; };

  r.get('/mysoft/durum', Y, async () => {
    const a = await ms.ayarlar(db);
    return { tanimli: !!(a.client_id && a.secret_var), ortam: a.ortam, client_id: a.client_id, secret_var: a.secret_var,
      son_cekim: a.son_cekim, son_kontrol: a.son_kontrol, yeni_sayi: a.yeni_sayi };
  });

  r.post('/mysoft/ayar', Y, async (req) => {
    const b = req.body || {};
    if (b.sil) { await ms.ayarSil(db); return { tamam: true }; }
    if (b.client_id !== undefined && !String(b.client_id).trim()) throw web.hata(400, 'Client Id boş olamaz.');
    const a = await ms.ayarlar(db);
    if (!a.secret_var && !b.client_secret) throw web.hata(400, 'Client Secret girin.');
    await ms.ayarKaydet(db, { ortam: b.ortam, client_id: b.client_id, client_secret: b.client_secret });
    return { tamam: true };
  });

  r.post('/mysoft/dene', Y, async () => ms.dene(db).catch(hataCevir));

  // Gelen + giden faturaları indir (programda zaten olanlar atlanır)
  r.post('/mysoft/cek', Y, async (req) => {
    const a = await ms.ayarlar(db);
    const simdi = new Date();
    let bas = req.body?.bas ? new Date(req.body.bas) : (a.son_cekim ? new Date(new Date(a.son_cekim).getTime() - 3 * 864e5) : new Date(simdi.getTime() - 30 * 864e5));
    const bit = req.body?.bit ? new Date(req.body.bit) : simdi;
    if (Number.isNaN(bas.getTime()) || Number.isNaN(bit.getTime()) || bas > bit) throw web.hata(400, 'Tarih aralığı hatalı.');
    if (bit - bas > 93 * 864e5) bas = new Date(bit.getTime() - 93 * 864e5);
    const [gelen, giden] = await Promise.all([ms.gelenler(a, bas, bit), ms.gidenler(a, bas, bit).catch(() => [])]).catch(hataCevir);
    const bilinen = new Set((await db.query(`SELECT lower(ettn) AS e FROM resmi_faturalar WHERE ettn IS NOT NULL
      UNION SELECT lower(ettn) FROM alis_faturalari WHERE ettn IS NOT NULL AND silindi IS NULL`)).rows.map((x) => x.e));
    const indir = [...gelen.map((x) => ({ ...x, yon: 'gelen' })), ...giden.map((x) => ({ ...x, yon: 'giden' }))]
      .filter((x, i, l) => !bilinen.has(x.ettn) && l.findIndex((y) => y.ettn === x.ettn) === i).slice(0, 300);
    const dosyalar = []; const hatalar = [];
    for (const x of indir) {
      try {
        const buf = await (x.yon === 'gelen' ? ms.gelenXml(a, x.ettn) : ms.gidenXml(a, x.ettn));
        dosyalar.push({ ad: `Mysoft ${x.yon} ${x.no || x.ettn}${buf[0] === 0x50 ? '.zip' : '.xml'}`, veri: buf.toString('base64') });
      } catch (e) { hatalar.push({ dosya: x.no || x.ettn, hata: e.message }); }
    }
    await ms.yaz(db, 'mysoft_son_cekim', bit.toISOString());
    if (!hatalar.length) await ms.yaz(db, 'mysoft_yeni_sayi', 0);
    return { dosyalar, hatalar, sayilar: { gelen: gelen.length, giden: giden.length, zaten_var: gelen.length + giden.length - indir.length, indirilen: dosyalar.length },
      aralik: { bas: bas.toISOString(), bit: bit.toISOString() } };
  });
};
