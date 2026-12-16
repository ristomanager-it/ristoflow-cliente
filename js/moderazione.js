// js/moderazione.js — Ospitalia: segnala e blocca (regola Apple 1.2), regole della community. 12/12/2026.
(function(){
  var supa = window._supa;
  var _bloccati = null, _caricati = 0;
  function esc(v){return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
  function jsa(v){return String(v==null?"":v).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function me(){ return window._ME; }

  // ── Blocchi ──
  window.ospCaricaBloccati = async function(forza){
    if(!me()){ _bloccati = {}; return _bloccati; }
    if(_bloccati && !forza && Date.now() - _caricati < 60000) return _bloccati;
    var r = await supa.from("ospitalia_blocchi").select("bloccato");
    _bloccati = {}; (r.data||[]).forEach(function(x){ _bloccati[x.bloccato] = true; });
    _caricati = Date.now();
    return _bloccati;
  };
  window.ospBloccato = function(uid){ return !!(uid && _bloccati && _bloccati[uid]); };

  // ── Foglio in basso (usa quello dei post) ──
  function foglio(html){
    var sheet = document.getElementById("post-menu-sheet"), ov = document.getElementById("post-menu-overlay");
    sheet.innerHTML = '<div style="width:40px;height:4px;background:#e5e7eb;border-radius:999px;margin:0 auto 12px"></div>' + html +
      '<div class="post-menu-item" onclick="chiudiPostMenu()">Annulla</div>';
    ov.classList.add("open");
  }
  function chiudi(){ if(window.chiudiPostMenu) window.chiudiPostMenu(); }
  function avviso(t){
    var d = document.createElement("div");
    d.textContent = t;
    d.style.cssText = "position:fixed;left:50%;bottom:110px;transform:translateX(-50%);background:#12302C;color:#fff;padding:12px 18px;border-radius:12px;font-size:14px;font-weight:600;z-index:9999;max-width:86vw;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.25)";
    document.body.appendChild(d); setTimeout(function(){ d.remove(); }, 3200);
  }

  window.ospMenuPost = function(e, postId, userId, nome, tipoAutore){
    if(e) e.stopPropagation();
    var h = '<div class="post-menu-item" onclick="ospSegnala(\'post\',\''+esc(postId)+'\')">🚩 Segnala il post</div>';
    if(userId && tipoAutore !== "locale") h += '<div class="post-menu-item danger" onclick="ospBlocca(\''+esc(userId)+'\',\''+jsa(nome)+'\')">🚫 Blocca '+esc(nome)+'</div>';
    foglio(h);
  };
  window.ospMenuUtente = function(userId, nome){
    var b = window.ospBloccato(userId);
    foglio('<div class="post-menu-item" onclick="ospSegnala(\'utente\',\''+esc(userId)+'\')">🚩 Segnala '+esc(nome)+'</div>' +
      (b ? '<div class="post-menu-item" onclick="ospSblocca(\''+esc(userId)+'\')">Sblocca '+esc(nome)+'</div>'
         : '<div class="post-menu-item danger" onclick="ospBlocca(\''+esc(userId)+'\',\''+jsa(nome)+'\')">🚫 Blocca '+esc(nome)+'</div>'));
  };
  window.ospMenuChat = function(){
    var a = window._chatAltro; if(!a || !a.id) return;
    window.ospMenuUtente(a.id, a.nome || "questa persona");
  };

  // ── Segnala ──
  var MOTIVI = [["spam","Spam o pubblicità"],["offensivo","Offensivo, odio o bullismo"],["violenza","Violenza o minacce"],["sessuale","Contenuto sessuale"],["falso","Falso o ingannevole"],["altro","Altro"]];
  window.ospSegnala = function(tipo, id){
    if(!me()){ chiudi(); if(window.richiedeLogin) window.richiedeLogin("segnalare"); return; }
    foglio('<div style="font-size:16px;font-weight:800;margin-bottom:4px">Perché lo segnali?</div>' +
      '<div style="font-size:13px;color:#64748b;margin-bottom:10px">La segnalazione è anonima. La controlliamo entro 24 ore.</div>' +
      MOTIVI.map(function(m){ return '<div class="post-menu-item" onclick="ospInviaSegnalazione(\''+esc(tipo)+'\',\''+esc(id)+'\',\''+m[0]+'\')">'+m[1]+'</div>'; }).join(""));
  };
  window.ospInviaSegnalazione = async function(tipo, id, motivo){
    chiudi();
    var r = await supa.rpc("ospitalia_segnala", { p_tipo: tipo, p_oggetto: String(id), p_motivo: motivo, p_nota: null });
    if(r.error){ alert("Segnalazione non inviata: " + r.error.message); return; }
    if(tipo === "post"){ var el = document.getElementById("post-" + id); if(el) el.style.display = "none"; }
    avviso("Grazie. Abbiamo ricevuto la segnalazione e la controlliamo entro 24 ore.");
  };

  // ── Blocca / sblocca ──
  window.ospBlocca = async function(userId, nome){
    chiudi();
    if(!me()){ if(window.richiedeLogin) window.richiedeLogin("bloccare"); return; }
    if(!confirm("Bloccare " + (nome||"questa persona") + "?\nNon vedrai più i suoi post, storie e commenti e non potrà scriverti.")) return;
    var r = await supa.from("ospitalia_blocchi").insert({ bloccante: me().id, bloccato: userId });
    if(r.error && !/duplicate/i.test(r.error.message)){ alert("Non riesco a bloccare: " + r.error.message); return; }
    try{ await supa.from("social_follower").delete().eq("follower_id", me().id).eq("following_id", userId); }catch(e){}
    await window.ospCaricaBloccati(true);
    if(document.getElementById("chat-screen") && document.getElementById("chat-screen").classList.contains("open") && window.chiudiChat) window.chiudiChat();
    avviso((nome||"Utente") + " bloccato.");
    window.navTo("scopri");
  };
  window.ospSblocca = async function(userId){
    chiudi();
    await supa.from("ospitalia_blocchi").delete().eq("bloccante", me().id).eq("bloccato", userId);
    await window.ospCaricaBloccati(true);
    avviso("Sbloccato.");
    if(document.getElementById("osp-bloccati-lista")) window.ospUtentiBloccati();
  };
  window.ospUtentiBloccati = async function(){
    if(window.rbChiudiMenu) window.rbChiudiMenu();
    await window.ospCaricaBloccati(true);
    var ids = Object.keys(_bloccati||{}), nomi = {};
    if(ids.length){
      var p = await supa.from("v_social_feed").select("user_id,nome_completo").in("user_id", ids).limit(200);
      (p.data||[]).forEach(function(x){ if(x.nome_completo) nomi[x.user_id] = x.nome_completo; });
    }
    foglio('<div id="osp-bloccati-lista" style="font-size:16px;font-weight:800;margin-bottom:10px">Utenti bloccati</div>' +
      (ids.length ? ids.map(function(id){ return '<div class="post-menu-item" style="justify-content:space-between">'+esc(nomi[id]||"Utente")+'<button onclick="ospSblocca(\''+esc(id)+'\')" style="background:none;border:1.5px solid #12302C;color:#12302C;border-radius:999px;padding:5px 12px;font-weight:700">Sblocca</button></div>'; }).join("")
        : '<div style="color:#64748b;font-size:14px;padding:8px 0 14px">Non hai bloccato nessuno.</div>'));
  };

  // ── Voci nel menu ☰ ──
  var apri = window.rbApriMenu;
  if(typeof apri === "function"){
    window.rbApriMenu = async function(){
      var p = await apri.apply(this, arguments);
      var dr = document.getElementById("rb-drawer");
      if(dr && !document.getElementById("osp-regole-voce")){
        var invita = Array.prototype.find.call(dr.querySelectorAll(".rb-voce"), function(b){ return /Invita un amico/.test(b.textContent); });
        var html = '<button class="rb-voce" id="osp-regole-voce" onclick="location.href=\'regole.html\'">Regole della community</button>' +
          (me() ? '<button class="rb-voce" onclick="ospUtentiBloccati()">Utenti bloccati</button>' +
                  '<button class="rb-voce" style="color:#b42318" onclick="rbChiudiMenu&&rbChiudiMenu();ospEliminaAccount()">Elimina account</button>' : '');
        if(invita) invita.insertAdjacentHTML("afterend", html);
      }
      return p;
    };
  }

  // ── Elimina account (Apple 5.1.1 v): profilo, post, commenti, recensioni, messaggi e follower ──
  window.ospEliminaAccount = async function(){
    if(!me()) return;
    if(!confirm("Vuoi eliminare il tuo account Ospitalia?\n\nCancelliamo profilo, post, foto, commenti, recensioni, messaggi e tessere. Non si può annullare.")) return;
    try{
      var r = await supa.functions.invoke("elimina-account", { body: {} });
      var j = r.data || {};
      if(r.error || !j.ok){
        var msg = j.errore;
        try{ if(!msg && r.error && r.error.context) msg = (await r.error.context.json()).errore; }catch(e){}
        alert(msg || "Non riesco a eliminare ora. Riprova o scrivi a supporto@ristoflow-ai.com"); return;
      }
    }catch(e){ alert("Connessione assente. Riprova tra poco."); return; }
    try{ await supa.auth.signOut(); }catch(e){}
    alert("Fatto: il tuo account è stato eliminato.");
    location.href = location.pathname + location.search;
  };

  // ── Regole: accettate una volta, prima di pubblicare ──
  async function controllaRegole(){
    if(!me()) return;
    var r = await supa.from("clienti_profilo").select("regole_accettate_il").eq("user_id", me().id).maybeSingle();
    if(r.error || !r.data || r.data.regole_accettate_il) return;
    if(document.getElementById("osp-regole")) return;
    var d = document.createElement("div");
    d.id = "osp-regole";
    d.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9000;display:flex;align-items:flex-end";
    d.innerHTML = '<div style="background:#FBF8F2;border-radius:18px 18px 0 0;width:100%;padding:24px 20px 34px;max-height:85vh;overflow:auto">' +
      '<div style="font:700 22px Fraunces,Georgia,serif;color:#12302C;margin-bottom:10px">Le regole di Ospitalia</div>' +
      '<div style="font-size:14px;line-height:1.5;color:#1D2422">Ospitalia è una comunità di persone che amano mangiare bene. Per restarci:' +
      '<ul style="margin:10px 0 10px 18px"><li>niente insulti, odio, minacce o bullismo;</li><li>niente contenuti sessuali, violenti o illegali;</li><li>niente spam, pubblicità o recensioni false.</li></ul>' +
      '<b>Tolleranza zero:</b> i contenuti che violano le regole vengono rimossi e chi li pubblica viene sospeso. Puoi segnalare o bloccare chiunque dal menu ··· e controlliamo ogni segnalazione entro 24 ore.</div>' +
      '<a href="regole.html" style="display:block;margin:12px 0 16px;color:#12302C;font-weight:700">Leggi le regole complete</a>' +
      '<button id="osp-regole-ok" style="width:100%;padding:14px;background:#12302C;color:#fff;border:none;border-radius:12px;font-size:15px;font-weight:800">Accetto le regole</button></div>';
    document.body.appendChild(d);
    document.getElementById("osp-regole-ok").onclick = async function(){
      this.disabled = true;
      var x = await supa.rpc("ospitalia_accetta_regole");
      if(x.error){ this.disabled = false; alert(x.error.message); return; }
      d.remove();
    };
  }
  var mostra = window.showApp;
  if(typeof mostra === "function"){
    window.showApp = function(){
      var out = mostra.apply(this, arguments);
      setTimeout(function(){ controllaRegole(); window.ospCaricaBloccati(true); }, 800);
      return out;
    };
  }
  setTimeout(function(){ if(me()){ controllaRegole(); window.ospCaricaBloccati(true); } }, 1500);
  try{ supa.auth.onAuthStateChange(function(ev){ if(ev === "SIGNED_IN") setTimeout(controllaRegole, 1500); }); }catch(e){}
})();
