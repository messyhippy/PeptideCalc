/* PeptideCalc — vanilla JS, no dependencies.
 * Calculation, localStorage CRUD, search, export/import, view switching, PWA registration.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "peptidecalc.records.v1";

  // ---------- Storage module (swappable backend) ----------
  var store = {
    load: function () {
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        var arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        console.warn("Could not read records:", e);
        return [];
      }
    },
    saveAll: function (arr) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
    }
  };

  function newId() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  // ---------- Calculation ----------
  // water (mL) = vialMg / concentration, where concentration = doseMg / pullMl
  function compute(vialMg, doseValue, doseUnit, pullMl) {
    var doseMg = doseUnit === "mcg" ? doseValue / 1000 : doseValue;
    var valid =
      isFinite(vialMg) && vialMg > 0 &&
      isFinite(doseMg) && doseMg > 0 &&
      isFinite(pullMl) && pullMl > 0;

    if (!valid) return { valid: false };

    var conc = doseMg / pullMl;        // mg per mL
    var water = vialMg / conc;          // mL of BAC water to add
    var doses = vialMg / doseMg;        // total doses in vial
    var units = pullMl * 100;           // U-100 insulin-syringe units

    return {
      valid: true,
      waterMl: water,
      concMgMl: conc,
      dosesPerVial: doses,
      units: units,
      doseMg: doseMg
    };
  }

  // round + strip trailing zeros for display
  function fmt(n, dp) {
    if (!isFinite(n)) return "—";
    return String(parseFloat(n.toFixed(dp)));
  }

  // ---------- DOM refs ----------
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    peptideName: $("peptideName"),
    personName: $("personName"),
    vialMg: $("vialMg"),
    doseValue: $("doseValue"),
    pullMl: $("pullMl"),
    notes: $("notes"),
    unitMcg: $("unit-mcg"),
    unitMg: $("unit-mg"),
    rWater: $("r-water"),
    rConc: $("r-conc"),
    rDoses: $("r-doses"),
    rUnits: $("r-units"),
    rWarn: $("r-warn"),
    btnSave: $("btn-save"),
    btnClear: $("btn-clear"),
    btnNew: $("btn-new"),
    editingBanner: $("editing-banner"),
    search: $("search"),
    savedList: $("saved-list"),
    emptyState: $("empty-state"),
    btnExport: $("btn-export"),
    btnImport: $("btn-import"),
    importFile: $("import-file"),
    toast: $("toast")
  };

  var state = {
    doseUnit: "mcg",
    editingId: null
  };

  // ---------- Calculator wiring ----------
  function currentInputs() {
    return {
      vialMg: parseFloat(els.vialMg.value),
      doseValue: parseFloat(els.doseValue.value),
      pullMl: parseFloat(els.pullMl.value)
    };
  }

  function recalc() {
    var i = currentInputs();
    var r = compute(i.vialMg, i.doseValue, state.doseUnit, i.pullMl);

    if (!r.valid) {
      els.rWater.textContent = "—";
      els.rConc.textContent = "—";
      els.rDoses.textContent = "—";
      els.rUnits.textContent = "—";
      els.rWarn.classList.add("hidden");
      return;
    }

    els.rWater.textContent = fmt(r.waterMl, 2);
    els.rConc.textContent = fmt(r.concMgMl, 3);
    els.rDoses.textContent = fmt(r.dosesPerVial, 1);
    els.rUnits.textContent = fmt(r.units, 1);

    if (r.waterMl > 3) {
      els.rWarn.textContent =
        "That needs " + fmt(r.waterMl, 2) +
        " mL of water — more than a typical 3 mL vial holds. Double-check your vial size or numbers.";
      els.rWarn.classList.remove("hidden");
    } else {
      els.rWarn.classList.add("hidden");
    }
  }

  function setUnit(unit) {
    state.doseUnit = unit;
    els.unitMcg.classList.toggle("active", unit === "mcg");
    els.unitMg.classList.toggle("active", unit === "mg");
    recalc();
  }

  // ---------- Save / edit ----------
  function setEditing(id) {
    state.editingId = id;
    if (id) {
      els.editingBanner.classList.remove("hidden");
      els.btnSave.textContent = "Update";
    } else {
      els.editingBanner.classList.add("hidden");
      els.btnSave.textContent = "Save";
    }
  }

  function clearForm() {
    els.peptideName.value = "";
    els.personName.value = "";
    els.vialMg.value = "";
    els.doseValue.value = "";
    els.pullMl.value = "";
    els.notes.value = "";
    setUnit("mcg");
    setEditing(null);
    recalc();
  }

  function saveRecord() {
    var i = currentInputs();
    var r = compute(i.vialMg, i.doseValue, state.doseUnit, i.pullMl);
    if (!r.valid) {
      toast("Enter vial, dose and pull first");
      return;
    }
    if (!els.peptideName.value.trim() && !els.personName.value.trim()) {
      toast("Add a peptide or person name");
      return;
    }

    var now = new Date().toISOString();
    var records = store.load();
    var rec = {
      id: state.editingId || newId(),
      peptideName: els.peptideName.value.trim(),
      personName: els.personName.value.trim(),
      vialMg: i.vialMg,
      doseValue: i.doseValue,
      doseUnit: state.doseUnit,
      pullMl: i.pullMl,
      waterMl: parseFloat(r.waterMl.toFixed(3)),
      notes: els.notes.value.trim(),
      updatedAt: now
    };

    if (state.editingId) {
      var idx = records.findIndex(function (x) { return x.id === state.editingId; });
      if (idx >= 0) {
        rec.createdAt = records[idx].createdAt || now;
        records[idx] = rec;
      } else {
        rec.createdAt = now;
        records.push(rec);
      }
      toast("Updated");
    } else {
      rec.createdAt = now;
      records.push(rec);
      toast("Saved");
    }

    store.saveAll(records);
    setEditing(rec.id);
    renderList();
  }

  function loadRecord(id) {
    var rec = store.load().find(function (x) { return x.id === id; });
    if (!rec) return;
    els.peptideName.value = rec.peptideName || "";
    els.personName.value = rec.personName || "";
    els.vialMg.value = rec.vialMg != null ? rec.vialMg : "";
    els.doseValue.value = rec.doseValue != null ? rec.doseValue : "";
    els.pullMl.value = rec.pullMl != null ? rec.pullMl : "";
    els.notes.value = rec.notes || "";
    setUnit(rec.doseUnit === "mg" ? "mg" : "mcg");
    setEditing(rec.id);
    recalc();
    switchView("calc");
  }

  function deleteRecord(id) {
    if (!confirm("Delete this saved record?")) return;
    var records = store.load().filter(function (x) { return x.id !== id; });
    store.saveAll(records);
    if (state.editingId === id) setEditing(null);
    renderList();
    toast("Deleted");
  }

  // ---------- Saved list rendering ----------
  function recordSummary(rec) {
    var dose = fmt(rec.doseValue, 3) + " " + (rec.doseUnit || "mcg");
    return rec.vialMg + " mg vial · " + dose + " · " + rec.pullMl + " mL pull → " +
      fmt(rec.waterMl, 2) + " mL water";
  }

  function formatDate(iso) {
    if (!iso) return "";
    try {
      var d = new Date(iso);
      return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    } catch (e) { return ""; }
  }

  function renderList() {
    var q = (els.search.value || "").trim().toLowerCase();
    var records = store.load().sort(function (a, b) {
      return (b.updatedAt || "").localeCompare(a.updatedAt || "");
    });

    var filtered = records.filter(function (r) {
      if (!q) return true;
      return (r.peptideName || "").toLowerCase().indexOf(q) >= 0 ||
             (r.personName || "").toLowerCase().indexOf(q) >= 0;
    });

    els.savedList.innerHTML = "";

    if (records.length === 0) {
      els.emptyState.textContent = "No saved records yet. Fill in the calculator and tap Save.";
      els.emptyState.classList.remove("hidden");
    } else if (filtered.length === 0) {
      els.emptyState.textContent = "No records match “" + els.search.value + "”.";
      els.emptyState.classList.remove("hidden");
    } else {
      els.emptyState.classList.add("hidden");
    }

    filtered.forEach(function (rec) {
      var row = document.createElement("div");
      row.className = "record";
      row.setAttribute("role", "button");
      row.tabIndex = 0;

      var title = rec.peptideName || "(unnamed peptide)";
      var person = rec.personName ? " · <span class=\"rec-person\">" + escapeHtml(rec.personName) + "</span>" : "";

      row.innerHTML =
        '<div class="rec-main">' +
          '<div class="rec-title">' + escapeHtml(title) + person + '</div>' +
          '<div class="rec-sub">' + escapeHtml(recordSummary(rec)) + '</div>' +
          (rec.notes ? '<div class="rec-sub">' + escapeHtml(rec.notes) + '</div>' : '') +
          '<div class="rec-date">Updated ' + escapeHtml(formatDate(rec.updatedAt)) + '</div>' +
        '</div>' +
        '<button type="button" class="rec-del" aria-label="Delete">🗑</button>';

      row.addEventListener("click", function () { loadRecord(rec.id); });
      row.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); loadRecord(rec.id); }
      });
      row.querySelector(".rec-del").addEventListener("click", function (e) {
        e.stopPropagation();
        deleteRecord(rec.id);
      });

      els.savedList.appendChild(row);
    });
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // ---------- Export / Import ----------
  function exportBackup() {
    var records = store.load();
    if (records.length === 0) { toast("Nothing to export yet"); return; }
    var payload = { app: "PeptideCalc", version: 1, exportedAt: new Date().toISOString(), records: records };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = "peptidecalc-backup-" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("Backup exported");
  }

  function importBackup(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var incoming = Array.isArray(data) ? data : (data && data.records);
        if (!Array.isArray(incoming)) throw new Error("No records array found");

        var existing = store.load();
        var byId = {};
        existing.forEach(function (r) { byId[r.id] = r; });
        var added = 0, updated = 0;
        incoming.forEach(function (r) {
          if (!r || typeof r !== "object") return;
          if (!r.id) r.id = newId();
          if (byId[r.id]) updated++; else added++;
          byId[r.id] = r;
        });
        var merged = Object.keys(byId).map(function (k) { return byId[k]; });
        store.saveAll(merged);
        renderList();
        toast("Imported: " + added + " new, " + updated + " updated");
      } catch (e) {
        toast("Import failed — invalid file");
        console.error(e);
      }
    };
    reader.readAsText(file);
  }

  // ---------- Views + toast ----------
  function switchView(name) {
    document.querySelectorAll(".view").forEach(function (v) { v.classList.add("hidden"); });
    $("view-" + name).classList.remove("hidden");
    document.querySelectorAll(".tab").forEach(function (t) {
      t.classList.toggle("active", t.getAttribute("data-view") === name);
    });
    if (name === "saved") renderList();
    window.scrollTo(0, 0);
  }

  var toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    els.toast.style.opacity = "1";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.style.opacity = "0";
      setTimeout(function () { els.toast.classList.add("hidden"); }, 220);
    }, 1800);
  }

  // ---------- Events ----------
  ["input", "change"].forEach(function (ev) {
    [els.vialMg, els.doseValue, els.pullMl].forEach(function (el) {
      el.addEventListener(ev, recalc);
    });
  });
  els.unitMcg.addEventListener("click", function () { setUnit("mcg"); });
  els.unitMg.addEventListener("click", function () { setUnit("mg"); });
  els.btnSave.addEventListener("click", saveRecord);
  els.btnClear.addEventListener("click", clearForm);
  els.btnNew.addEventListener("click", function () {
    clearForm();
    toast("New entry");
  });
  els.search.addEventListener("input", renderList);
  els.btnExport.addEventListener("click", exportBackup);
  els.btnImport.addEventListener("click", function () { els.importFile.click(); });
  els.importFile.addEventListener("change", function (e) {
    if (e.target.files && e.target.files[0]) importBackup(e.target.files[0]);
    e.target.value = "";
  });
  document.querySelectorAll(".tab").forEach(function (t) {
    t.addEventListener("click", function () { switchView(t.getAttribute("data-view")); });
  });

  // ---------- Init ----------
  setUnit("mcg");
  recalc();
  renderList();

  // ---------- PWA service worker ----------
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function (e) {
        console.warn("SW registration failed:", e);
      });
    });
  }
})();
