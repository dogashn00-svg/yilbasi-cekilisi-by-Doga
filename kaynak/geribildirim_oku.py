#!/usr/bin/env python3
"""Sitedeki "Görüş ve öneri" mesajlarını Firestore'dan okur ve listeler.

Kullanım:  python3 kaynak/geribildirim_oku.py [--json] [--sonra 2026-12-01T00:00]
Anonim bir oturum açar (kurallar okumak için giriş istiyor), players
koleksiyonundaki "geribildirim" alanlarını toplar.
"""
import json, re, sys, urllib.request, os

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = open(os.path.join(KOK, "config.js"), encoding="utf-8").read()
API = re.search(r'apiKey:\s*"([^"]+)"', cfg).group(1)
PROJ = re.search(r'projectId:\s*"([^"]+)"', cfg).group(1)


def post(url, body):
    r = urllib.request.Request(url, json.dumps(body).encode(), {"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(r, timeout=30))


def get(url, tok):
    r = urllib.request.Request(url, headers={"Authorization": "Bearer " + tok})
    return json.load(urllib.request.urlopen(r, timeout=30))


def val(v):
    if "stringValue" in v: return v["stringValue"]
    if "integerValue" in v: return int(v["integerValue"])
    if "booleanValue" in v: return v["booleanValue"]
    if "timestampValue" in v: return v["timestampValue"]
    if "arrayValue" in v: return [val(x) for x in v["arrayValue"].get("values", [])]
    if "mapValue" in v: return {k: val(x) for k, x in v["mapValue"].get("fields", {}).items()}
    return None


def main():
    sonra = ""
    if "--sonra" in sys.argv: sonra = sys.argv[sys.argv.index("--sonra") + 1]
    tok = post(f"https://identitytoolkit.googleapis.com/v1/accounts:signUp?key={API}", {"returnSecureToken": True})["idToken"]
    out, page = [], ""
    while True:
        url = f"https://firestore.googleapis.com/v1/projects/{PROJ}/databases/(default)/documents/players?pageSize=300" + (f"&pageToken={page}" if page else "")
        d = get(url, tok)
        for doc in d.get("documents", []):
            f = {k: val(v) for k, v in doc.get("fields", {}).items()}
            for m in f.get("geribildirim") or []:
                if isinstance(m, dict) and m.get("zaman", "") > sonra:
                    out.append({"kisi": f.get("name") or "(isimsiz)", "tur": m.get("tur", ""), "zaman": m.get("zaman", ""), "metin": m.get("metin", "")})
        page = d.get("nextPageToken")
        if not page: break
    out.sort(key=lambda x: x["zaman"])
    if "--json" in sys.argv:
        print(json.dumps(out, ensure_ascii=False, indent=1))
    else:
        print(f"{len(out)} mesaj")
        for m in out:
            print(f"- [{m['zaman'][:16]}] {m['tur']} · {m['kisi']}: {m['metin']}")


main()
