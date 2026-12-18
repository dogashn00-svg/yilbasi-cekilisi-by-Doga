"""Claude sürümünden (claude-surumu.html) Firebase'li bağımsız site sürümünü üretir: ../index.html"""
import re, pathlib
src = pathlib.Path(__file__).with_name("claude-surumu.html").read_text()
out = src
def rep(a, b):
    global out
    assert out.count(a) == 1, a[:80]
    out = out.replace(a, b, 1)

out = re.sub(r'<meta name="claude:search"[^>]*>\n', '', out)
rep('const MULTI=false;', 'const MULTI=true;')
rep('const CHAT=false;', 'const CHAT=true;')
rep('const ART="https://claude.ai/artifact/CCxaHDjKzGeNE94E7GZFTH";', 'const ART=location.origin+location.pathname;')
FB = "10.14.1"
rep('</head>', f'''<script src="https://www.gstatic.com/firebasejs/{FB}/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/{FB}/firebase-auth-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/{FB}/firebase-firestore-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/{FB}/firebase-messaging-compat.js"></script>
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="icon" href="icons/icon-192.png">
<meta name="theme-color" content="#b3122e">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Çekiliş">
<script src="config.js"></script>
</head>''')
a = out.index('async function start(){')
b = out.index('start();\n}\n</script>')
out = out[:a] + r'''async function start(){
  const C=window.FIREBASE_CONFIG;
  if(!window.firebase||!C||!C.apiKey){S.err="Site henüz kurulum aşamasında. Biraz sonra tekrar dene.";render();return}
  firebase.initializeApp(C);
  const auth=firebase.auth(),fs=firebase.firestore();
  // Google girişi yok: herkes tarayıcısına bağlı isimsiz bir hesapla otomatik girer, sonra sadece adını yazar
  $("out").remove();
  const anon=()=>auth.signInAnonymously().catch(e=>{S.err=/admin-restricted|operation-not-allowed/.test(e.code||"")?"Site henüz kurulum aşamasında. Biraz sonra tekrar dene.":"Bağlanılamadı ("+(e.code||"internet bağlantını kontrol et")+"). Sayfayı yenileyip tekrar dene.";render()});
  auth.onAuthStateChanged(u=>{
    if(!u){S.db=null;anon();return}
    if(S.db)return;
    S.err="";S.db=fs;S.me=u.uid;S.gname="";
    boot(fs);
  });
}
function boot(fs){
  // çevrimiçi göstergesi: sayfayı açık tutanlar 30 sn'de bir "buradayım" der
  const ref=fs.doc("presence/"+S.me);
  const beat=()=>{if(document.visibilityState==="visible")ref.set({t:firebase.firestore.FieldValue.serverTimestamp()},{merge:true}).catch(()=>{})};
  beat();setInterval(beat,30000);document.addEventListener("visibilitychange",beat);
  addEventListener("pagehide",()=>{ref.set({t:new Date(0),mac:null,davet:null},{merge:true}).catch(()=>{})});
  // oyun puanı, oyun davetleri ve karşılıklı maç hamleleri de aynı kayda yazılır (yalnızca kişinin kendisi yazabilir)
  S.benYaz=o=>ref.set(o,{merge:true}).catch(()=>{});
  S.skorYaz=o=>S.benYaz({oyun:o});
  let pres=[];
  const calc=()=>{const now=Date.now();S.online=new Set(pres.filter(d=>{const t=d.data({serverTimestamps:"estimate"}).t;return t&&t.toMillis&&now-t.toMillis()<75000}).map(d=>d.id));
    S.pres={};for(const d of pres)S.pres[d.id]=d.data();renderSide();oyunNet()};
  fs.collection("presence").onSnapshot(s=>{pres=s.docs;calc()},()=>{});setInterval(calc,30000);
  let lastGs="";
  fs.collection("players").onSnapshot(s=>{
    S.players=s.docs.map(d=>{const r=d.data();return{id:d.id,name:String(r.name||""),groups:Array.isArray(r.groups)?r.groups.map(String):[],wish:r.wish&&typeof r.wish==="object"?r.wish:null,raw:r}}).sort((a,b)=>a.name.localeCompare(b.name,"tr"));
    const gs=JSON.stringify(meP()?.groups||[]);if(gs!==lastGs){lastGs=gs;loadMyGroups()}
    render()},()=>{});
  S.code=undefined;route();
}
''' + out[b:]
assert 'window.claude.use("room")' not in out
dst = pathlib.Path(__file__).resolve().parent.parent
(dst / "index.html").write_text(out)
out = out.replace("<title>Yılbaşı çekilişi</title>", "<title>Yılbaşı Çekilişi by Doğa</title>")
(dst / "index.html").write_text(out)
rep('if(!S.db){st.append(el("h2",{textContent:"Bağlanılamadı"})', 'if(!S.db&&!S.err){st.append(el("h2",{textContent:"Açılıyor…"}),tree());return}\n  if(!S.db){st.append(el("h2",{textContent:"Bağlanılamadı"})')
(dst / "index.html").write_text(out)
print("wrote", dst / "index.html")
