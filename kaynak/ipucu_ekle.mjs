// İpucu sayfası ekle / sil. İçerik şifrelenir; açık metin depoya girmez.
// Ekle: node kaynak/ipucu_ekle.mjs <html dosyası> <kod> <içerik.json>
//   içerik.json: {"t":"Başlık","e":"🎁","b":["1. paragraf","2. paragraf"],"alt":"üst başlık altı (isteğe bağlı)"}
// Sil:  node kaynak/ipucu_ekle.mjs <html dosyası> <kod> --sil
import { readFileSync, writeFileSync } from "node:fs";
import { webcrypto as C, randomBytes } from "node:crypto";
const [html, code, arg] = process.argv.slice(2);
if (!html || !code || !arg) { console.error("kullanım: node ipucu_ekle.mjs <html> <kod> <içerik.json|--sil>"); process.exit(1); }
const n = String(code).trim().toLocaleLowerCase("tr").replace(/\s+/g, "");
const enc = new TextEncoder(), b64 = (u) => Buffer.from(u).toString("base64");
const id = Buffer.from(await C.subtle.digest("SHA-256", enc.encode("ipucu:" + n))).toString("hex").slice(0, 16);
let src = readFileSync(html, "utf8");
const re = /\/\*KODLAR\*\/([\s\S]*?)\/\*KODLAR_SON\*\//;
const m = src.match(re); if (!m) throw new Error("KODLAR işareti bulunamadı");
const map = JSON.parse(m[1]);
if (arg === "--sil") { if (!map[id]) console.log("bu kod yok"); delete map[id]; }
else {
  const data = JSON.parse(readFileSync(arg, "utf8"));
  const salt = randomBytes(16), iv = randomBytes(12);
  const base = await C.subtle.importKey("raw", enc.encode(n), "PBKDF2", false, ["deriveKey"]);
  const key = await C.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = await C.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(data)));
  map[id] = { s: b64(salt), i: b64(iv), c: b64(new Uint8Array(ct)) };
}
src = src.replace(re, "/*KODLAR*/" + JSON.stringify(map) + "/*KODLAR_SON*/");
writeFileSync(html, src);
console.log((arg === "--sil" ? "silindi " : "eklendi ") + id + " · toplam " + Object.keys(map).length + " kod");
