// Yılbaşı çekilişi: görüş ve öneri mesajlarını e-postana gönderir.
// Kurulum: script.google.com → Yeni proje → bu kodu yapıştır → Dağıt → Yeni dağıtım →
// Tür: Web uygulaması · Yürüten: Ben · Erişim: Herkes → Dağıt → izinleri onayla → web uygulaması URL'sini kopyala.
// E-posta, bu projeyi kuran Google hesabının adresine gider (adres kodda yazmaz).
function doPost(e) {
  var d = {};
  try { d = JSON.parse(e.postData.contents); } catch (err) { return ContentService.createTextOutput("hata"); }
  var metin = String(d.metin || "").slice(0, 800);
  if (metin.length < 3) return ContentService.createTextOutput("bos");
  var turler = { oneri: "öneri", deneyim: "deneyim", sorun: "sorun" };
  var tur = turler[d.tur] || String(d.tur || "mesaj").slice(0, 20);
  var ad = String(d.ad || "").slice(0, 40), grup = String(d.grup || "").slice(0, 60);
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: "🎁 Yılbaşı çekilişi: yeni " + tur,
    body: "Tür: " + tur + "\nKimden: " + (ad || "-") + "\nGrup: " + (grup || "-") + "\nZaman: " + (d.zaman || new Date().toISOString()) + "\n\n" + metin
  });
  return ContentService.createTextOutput("ok");
}
