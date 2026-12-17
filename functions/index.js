// Telefona bildirim: yeni sohbet mesajı ve çekiliş yapılınca, uygulama kapalıyken bile.
// Kişilerin bildirim anahtarları pushreg/<kimlik> kaydında durur (yalnızca kişinin kendisi ve bu sunucu kodu görür).
const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");

initializeApp();
const db = getFirestore();
const SITE = "https://dogashn00-svg.github.io/yilbasi-cekilisi-by-Doga/";
const ICON = SITE + "icons/icon-192.png";

const clip = (s, n) => String(s || "").slice(0, n);

// verilen kişilerin telefonlarına gönder; geçersiz anahtarları temizle.
// Bildirimi en az bir telefonuna gidebilen kişilerin kimliklerini döndürür (mesajda ✓✓ "ulaştı" için).
async function sendTo(regs, title, body, hash) {
  const tokens = [], ok = new Set();
  for (const r of regs) for (const t of r.tokens || []) tokens.push({ uid: r.id, t });
  if (!tokens.length) return ok;
  for (let i = 0; i < tokens.length; i += 500) {
    const part = tokens.slice(i, i + 500);
    const res = await getMessaging().sendEachForMulticast({
      tokens: part.map((x) => x.t),
      notification: { title: clip(title, 80), body: clip(body, 160) },
      webpush: { notification: { icon: ICON, badge: ICON }, fcmOptions: { link: SITE + (hash || "") } },
    });
    await Promise.all(res.responses.map((r, k) => {
      if (r.success) ok.add(part[k].uid);
      const code = r.error && r.error.code;
      if (code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token")
        return db.doc("pushreg/" + part[k].uid).update({ tokens: FieldValue.arrayRemove(part[k].t) }).catch(() => {});
      return null;
    }));
  }
  return ok;
}
// okundu kaydı: "ulaştı" (d) bilgisini yalnızca ileri götür
async function markDelivered(path, at) {
  if (!Number.isFinite(at)) return;
  const ref = db.doc(path);
  await db.runTransaction(async (tx) => {
    const cur = await tx.get(ref);
    if (((cur.exists && cur.data().d) || 0) < at) tx.set(ref, { d: at }, { merge: true });
  }).catch(() => {});
}
async function regsOf(uids) {
  if (!uids.length) return [];
  const snaps = await db.getAll(...uids.map((u) => db.doc("pushreg/" + u)));
  return snaps.filter((s) => s.exists).map((s) => ({ id: s.id, ...s.data() }));
}
async function membersOf(gid) {
  const g = await db.doc("groups/" + gid).get();
  const kicked = (g.exists && Array.isArray(g.data().kicked)) ? g.data().kicked : [];
  const ps = await db.collection("players").where("groups", "array-contains", gid).get();
  return { group: g.exists ? g.data() : null, ids: ps.docs.map((d) => d.id).filter((id) => !kicked.includes(id)) };
}

// grup sohbeti: gönderen hariç gruptaki herkese
exports.grupMesaji = onDocumentCreated("gchat/{gid}/m/{mid}", async (ev) => {
  const m = ev.data && ev.data.data();
  if (!m) return;
  const { group, ids } = await membersOf(ev.params.gid);
  if (!group || group.status === "deleted") return;
  const to = ids.filter((id) => id !== m.uid);
  const ok = await sendTo(await regsOf(to), `${clip(group.title || "Grup", 40)} · ${clip(m.name || "Biri", 30)}`, m.text, "#sohbetler");
  await Promise.all([...ok].map((uid) => markDelivered(`gchat/${ev.params.gid}/r/${uid}`, m.at)));
});

// gizli elf adı: sitedeki ile aynı şekilde sohbet anahtarından türetilir
const ELF_A = ["Pırpır","Zıpzıp","Fıstık","Tarçın","Kıpır","Şekerpare","Bıcır","Pofuduk","Fındık","Mırmır","Cicili","Tontiş","Gıdı","Lokum","Zencefil","Pıtırcık","Kurabiye","Tıngır","Fışfış","Badem","Zırzır","Mıncık","Pışpış","Cıvıl"];
const ELF_B = ["Çandırbaş","Kulakoğlu","Şıngırdak","Sivriburun","Zilpaça","Pamukayak","Kozalakgil","Tarçıncan","Kardanbıyık","Fişekoğlu","Zurnazade","Çamsakızı","Şekerkamış","Ladinbacak","Tıngırdak","Hoplazıpla","Ponponcuk","Kestanegöz","Mantarşapka","Buzbacak"];
const elfName = (tid) => { const h = (i) => parseInt(String(tid).slice(i, i + 4), 16) || 0; return `${ELF_A[h(0) % ELF_A.length]} ${ELF_B[h(4) % ELF_B.length]}`; };

// gizli elf sohbeti: karşı taraftaki tek kişiye; gönderenin adı hiç kullanılmaz
exports.gizliMesaj = onDocumentCreated("gizli/{tid}/m/{mid}", async (ev) => {
  const m = ev.data && ev.data.data();
  if (!m || (m.from !== "s" && m.from !== "r")) return;
  // Noel Baba yazdıysa alıcı "r" rolündeki kişi; alıcı yazdıysa Noel Baba ("s")
  const role = m.from === "s" ? "r" : "s";
  const q = await db.collection("pushreg").where(role, "array-contains", ev.params.tid).limit(3).get();
  const regs = q.docs.map((d) => ({ id: d.id, ...d.data() }));
  const title = m.from === "s" ? `🧝 ${elfName(ev.params.tid)} yazdı` : "🎁 Hediye alacağın kişi cevap verdi";
  const ok = await sendTo(regs, title, m.text, "#sohbetler");
  if (ok.size) await markDelivered(`gizli/${ev.params.tid}/r/${role}`, m.at);
});

// çekiliş yapıldı / yeniden yapıldı: gruptaki herkese
exports.cekilis = onDocumentUpdated("groups/{gid}", async (ev) => {
  const a = ev.data.before.data() || {}, b = ev.data.after.data() || {};
  if (b.status !== "drawn") return;
  const first = a.status !== "drawn", again = a.status === "drawn" && a.drawnAt !== b.drawnAt;
  if (!first && !again) return;
  const ids = Object.keys(b.assign || {});
  const title = clip(b.title || "Yılbaşı çekilişi", 60);
  await sendTo(await regsOf(ids), first ? `🎁 ${title}: çekiliş yapıldı!` : `🔄 ${title}: çekiliş yenilendi`,
    first ? "Sana kimin çıktığını görmek için dokun." : "Biri gruptan ayrıldı; sana çıkan kişi değişmiş olabilir.", "");
});
