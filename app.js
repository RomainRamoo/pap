(function () {
  "use strict";
  var mesures = [];
  var selection = new Set();
  var requete = "";
  var $ = function (s) { return document.querySelector(s); };

  /* Taille du texte réglable, mémorisée sur l'appareil */
  var NIVEAUX = [100, 115, 130, 150, 175];
  var niveau = 0;
  try {
    var enr = parseInt(localStorage.getItem("mpp-taille"), 10);
    if (enr >= 0 && enr < NIVEAUX.length) niveau = enr;
  } catch (e) { /* stockage indisponible */ }
  function appliquerTaille() {
    document.documentElement.style.fontSize = NIVEAUX[niveau] + "%";
    $("#t-moins").disabled = niveau === 0;
    $("#t-plus").disabled = niveau === NIVEAUX.length - 1;
    try { localStorage.setItem("mpp-taille", String(niveau)); } catch (e) { /* ignoré */ }
  }
  $("#t-moins").addEventListener("click", function () { if (niveau > 0) { niveau--; appliquerTaille(); } });
  $("#t-plus").addEventListener("click", function () { if (niveau < NIVEAUX.length - 1) { niveau++; appliquerTaille(); } });
  $("#t-reset").addEventListener("click", function () { niveau = 0; appliquerTaille(); });
  appliquerTaille();

  function el(tag, classe, texte) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte != null) e.textContent = texte;
    return e;
  }
  function normaliser(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  function tags(champ) {
    var n = {};
    mesures.forEach(function (m) {
      (m[champ] || []).forEach(function (t) { n[t] = (n[t] || 0) + 1; });
    });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a] || a.localeCompare(b, "fr"); });
  }
  function basculer(cle) {
    if (selection.has(cle)) selection["delete"](cle); else selection.add(cle);
    rendre();
  }
  function puce(champ, t) {
    var cle = (champ === "profils" ? "p:" : "t:") + t;
    var b = el("button", "chip " + (champ === "profils" ? "profil" : "theme"), t);
    b.type = "button";
    b.setAttribute("aria-pressed", selection.has(cle) ? "true" : "false");
    b.addEventListener("click", function () { basculer(cle); });
    return b;
  }
  function visibles() {
    var mots = normaliser(requete).split(/\s+/).filter(Boolean);
    return mesures.filter(function (m) {
      var foin = normaliser([m.texte, m.ref].concat(m.themes || [], m.profils || []).join(" "));
      if (!mots.every(function (w) { return foin.indexOf(w) >= 0; })) return false;
      var ok = true;
      selection.forEach(function (cle) {
        var liste = cle.charAt(0) === "p" ? m.profils : m.themes;
        if ((liste || []).indexOf(cle.slice(2)) < 0) ok = false;
      });
      return ok;
    });
  }
  function rendreFiltres() {
    var f = $("#filtres");
    f.textContent = "";
    [["profils", "Profil de la personne"], ["themes", "Thèmes"]].forEach(function (p) {
      var liste = tags(p[0]);
      if (!liste.length) return;
      var g = el("div", "groupe");
      g.appendChild(el("h2", null, p[1]));
      var c = el("div", "chips");
      liste.forEach(function (t) { c.appendChild(puce(p[0], t)); });
      g.appendChild(c);
      f.appendChild(g);
    });
    if (selection.size) {
      var r = el("button", null, "Effacer les filtres");
      r.type = "button";
      r.style.marginTop = "12px";
      r.addEventListener("click", function () { selection.clear(); rendre(); });
      f.appendChild(r);
    }
  }
  function rendreListe() {
    var l = $("#liste");
    l.textContent = "";
    var v = visibles();
    $("#compte").textContent = mesures.length
      ? v.length + " sur " + mesures.length + " mesure" + (mesures.length > 1 ? "s" : "")
      : "";
    if (!v.length) {
      l.appendChild(el("p", "vide", mesures.length ? "Aucune mesure ne correspond. Essaie un autre mot-clé ou retire un filtre." : "Aucune mesure dans data.json."));
      return;
    }
    v.forEach(function (m) {
      var c = el("article", "carte");
      c.appendChild(el("p", null, m.texte));
      if (m.ref) c.appendChild(el("div", "ref", m.ref));
      var ch = el("div", "chips");
      (m.profils || []).forEach(function (t) { ch.appendChild(puce("profils", t)); });
      (m.themes || []).forEach(function (t) { ch.appendChild(puce("themes", t)); });
      c.appendChild(ch);
      l.appendChild(c);
    });
  }
  function rendre() { rendreFiltres(); rendreListe(); }

  /* Aide à la saisie : génère un bloc JSON à coller dans data.json */
  function liste(s) {
    var a = s.split(",").map(function (t) { return t.trim().toLowerCase(); }).filter(Boolean);
    return a.filter(function (t, i) { return a.indexOf(t) === i; });
  }
  function prochainId() {
    var max = 0;
    mesures.forEach(function (m) {
      var n = parseInt(String(m.id || "").replace(/\D/g, ""), 10);
      if (n > max) max = n;
    });
    return "m" + (max + 1);
  }
  $("#b-gen").addEventListener("click", function () {
    var texte = $("#f-texte").value.trim();
    if (!texte) { $("#sortie").textContent = "Le texte de la mesure est vide."; return; }
    var bloc = {
      id: prochainId(),
      texte: texte,
      ref: $("#f-ref").value.trim(),
      themes: liste($("#f-themes").value),
      profils: liste($("#f-profils").value)
    };
    $("#sortie").textContent = JSON.stringify(bloc, null, 2);
  });
  $("#b-copie").addEventListener("click", function () {
    var t = $("#sortie").textContent;
    if (!t) return;
    try {
      navigator.clipboard.writeText(t).then(function () {
        $("#b-copie").textContent = "Copié";
        setTimeout(function () { $("#b-copie").textContent = "Copier"; }, 1500);
      });
    } catch (e) { /* sélection manuelle possible */ }
  });
  $("#q").addEventListener("input", function (e) { requete = e.target.value; rendreListe(); });

  fetch("data.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) { mesures = Array.isArray(d) ? d : []; rendre(); })
    .catch(function () {
      $("#liste").appendChild(el("p", "vide", "Impossible de charger data.json. En local, ouvre le site via un petit serveur (voir le README), pas en double-cliquant sur index.html."));
    });
})();
