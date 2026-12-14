(function () {
  const urlParams = new URLSearchParams(window.location.search);
  let inviteKey = (urlParams.get("key") || "").trim();
  const STORAGE_KEY = "rmanteam_client_form_v1_" + (inviteKey || "locked");
  const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
  const toFa = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[d]);

  const sections = window.FORM_SECTIONS || [];
  const cfg = window.FORM_CONFIG || {};

  // Build steps: Step 0 = client info, Steps 1..N = 2 questions per page (grouped by section), Last step = review
  const questionSteps = [];
  const sectionFirstStep = {};
  let globalQNum = 0;

  sections.forEach((sec) => {
    sectionFirstStep[sec.id] = questionSteps.length + 1;
    const qsWithNum = sec.questions.map((q) => {
      globalQNum += 1;
      return { ...q, globalNum: globalQNum };
    });
    for (let i = 0; i < qsWithNum.length; i += 2) {
      questionSteps.push({
        section: sec,
        questions: qsWithNum.slice(i, i + 2)
      });
    }
  });

  const TOTAL_Q = globalQNum;
  const REVIEW_STEP = questionSteps.length + 1;

  // State
  let state = loadState();
  let isSubmitted = false;

  function defaultState() {
    return {
      step: 0,
      clientName: "",
      clientContact: "",
      answers: {},       // { q1: "...", q4: "محصولی", q36: ["صمیمی و محاوره‌ای"] }
      customNotes: {}    // { q4: "...", q36: "..." }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return { ...defaultState(), ...parsed };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }

  function isQuestionAnswered(q) {
    const val = state.answers[q.id];
    const custom = (state.customNotes[q.id] || "").trim();
    if (Array.isArray(val)) return val.length > 0 || custom.length > 0;
    return (typeof val === "string" && val.trim().length > 0) || custom.length > 0;
  }

  function formatAnswer(q) {
    const val = state.answers[q.id];
    const custom = (state.customNotes[q.id] || "").trim();
    let parts = [];
    if (Array.isArray(val) && val.length > 0) parts.push(val.join("، "));
    else if (typeof val === "string" && val.trim()) parts.push(val.trim());
    if (custom) parts.push(`توضیح: ${custom}`);
    return parts.join(" | ");
  }

  // DOM refs
  const stepContainer = document.getElementById("stepContainer");
  const progressLabel = document.getElementById("progressLabel");
  const progressPercent = document.getElementById("progressPercent");
  const progressFill = document.getElementById("progressFill");
  const btnPrev = document.getElementById("btnPrev");
  const btnNext = document.getElementById("btnNext");
  const bottomBar = document.getElementById("bottomBar");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const drawerList = document.getElementById("drawerList");

  function updateProgress() {
    const pct = Math.round((state.step / REVIEW_STEP) * 100);
    progressFill.style.width = `${pct}%`;
    progressPercent.textContent = `${toFa(pct)}٪`;
    if (state.step === 0) {
      progressLabel.textContent = "مشخصات اولیه";
    } else if (state.step === REVIEW_STEP) {
      progressLabel.textContent = "مرور و ارسال نهایی";
    } else {
      progressLabel.textContent = `صفحه ${toFa(state.step)} از ${toFa(questionSteps.length)}`;
    }
  }

  function render() {
    if (isSubmitted) {
      renderSuccess();
      return;
    }
    bottomBar.style.display = "block";
    updateProgress();

    if (state.step === 0) {
      renderWelcome();
      btnPrev.style.display = "none";
      btnNext.textContent = "شروع سوالات ←";
      btnNext.className = "btn-next";
    } else if (state.step === REVIEW_STEP) {
      renderReview();
      btnPrev.style.display = "block";
      btnPrev.textContent = "→ سوال قبلی";
      btnNext.textContent = "ثبت و ارسال نهایی ✓";
      btnNext.className = "btn-submit";
    } else {
      renderQuestionsStep(questionSteps[state.step - 1]);
      btnPrev.style.display = "block";
      btnPrev.textContent = "→ سوال قبلی";
      btnNext.textContent = state.step === questionSteps.length ? "مرور و ارسال نهایی ←" : "سوال بعدی ←";
      btnNext.className = "btn-next";
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderWelcome() {
    stepContainer.innerHTML = `
      <div class="card welcome-hero">
        <h2>خوش آمدید!</h2>
        <p>این فرم برای شناخت دقیق کسب‌وکار، مخاطب و لحن برند شما طراحی شده است. پاسخ‌ها به‌صورت خودکار در گوشی شما ذخیره می‌شوند و در هر مرحله می‌توانید به عقب برگردید و تغییرشان دهید.</p>
        <div id="welcomeError"></div>
        <div style="margin-bottom: 14px;">
          <label class="field-label" for="clientName">نام و نام خانوادگی / نام برند <span class="req-star">*</span></label>
          <input id="clientName" class="input-field" type="text" placeholder="مثلاً: آرمان تیم / علی رضایی" value="${escapeHtml(state.clientName)}" />
        </div>
        <div>
          <label class="field-label" for="clientContact">شماره تماس یا آیدی تلگرام / اینستاگرام <span class="req-star">*</span></label>
          <input id="clientContact" class="input-field" type="text" placeholder="مثلاً: 0912... یا @username" value="${escapeHtml(state.clientContact)}" />
        </div>
        <div class="save-badge">✓ ذخیره خودکار پاسخ‌ها فعال است</div>
      </div>
    `;
    document.getElementById("clientName").addEventListener("input", (e) => {
      state.clientName = e.target.value;
      saveState();
    });
    document.getElementById("clientContact").addEventListener("input", (e) => {
      state.clientContact = e.target.value;
      saveState();
    });
  }

  function renderQuestionsStep(stepData) {
    const { section, questions } = stepData;
    let html = `
      <div class="section-banner">
        <div class="section-banner-title">بخش ${section.num}: ${escapeHtml(section.title)}</div>
        <div class="section-banner-desc">${escapeHtml(section.desc)}</div>
      </div>
    `;

    questions.forEach((q) => {
      html += `<div class="card" data-qid="${q.id}">`;
      if (q.group) {
        html += `<div class="q-group">${escapeHtml(q.group)}</div>`;
      }
      html += `
        <div class="q-header">
          <span class="q-num">${toFa(q.globalNum)} / ${toFa(TOTAL_Q)}</span>
          <h3 class="q-title">${escapeHtml(q.title)}</h3>
        </div>
      `;
      if (q.hint) {
        html += `<p class="q-hint">راهنما: ${escapeHtml(q.hint)}</p>`;
      }

      if (q.type === "text") {
        const val = state.answers[q.id] || "";
        html += `<input class="input-field q-input" data-qid="${q.id}" type="text" placeholder="${escapeHtml(q.placeholder || "پاسخ خود را بنویسید...")}" value="${escapeHtml(val)}" />`;
      } else if (q.type === "textarea") {
        const val = state.answers[q.id] || "";
        html += `<textarea class="textarea-field q-input" data-qid="${q.id}" placeholder="${escapeHtml(q.placeholder || "پاسخ خود را بنویسید...")}">${escapeHtml(val)}</textarea>`;
      } else if (q.type === "radio" || q.type === "checkbox") {
        const current = state.answers[q.id];
        html += `<div class="options-grid">`;
        q.options.forEach((opt) => {
          const isSelected = q.type === "radio"
            ? current === opt
            : Array.isArray(current) && current.includes(opt);
          html += `
            <button type="button" class="opt-btn ${isSelected ? "selected" : ""}" data-qid="${q.id}" data-type="${q.type}" data-opt="${escapeHtml(opt)}">
              <span class="opt-dot">${isSelected ? "✓" : ""}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `;
        });
        html += `</div>`;
        if (q.allowCustom) {
          const customVal = state.customNotes[q.id] || "";
          html += `<input class="input-field q-custom" data-qid="${q.id}" type="text" placeholder="${escapeHtml(q.customLabel || "توضیح اختصاصی (اختیاری)...")}" value="${escapeHtml(customVal)}" />`;
        }
      }
      html += `</div>`;
    });

    stepContainer.innerHTML = html;

    // Bind text/textarea inputs
    stepContainer.querySelectorAll(".q-input").forEach((el) => {
      el.addEventListener("input", (e) => {
        state.answers[e.target.dataset.qid] = e.target.value;
        saveState();
      });
    });

    // Bind custom notes
    stepContainer.querySelectorAll(".q-custom").forEach((el) => {
      el.addEventListener("input", (e) => {
        state.customNotes[e.target.dataset.qid] = e.target.value;
        saveState();
      });
    });

    // Bind option pills
    stepContainer.querySelectorAll(".opt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = btn.dataset.qid;
        const type = btn.dataset.type;
        const opt = btn.dataset.opt;
        if (type === "radio") {
          state.answers[qid] = state.answers[qid] === opt ? "" : opt;
        } else {
          const arr = Array.isArray(state.answers[qid]) ? [...state.answers[qid]] : [];
          const idx = arr.indexOf(opt);
          if (idx >= 0) arr.splice(idx, 1);
          else arr.push(opt);
          state.answers[qid] = arr;
        }
        saveState();
        renderQuestionsStep(stepData);
      });
    });
  }

  function renderReview() {
    let totalAnswered = 0;
    let rowsHtml = "";
    sections.forEach((sec) => {
      const answeredCount = sec.questions.filter(isQuestionAnswered).length;
      totalAnswered += answeredCount;
      rowsHtml += `
        <div class="review-row">
          <div>
            <div class="review-title">بخش ${sec.num}: ${escapeHtml(sec.title)}</div>
            <div class="review-count">${toFa(answeredCount)} از ${toFa(sec.questions.length)} سؤال پاسخ داده شده</div>
          </div>
          <button type="button" class="btn-edit" data-jump="${sectionFirstStep[sec.id]}">مشاهده / ویرایش</button>
        </div>
      `;
    });

    stepContainer.innerHTML = `
      <div class="card">
        <h2 style="margin:0 0 6px 0;font-size:1.1rem;font-weight:800;">مرور نهایی و ارسال</h2>
        <p style="margin:0 0 10px 0;font-size:0.86rem;color:#475569;">
          شما به <strong>${toFa(totalAnswered)}</strong> از <strong>${toFa(TOTAL_Q)}</strong> سؤال پاسخ داده‌اید. قبل از ارسال می‌توانید هر بخش را بازبینی یا ویرایش کنید و یا خروجی PDF / متنی بگیرید.
        </p>
        <div class="export-actions">
          <button type="button" id="btnReviewPdf" class="btn-export btn-export-gold">📄 دریافت PDF سوال و جواب‌ها</button>
          <button type="button" id="btnReviewCopy" class="btn-export">📋 کپی متنی سوال و جواب‌ها</button>
        </div>
        <div id="submitError"></div>
        ${rowsHtml}
      </div>
    `;

    document.getElementById("btnReviewPdf").addEventListener("click", exportPdf);
    document.getElementById("btnReviewCopy").addEventListener("click", (e) => copySummary(e.currentTarget));

    stepContainer.querySelectorAll(".btn-edit").forEach((b) => {
      b.addEventListener("click", () => {
        state.step = Number(b.dataset.jump);
        saveState();
        render();
      });
    });
  }

  function renderSuccess() {
    bottomBar.style.display = "none";
    progressFill.style.width = "100%";
    progressPercent.textContent = "۱۰۰٪";
    progressLabel.textContent = "ارسال کامل شد";

    stepContainer.innerHTML = `
      <div class="card success-box">
        <div class="success-icon">✓</div>
        <h2 style="margin:0 0 8px 0;font-size:1.2rem;font-weight:800;">اطلاعات شما با موفقیت ثبت شد!</h2>
        <p style="margin:0 0 16px 0;font-size:0.9rem;color:#475569;">
          ممنون از وقتی که گذاشتید. پاسخ‌های شما برای تیم <strong>${escapeHtml(cfg.BRAND_NAME || "ما")}</strong> ارسال شد.
        </p>
        <div style="margin-bottom:14px;">
          <a class="contact-pill" href="https://t.me/${(cfg.TELEGRAM_SUPPORT || "@rmanteam").replace("@", "")}" target="_blank">تلگرام: ${escapeHtml(cfg.TELEGRAM_SUPPORT || "@rmanteam")}</a>
          <a class="contact-pill" href="https://wa.me/98${(cfg.WHATSAPP_SUPPORT || "09389412507").replace(/^0/, "")}" target="_blank">واتساپ: ${escapeHtml(cfg.WHATSAPP_SUPPORT || "09389412507")}</a>
        </div>
        <div class="export-actions">
          <button type="button" id="btnSuccessPdf" class="btn-export btn-export-gold">📄 دریافت PDF سوال و جواب‌ها</button>
          <button type="button" id="btnCopySummary" class="btn-export">📋 کپی متنی سوال و جواب‌ها</button>
        </div>
      </div>
    `;

    document.getElementById("btnSuccessPdf").addEventListener("click", exportPdf);
    document.getElementById("btnCopySummary").addEventListener("click", (e) => copySummary(e.currentTarget));
  }

  function copySummary(btnEl) {
    const text = buildPlainSummary();
    const done = () => {
      const orig = btnEl.textContent;
      btnEl.textContent = "کپی شد ✓";
      setTimeout(() => { btnEl.textContent = orig; }, 2200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); cb(); } catch {}
    document.body.removeChild(ta);
  }

  function exportPdf() {
    const printView = document.getElementById("printView");
    let html = `
      <div class="print-banner">
        <h1>پاسخ‌نامه شناخت کسب‌وکار و برند</h1>
        <p>نام / برند: ${escapeHtml(state.clientName || "—")} &nbsp;|&nbsp; تماس / آیدی: ${escapeHtml(state.clientContact || "—")} &nbsp;|&nbsp; تاریخ: ${new Date().toLocaleDateString("fa-IR")}</p>
      </div>
    `;
    let n = 0;
    sections.forEach((sec) => {
      html += `<div class="print-sec-title">بخش ${sec.num}: ${escapeHtml(sec.title)}</div>`;
      sec.questions.forEach((q) => {
        n += 1;
        const ans = formatAnswer(q) || "پاسخ داده نشده";
        html += `
          <div class="print-item">
            <div class="print-q">${toFa(n)}. ${escapeHtml(q.title)}</div>
            <div class="print-a">${escapeHtml(ans)}</div>
          </div>
        `;
      });
    });
    printView.innerHTML = html;
    window.print();
  }

  function buildPlainSummary() {
    let lines = [`نام / برند: ${state.clientName}`, `تماس / آیدی: ${state.clientContact}`, ""];
    let n = 0;
    sections.forEach((sec) => {
      lines.push(`=== بخش ${sec.num}: ${sec.title} ===`);
      sec.questions.forEach((q) => {
        n += 1;
        lines.push(`${n}. ${q.title}: ${formatAnswer(q) || "—"}`);
      });
      lines.push("");
    });
    return lines.join("\n");
  }

  async function submitForm() {
    const errBox = document.getElementById("submitError");
    if (!cfg.APPS_SCRIPT_URL) {
      if (errBox) {
        errBox.innerHTML = `<div class="error-msg">لینک Google Apps Script در فایل <code>config.js</code> تنظیم نشده است.</div>`;
      }
      return;
    }

    btnNext.disabled = true;
    btnPrev.disabled = true;
    btnNext.textContent = "در حال ارسال...";

    const allAnswers = [];
    let qNum = 0;
    sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        qNum += 1;
        allAnswers.push({
          num: qNum,
          id: q.id,
          section: sec.title,
          question: q.title,
          answer: formatAnswer(q)
        });
      });
    });

    const payload = {
      inviteKey: inviteKey,
      submittedAt: new Date().toLocaleString("fa-IR"),
      clientName: state.clientName.trim(),
      clientContact: state.clientContact.trim(),
      answeredCount: allAnswers.filter((a) => a.answer.length > 0).length,
      totalQuestions: TOTAL_Q,
      answers: allAnswers
    };

    try {
      const res = await fetch(cfg.APPS_SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const resJson = await res.json();
      if (!resJson.ok) {
        throw new Error(resJson.error || "خطا در ثبت فرم");
      }
      isSubmitted = true;
      localStorage.removeItem(STORAGE_KEY);
      render();
    } catch (err) {
      btnNext.disabled = false;
      btnPrev.disabled = false;
      btnNext.textContent = "ثبت و ارسال نهایی ✓";
      if (errBox) {
        errBox.innerHTML = `<div class="error-msg">${escapeHtml(err.message || "ارسال با خطا مواجه شد. لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.")}</div>`;
      }
    }
  }

  // Navigation events
  btnPrev.addEventListener("click", () => {
    if (state.step > 0) {
      state.step -= 1;
      saveState();
      render();
    }
  });

  btnNext.addEventListener("click", () => {
    if (state.step === 0) {
      if (!state.clientName.trim() || !state.clientContact.trim()) {
        const err = document.getElementById("welcomeError");
        if (err) {
          err.innerHTML = `<div class="error-msg">لطفاً نام / نام برند و شماره تماس یا آیدی خود را وارد کنید.</div>`;
        }
        return;
      }
    }
    if (state.step === REVIEW_STEP) {
      submitForm();
      return;
    }
    state.step += 1;
    saveState();
    render();
  });

  // Drawer menu
  function openDrawer() {
    let html = `
      <div class="review-row">
        <div>
          <div class="review-title">مشخصات اولیه</div>
          <div class="review-count">${escapeHtml(state.clientName || "تکمیل‌نشده")}</div>
        </div>
        <button type="button" class="btn-edit" data-jump="0">برو</button>
      </div>
    `;
    sections.forEach((sec) => {
      const cnt = sec.questions.filter(isQuestionAnswered).length;
      html += `
        <div class="review-row">
          <div>
            <div class="review-title">بخش ${sec.num}: ${escapeHtml(sec.title)}</div>
            <div class="review-count">${toFa(cnt)} از ${toFa(sec.questions.length)} پاسخ</div>
          </div>
          <button type="button" class="btn-edit" data-jump="${sectionFirstStep[sec.id]}">برو</button>
        </div>
      `;
    });
    html += `
      <div class="review-row">
        <div>
          <div class="review-title">مرور و ارسال نهایی</div>
          <div class="review-count">مشاهده وضعیت کل فرم</div>
        </div>
        <button type="button" class="btn-edit" data-jump="${REVIEW_STEP}">برو</button>
      </div>
    `;
    drawerList.innerHTML = html;
    drawerList.querySelectorAll(".btn-edit").forEach((b) => {
      b.addEventListener("click", () => {
        state.step = Number(b.dataset.jump);
        saveState();
        drawerBackdrop.classList.remove("open");
        render();
      });
    });
    drawerBackdrop.classList.add("open");
  }

  document.getElementById("btnOpenMenu").addEventListener("click", openDrawer);
  document.getElementById("btnCloseMenu").addEventListener("click", () => drawerBackdrop.classList.remove("open"));
  drawerBackdrop.addEventListener("click", (e) => {
    if (e.target === drawerBackdrop) drawerBackdrop.classList.remove("open");
  });
  document.getElementById("btnResetForm").addEventListener("click", () => {
    if (confirm("آیا مطمئن هستید که می‌خواهید تمام پاسخ‌ها پاک شوند؟")) {
      state = defaultState();
      isSubmitted = false;
      saveState();
      drawerBackdrop.classList.remove("open");
      render();
    }
  });

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderLocked(message, showCodeInput) {
    bottomBar.style.display = "none";
    document.getElementById("btnOpenMenu").style.display = "none";
    progressLabel.textContent = "دسترسی محدود";
    progressPercent.textContent = "🔒";
    progressFill.style.width = "0%";

    stepContainer.innerHTML = `
      <div class="card" style="text-align:center; padding: 26px 18px;">
        <div class="success-icon" style="font-size:1.4rem;">🔒</div>
        <h2 style="margin:0 0 8px 0;font-size:1.12rem;font-weight:800;">دسترسی به این فرم محدود است</h2>
        <p style="margin:0 0 16px 0;font-size:0.88rem;color:#475569;">${escapeHtml(message)}</p>
        ${showCodeInput ? `
          <div style="max-width:320px;margin:0 auto 14px auto;">
            <input id="manualKeyInput" class="input-field" type="text" placeholder="کد دعوت اختصاصی (مثلاً RM-XXXXX)" style="text-align:center;margin-bottom:8px;" />
            <button type="button" id="btnVerifyKey" class="btn-next" style="width:100%;">ورود به فرم</button>
          </div>
        ` : ""}
        <div style="margin-top:12px;">
          <a class="contact-pill" href="https://t.me/${(cfg.TELEGRAM_SUPPORT || "@rmanteam").replace("@", "")}" target="_blank">دریافت لینک از تلگرام: ${escapeHtml(cfg.TELEGRAM_SUPPORT || "@rmanteam")}</a>
          <a class="contact-pill" href="https://wa.me/98${(cfg.WHATSAPP_SUPPORT || "09389412507").replace(/^0/, "")}" target="_blank">واتساپ: ${escapeHtml(cfg.WHATSAPP_SUPPORT || "09389412507")}</a>
        </div>
      </div>
    `;

    const btn = document.getElementById("btnVerifyKey");
    if (btn) {
      btn.addEventListener("click", () => {
        const val = (document.getElementById("manualKeyInput").value || "").trim();
        if (!val) return;
        window.location.search = "?key=" + encodeURIComponent(val);
      });
    }
  }

  async function init() {
    if (!inviteKey) {
      renderLocked("این فرم اختصاصی و یک‌بارمصرف است. لطفاً با لینک اختصاصی که برایتان ارسال شده وارد شوید یا کد دعوت خود را وارد کنید.", true);
      return;
    }

    bottomBar.style.display = "none";
    document.getElementById("btnOpenMenu").style.display = "none";
    progressLabel.textContent = "در حال بررسی لینک...";
    stepContainer.innerHTML = `<div class="card" style="text-align:center;padding:28px 16px;font-weight:700;">در حال بررسی اعتبار لینک اختصاصی...</div>`;

    try {
      const res = await fetch(`${cfg.APPS_SCRIPT_URL}?action=verify&key=${encodeURIComponent(inviteKey)}`);
      const data = await res.json();
      if (!data.valid) {
        renderLocked(data.reason || "این لینک معتبر نیست یا قبلاً استفاده شده است.", false);
        return;
      }
      if (data.clientHint && !state.clientName) {
        state.clientName = data.clientHint;
        saveState();
      }
      document.getElementById("btnOpenMenu").style.display = "inline-block";
      render();
    } catch {
      renderLocked("خطا در بررسی اعتبار لینک. لطفاً اتصال اینترنت را بررسی کرده و صفحه را رفرش کنید.", false);
    }
  }

  init();
})();
