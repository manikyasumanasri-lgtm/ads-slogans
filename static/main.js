// AdForge AI — Frontend Logic

const API_BASE = "";
let history = JSON.parse(localStorage.getItem("adforge_history") || "[]");
let varCount = 3;
let activeTone = "professional";
let lastResult = null;

// ===== Tab Navigation =====
document.querySelectorAll(".pill[data-tab]").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => {
      p.classList.remove("active");
      p.classList.add("hidden");
    });
    btn.classList.add("active");
    const panel = document.getElementById("tab-" + btn.dataset.tab);
    panel.classList.remove("hidden");
    panel.classList.add("active");
    if (btn.dataset.tab === "history") renderHistory();
  });
});

// ===== Stepper =====
document.getElementById("varMinus").addEventListener("click", () => {
  if (varCount > 1) { varCount--; document.getElementById("varCount").textContent = varCount; }
});
document.getElementById("varPlus").addEventListener("click", () => {
  if (varCount < 5) { varCount++; document.getElementById("varCount").textContent = varCount; }
});

// ===== Tone Selection =====
document.querySelectorAll(".tone-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tone-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeTone = btn.dataset.tone;
  });
});

// ===== Generate =====
document.getElementById("generateBtn").addEventListener("click", async () => {
  const productName = document.getElementById("productName").value.trim();
  const productDesc = document.getElementById("productDesc").value.trim();
  if (!productName || !productDesc) {
    showToast("Product name and description are required", "error");
    return;
  }

  const platforms = [...document.querySelectorAll(".platform-toggle input:checked")].map(i => i.value);
  if (!platforms.length) { showToast("Select at least one platform", "error"); return; }

  setGenerating(true);

  const body = {
    product_name: productName,
    product_description: productDesc,
    target_audience: document.getElementById("targetAudience").value.trim(),
    unique_selling_points: document.getElementById("usp").value.trim(),
    platforms, tone: activeTone, variations: varCount
  };

  try {
    const res = await fetch(`${API_BASE}/api/generate`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Generation failed");
    lastResult = data;
    renderResults(data);
    saveToHistory(data, body);
    showToast("Ad copy generated successfully!", "success");
  } catch (err) {
    showToast(err.message, "error");
    resetOutput();
  } finally {
    setGenerating(false);
  }
});

function setGenerating(active) {
  const btn = document.getElementById("generateBtn");
  const empty = document.getElementById("emptyState");
  const loading = document.getElementById("loadingState");
  const results = document.getElementById("resultsArea");

  btn.disabled = active;
  if (active) {
    empty.classList.add("hidden");
    results.classList.add("hidden");
    loading.classList.remove("hidden");
    animateLoadingSteps();
  } else {
    loading.classList.add("hidden");
  }
}

const LOADING_MESSAGES = [
  "Analyzing product brief…",
  "Crafting slogans…",
  "Adapting to platforms…",
  "Optimizing for conversions…",
  "Finalizing copy variations…"
];

function animateLoadingSteps() {
  const container = document.getElementById("loadingSteps");
  const textEl = document.getElementById("loadingText");
  container.innerHTML = "";
  let i = 0;
  const interval = setInterval(() => {
    if (i >= LOADING_MESSAGES.length) { clearInterval(interval); return; }
    textEl.textContent = LOADING_MESSAGES[i];
    const step = document.createElement("div");
    step.className = "loading-step active";
    step.style.animationDelay = `${i * 0.1}s`;
    step.innerHTML = `<div class="step-dot"></div>${LOADING_MESSAGES[i]}`;
    container.appendChild(step);
    if (i > 0) container.children[i - 1].className = "loading-step done";
    i++;
  }, 900);
}

function resetOutput() {
  document.getElementById("emptyState").classList.remove("hidden");
  document.getElementById("resultsArea").classList.add("hidden");
  document.getElementById("loadingState").classList.add("hidden");
}

// ===== Render Results =====
function renderResults(data) {
  const area = document.getElementById("resultsArea");
  const content = document.getElementById("resultsContent");
  const meta = document.getElementById("resultsMeta");
  const r = data.results;

  const platformCount = Object.keys(r).filter(k => ["google","instagram","facebook"].includes(k)).length;
  meta.textContent = `${data.product} · ${data.tone} tone · ${platformCount} platform(s) · ${new Date().toLocaleTimeString()}`;

  content.innerHTML = "";

  // Slogans
  if (r.slogans?.length) {
    content.appendChild(buildSection("slogans", "✦ Slogans", r.slogans.length, buildSlogans(r.slogans)));
  }

  // Google Ads — show all variations
  if (r.google?.length) {
    const validGoogle = r.google.filter(ad => !ad.error);
    if (validGoogle.length) {
      content.appendChild(buildSection("google", "Google Ads", validGoogle.length, buildGoogleAds(validGoogle)));
    }
  }

  // Instagram — show all variations
  if (r.instagram?.length) {
    const validInsta = r.instagram.filter(ad => !ad.error);
    if (validInsta.length) {
      content.appendChild(buildSection("instagram", "Instagram", validInsta.length, buildInstagram(validInsta)));
    }
  }

  // Facebook — show all variations
  if (r.facebook?.length) {
    const validFb = r.facebook.filter(ad => !ad.error);
    if (validFb.length) {
      content.appendChild(buildSection("facebook", "Facebook", validFb.length, buildFacebook(validFb)));
    }
  }

  // Tips
  if (r.performance_tips?.length) {
    content.appendChild(buildSection("tips", "A/B Tips", r.performance_tips.length, buildTips(r.performance_tips)));
  }

  area.classList.remove("hidden");

  // Copy all button
  document.getElementById("copyAllBtn").onclick = () => {
    navigator.clipboard.writeText(JSON.stringify(data.results, null, 2));
    showToast("All results copied as JSON", "info");
  };

  // Download button
  document.getElementById("downloadBtn").onclick = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `adforge_${data.product.replace(/\s+/g,"_")}_${Date.now()}.json`;
    a.click();
  };
}

function buildSection(type, label, count, bodyEl) {
  const sec = document.createElement("div");
  sec.className = "result-section fade-in";
  const header = document.createElement("div");
  header.className = "section-header";
  header.innerHTML = `
    <span class="section-badge badge-${type}">${label}</span>
    <span class="section-count">${count} variation${count !== 1 ? "s" : ""}</span>
    <svg class="chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>`;
  const body = document.createElement("div");
  body.className = "section-body";
  body.appendChild(bodyEl);
  header.addEventListener("click", () => {
    body.classList.toggle("collapsed");
    header.classList.toggle("collapsed");
  });
  sec.appendChild(header);
  sec.appendChild(body);
  return sec;
}

function buildSlogans(slogans) {
  const wrap = document.createElement("div");
  wrap.className = "slogans-wrap";
  slogans.forEach(s => {
    const pill = document.createElement("button");
    pill.className = "slogan-pill";
    pill.textContent = s;
    pill.addEventListener("click", () => { navigator.clipboard.writeText(s); flashCopied(pill); });
    wrap.appendChild(pill);
  });
  return wrap;
}

function buildGoogleAds(ads) {
  const wrap = document.createElement("div");
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "12px";

  ads.forEach((ad, i) => {
    const card = createAdCard(i + 1, ad, "google");
    const body = card.querySelector(".ad-card-body");

    // Headlines
    const hField = document.createElement("div"); hField.className = "ad-field";
    hField.innerHTML = `<span class="ad-field-label">Headlines</span>`;
    const hList = document.createElement("div"); hList.className = "headlines-list";
    (ad.headlines || []).forEach(h => {
      const item = document.createElement("div"); item.className = "headline-item";
      const badge = charBadge(h.length, 30);
      item.innerHTML = `<span>${h}</span>${badge}`;
      hList.appendChild(item);
    });
    hField.appendChild(hList);
    body.appendChild(hField);

    // Descriptions
    (ad.descriptions || []).forEach((d, di) => {
      const f = document.createElement("div"); f.className = "ad-field";
      f.innerHTML = `<span class="ad-field-label">Description ${di+1} ${charBadge(d.length, 90)}</span>
                     <div class="ad-field-value">${d}</div>`;
      body.appendChild(f);
    });

    if (ad.display_url) {
      const f = document.createElement("div"); f.className = "ad-field";
      f.innerHTML = `<span class="ad-field-label">Display URL</span><div class="ad-field-value mono">${ad.display_url}</div>`;
      body.appendChild(f);
    }
    wrap.appendChild(card);
  });
  return wrap;
}

function buildInstagram(ads) {
  const wrap = document.createElement("div");
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "12px";

  ads.forEach((ad, i) => {
    const card = createAdCard(i + 1, ad, "instagram");
    const body = card.querySelector(".ad-card-body");

    if (ad.hook) {
      const f = document.createElement("div"); f.className = "ad-field";
      f.innerHTML = `<span class="ad-field-label">Hook</span><div class="ad-field-value headline">${ad.hook}</div>`;
      body.appendChild(f);
    }
    if (ad.caption) {
      const f = document.createElement("div"); f.className = "ad-field";
      f.innerHTML = `<span class="ad-field-label">Caption</span><div class="ad-field-value">${ad.caption}</div>`;
      body.appendChild(f);
    }
    if (ad.hashtags?.length) {
      const f = document.createElement("div"); f.className = "ad-field";
      f.innerHTML = `<span class="ad-field-label">Hashtags</span>`;
      const hw = document.createElement("div"); hw.className = "hashtags-wrap";
      ad.hashtags.forEach(h => {
        const t = document.createElement("span"); t.className = "hashtag"; t.textContent = h;
        hw.appendChild(t);
      });
      f.appendChild(hw);
      body.appendChild(f);
    }
    if (ad.cta) {
      const f = document.createElement("div"); f.className = "ad-field";
      f.innerHTML = `<span class="ad-field-label">CTA</span><div class="ad-field-value mono">${ad.cta}</div>`;
      body.appendChild(f);
    }
    wrap.appendChild(card);
  });
  return wrap;
}

function buildFacebook(ads) {
  const wrap = document.createElement("div");
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "12px";

  ads.forEach((ad, i) => {
    const card = createAdCard(i + 1, ad, "facebook");
    const body = card.querySelector(".ad-card-body");

    const fields = [
      ["Primary Text", ad.primary_text, 125, false],
      ["Headline", ad.headline, 40, true],
      ["Link Description", ad.link_description, 30, false],
      ["CTA Button", ad.cta_button, null, false],
      ["Social Proof Angle", ad.social_proof, null, false],
    ];
    fields.filter(([,v]) => v).forEach(([label, val, limit, bold]) => {
      const f = document.createElement("div"); f.className = "ad-field";
      const badge = limit ? charBadge(val.length, limit) : "";
      f.innerHTML = `<span class="ad-field-label">${label} ${badge}</span>
                     <div class="ad-field-value${bold ? " headline" : ""}">${val}</div>`;
      body.appendChild(f);
    });
    wrap.appendChild(card);
  });
  return wrap;
}

function buildTips(tips) {
  const list = document.createElement("div"); list.className = "tips-list";
  tips.forEach((tip, i) => {
    const item = document.createElement("div"); item.className = "tip-item";
    item.innerHTML = `<span class="tip-num">0${i+1}</span><span class="tip-text">${tip}</span>`;
    list.appendChild(item);
  });
  return list;
}

function createAdCard(index, ad, platform) {
  const card = document.createElement("div"); card.className = "ad-card";
  const copyText = JSON.stringify(ad, null, 2);
  card.innerHTML = `
    <div class="ad-card-header">
      <span class="ad-var-label">VARIATION ${index}</span>
      <div class="ad-card-actions">
        <button class="ad-copy-btn copy-json-btn">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          Copy
        </button>
      </div>
    </div>
    <div class="ad-card-body"></div>`;
  card.querySelector(".copy-json-btn").addEventListener("click", function() {
    navigator.clipboard.writeText(copyText);
    flashCopied(this);
  });
  return card;
}

function charBadge(len, max) {
  const cls = len <= max * 0.85 ? "char-ok" : len <= max ? "char-warn" : "char-over";
  return `<span class="char-badge ${cls}">${len}/${max}</span>`;
}

function flashCopied(el) {
  const orig = el.textContent || el.innerText;
  el.classList.add("copied");
  setTimeout(() => el.classList.remove("copied"), 1800);
}

// ===== Refine =====
document.getElementById("refineBtn").addEventListener("click", async () => {
  const originalCopy = document.getElementById("originalCopy").value.trim();
  const feedback = document.getElementById("refineFeedback").value.trim();
  if (!originalCopy || !feedback) { showToast("Both fields are required", "error"); return; }

  const btn = document.getElementById("refineBtn");
  btn.disabled = true;
  btn.querySelector(".btn-text").textContent = "Refining…";

  try {
    const res = await fetch(`${API_BASE}/api/refine`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        original_copy: originalCopy, feedback,
        platform: document.getElementById("refinePlatform").value,
        tone: document.getElementById("refineTone").value
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    document.getElementById("refineEmptyState").classList.add("hidden");
    const refineResults = document.getElementById("refineResults");
    const refineContent = document.getElementById("refineContent");
    refineResults.classList.remove("hidden");

    refineContent.innerHTML = "";
    const card = document.createElement("div"); card.className = "refine-result-card fade-in";
    const refined = data.result?.refined_copy || "";
    const changes = data.result?.changes_made || [];

    let html = `<div class="refine-section">
      <div class="refine-label">Refined Copy</div>
      <div class="refine-text">${refined}</div>
    </div>`;
    if (changes.length) {
      html += `<div class="refine-section">
        <div class="refine-label">Changes Made</div>
        <div class="changes-list">
          ${changes.map(c => `<div class="change-item"><span class="change-bullet">✓</span><span>${c}</span></div>`).join("")}
        </div>
      </div>`;
    }
    html += `<button class="ad-copy-btn" style="width:fit-content" id="copyRefinedBtn">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
      Copy Refined Copy
    </button>`;
    card.innerHTML = html;
    refineContent.appendChild(card);
    card.querySelector("#copyRefinedBtn").addEventListener("click", function() {
      navigator.clipboard.writeText(refined); flashCopied(this);
    });
    showToast("Copy refined!", "success");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.querySelector(".btn-text").textContent = "Refine Copy";
  }
});

// ===== History =====
function saveToHistory(data, body) {
  history.unshift({
    id: Date.now(), product: data.product, tone: data.tone,
    platforms: body.platforms, timestamp: new Date().toISOString(),
    data
  });
  if (history.length > 20) history.pop();
  localStorage.setItem("adforge_history", JSON.stringify(history));
}

function renderHistory() {
  const list = document.getElementById("historyList");
  if (!history.length) return;
  list.innerHTML = "";
  history.forEach(item => {
    const card = document.createElement("div"); card.className = "history-card";
    const ts = new Date(item.timestamp).toLocaleString();
    card.innerHTML = `
      <div class="history-info">
        <div class="history-name">${item.product}</div>
        <div class="history-meta">${item.tone} · ${item.platforms.join(", ")} · ${ts}</div>
      </div>
      <div class="history-actions">
        <button class="ad-copy-btn" data-id="${item.id}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          View
        </button>
      </div>`;
    card.querySelector("[data-id]").addEventListener("click", () => {
      lastResult = item.data;
      document.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach(p => { p.classList.remove("active"); p.classList.add("hidden"); });
      document.querySelector('.pill[data-tab="generate"]').classList.add("active");
      const genPanel = document.getElementById("tab-generate");
      genPanel.classList.remove("hidden"); genPanel.classList.add("active");
      document.getElementById("emptyState").classList.add("hidden");
      renderResults(item.data);
      showToast(`Loaded: ${item.product}`, "info");
    });
    list.appendChild(card);
  });
}

// ===== Toast =====
function showToast(msg, type = "info") {
  const icons = { success: "✓", error: "✕", info: "ℹ" };
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type]}</span> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = "toast-out 0.3s ease forwards";
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}