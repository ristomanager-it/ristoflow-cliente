// js/app-nativa.js — Ospitalia dentro l'app nativa (com.ristoflow.ospitalia, 11/12/2026).
// Usa il ponte condiviso di Ristoflow (window.RistoflowNativo, da app.ristoflow-ai.com/js/nativo.js).
// Nel browser non fa nulla.
(function(){
  var N = window.RistoflowNativo;
  if(!N || !N.attivo()) return;
  var supa = window._supa;
  document.documentElement.classList.add("app-nativa");

  // ── Notifiche: il telefono si registra subito e, dopo l'accesso, si lega all'account ──
  function registra(){ try{ N.registraPushCliente(supa, { app: "ospitalia" }); }catch(e){} }
  registra();
  try{
    supa.auth.onAuthStateChange(function(ev){ if(ev === "SIGNED_IN") setTimeout(registra, 500); });
  }catch(e){}

  // ── QR di un locale: apre la sua scheda ──
  var UUID = /^[0-9a-f-]{36}$/i;
  async function apriDaQr(testo){
    var u = null;
    try{ u = new URL(String(testo||"").trim()); }catch(e){}
    if(!u || !/(^|\.)(ristoflow-ai\.com|ospitalia\.app)$/.test(u.hostname)){ alert("Questo QR non è di un locale Ospitalia."); return; }
    var a = u.searchParams.get("a"), s = u.searchParams.get("s");
    if(/^social\./.test(u.hostname) || /ospitalia\.app$/.test(u.hostname)){ location.href = u.href; return; }
    if(!UUID.test(s||"") && UUID.test(a||"")){
      var r = await supa.from("sedi").select("id").eq("azienda_id", a).eq("attiva", true).order("nome").limit(1);
      s = r.data && r.data[0] && r.data[0].id;
    }
    if(UUID.test(s||"") && window.rbApriLocale) window.rbApriLocale(s);
    else alert("Non trovo il locale di questo QR.");
  }
  window.ospScansiona = function(){
    if(window.rbChiudiMenu) window.rbChiudiMenu();
    N.scansiona().then(function(t){ if(t) apriDaQr(t); });
  };

  // ── Link diretti: un link del social (o il QR di un locale) apre l'app e qui la pagina giusta ──
  if(N.suLink) N.suLink(function(u){
    var x = null; try{ x = new URL(u); }catch(e){ return; }
    if(/(^|\.)(ristoflow-ai\.com|ospitalia\.app)$/.test(x.hostname) && !/^social\./.test(x.hostname) && !/ospitalia\.app$/.test(x.hostname)){ apriDaQr(u); return; }
    if(x.href !== location.href) location.href = x.href;
  });

  // voce nel menu ☰ (in cima)
  var apri = window.rbApriMenu;
  if(typeof apri === "function"){
    window.rbApriMenu = async function(){
      var p = apri.apply(this, arguments);
      var dr = document.getElementById("rb-drawer");
      var tt = dr && dr.querySelector(".rb-dtt");
      if(tt && !document.getElementById("osp-qr")){
        tt.insertAdjacentHTML("afterend", '<button class="rb-voce" id="osp-qr" onclick="ospScansiona()">📷 Inquadra il QR di un locale</button>');
      }
      return p;
    };
  }
})();
