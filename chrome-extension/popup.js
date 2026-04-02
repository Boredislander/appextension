/* ── App Filler — Popup Script ─────────────────────────────── */

let resume = null;
let allExpanded = false;

// ── Storage helpers ────────────────────────────────────────
function loadResume() {
  return new Promise(resolve => {
    chrome.storage.sync.get('resume', data => {
      resolve(data.resume || JSON.parse(JSON.stringify(DEFAULT_RESUME)));
    });
  });
}

function saveResume(data) {
  return new Promise(resolve => {
    chrome.storage.sync.set({ resume: data }, resolve);
  });
}

// ── Copy helper ────────────────────────────────────────────
function copyText(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    if (btn) {
      const orig = btn.textContent;
      btn.textContent = '✓';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove('copied');
      }, 1200);
    }
  });
}

function makeCopyBtn(text, label = 'Copy') {
  const btn = document.createElement('button');
  btn.className = 'btn-copy';
  btn.textContent = label;
  btn.addEventListener('click', e => { e.stopPropagation(); copyText(text, btn); });
  return btn;
}

// ── Status bar ─────────────────────────────────────────────
function showStatus(msg, type = '', ms = 3000) {
  const bar = document.getElementById('status-bar');
  bar.textContent = msg;
  bar.className = 'status-bar ' + type;
  bar.classList.remove('hidden');
  clearTimeout(bar._t);
  bar._t = setTimeout(() => bar.classList.add('hidden'), ms);
}

// ── Tab switching ──────────────────────────────────────────
function initTabs(selector, prefix) {
  document.querySelectorAll(selector).forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll(selector).forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const id = tab.dataset[prefix === 'data-tab' ? 'tab' : 'etab'];
      document.querySelectorAll(`[id^="${prefix === 'data-tab' ? 'tab-' : 'etab-'}"]`).forEach(el => {
        el.classList.toggle('hidden', el.id !== `${prefix === 'data-tab' ? 'tab' : 'etab'}-${id}`);
      });
    });
  });
}

// ── Render: Contact ────────────────────────────────────────
function renderContact() {
  const c = resume.contact;
  const fields = [
    ['Name', c.name],
    ['First', c.firstName],
    ['Last', c.lastName],
    ['Email', c.email],
    ['Phone', c.phone],
    ['Location', c.location],
    ['City', c.city],
    ['State', c.state],
    ['LinkedIn', c.linkedin],
  ];
  const el = document.getElementById('contact-list');
  el.innerHTML = '';
  fields.forEach(([label, value]) => {
    const row = document.createElement('div');
    row.className = 'contact-row';
    const lbl = document.createElement('span');
    lbl.className = 'contact-label';
    lbl.textContent = label;
    const val = document.createElement('span');
    val.className = value ? 'contact-value' : 'contact-value empty';
    val.textContent = value || '—';
    row.appendChild(lbl);
    row.appendChild(val);
    if (value) row.appendChild(makeCopyBtn(value));
    el.appendChild(row);
  });
}

// ── Render: Experience ─────────────────────────────────────
function renderExperience(filter = '') {
  const el = document.getElementById('experience-list');
  el.innerHTML = '';
  const query = filter.toLowerCase();
  resume.experience.forEach(exp => {
    if (query && !exp.title.toLowerCase().includes(query) && !exp.company.toLowerCase().includes(query)) return;

    const card = document.createElement('div');
    card.className = 'exp-card' + (allExpanded ? ' open' : '');
    card.dataset.id = exp.id;

    const header = document.createElement('div');
    header.className = 'exp-header';
    header.innerHTML = `
      <span class="exp-chevron">▶</span>
      <div class="exp-meta">
        <div class="exp-title">${exp.title}</div>
        <div class="exp-company">${exp.company}${exp.location ? ' · ' + exp.location : ''}</div>
        <div class="exp-dates">${exp.startDate} – ${exp.endDate}</div>
      </div>
    `;
    header.addEventListener('click', () => card.classList.toggle('open'));

    const body = document.createElement('div');
    body.className = 'exp-body';

    const bulletsHeader = document.createElement('div');
    bulletsHeader.className = 'bullets-header';
    const copyAllBtn = document.createElement('button');
    copyAllBtn.className = 'btn-copy-all';
    copyAllBtn.textContent = 'Copy All';
    copyAllBtn.addEventListener('click', () => {
      const text = exp.bullets.map(b => '• ' + b).join('\n');
      copyText(text, copyAllBtn);
    });
    bulletsHeader.appendChild(copyAllBtn);
    body.appendChild(bulletsHeader);

    exp.bullets.forEach(bullet => {
      const item = document.createElement('div');
      item.className = 'bullet-item';
      item.innerHTML = `<span class="bullet-dot">●</span><span class="bullet-text">${bullet}</span>`;
      item.addEventListener('click', () => {
        item.classList.add('copied-flash');
        copyText(bullet);
        setTimeout(() => item.classList.remove('copied-flash'), 700);
      });
      body.appendChild(item);
    });

    card.appendChild(header);
    card.appendChild(body);
    el.appendChild(card);
  });
}

// ── Render: Education ──────────────────────────────────────
function renderEducation() {
  const el = document.getElementById('education-list');
  el.innerHTML = '';
  resume.education.forEach(edu => {
    const card = document.createElement('div');
    card.className = 'edu-card';
    card.innerHTML = `
      <div class="edu-degree">${edu.degree}</div>
      <div class="edu-school">${edu.school}</div>
      ${edu.field ? `<div class="edu-field">${edu.field}</div>` : ''}
      <div class="edu-meta">
        ${edu.location ? `<span>${edu.location}</span>` : ''}
        ${edu.graduationDate ? `<span>Grad: ${edu.graduationDate}</span>` : ''}
      </div>
    `;
    const copyBtn = makeCopyBtn(`${edu.degree}${edu.field ? ', ' + edu.field : ''} — ${edu.school}`);
    copyBtn.style.marginTop = '8px';
    card.appendChild(copyBtn);
    el.appendChild(card);
  });
}

// ── Render: Skills ─────────────────────────────────────────
function renderSkills() {
  const pillsEl = document.getElementById('skills-pills');
  pillsEl.innerHTML = '';
  const pills = document.createElement('div');
  pills.className = 'skills-pills';
  resume.skills.forEach(skill => {
    const pill = document.createElement('span');
    pill.className = 'skill-pill';
    pill.textContent = skill;
    pill.title = 'Click to copy';
    pill.addEventListener('click', () => {
      pill.classList.add('copied');
      copyText(skill);
      setTimeout(() => pill.classList.remove('copied'), 1200);
    });
    pills.appendChild(pill);
  });
  pillsEl.appendChild(pills);

  document.getElementById('btn-copy-skills').addEventListener('click', function () {
    copyText(resume.skills.join(', '), this);
  });

  const certsEl = document.getElementById('certs-list');
  certsEl.innerHTML = '';
  resume.certifications.forEach(cert => {
    const row = document.createElement('div');
    row.className = 'cert-row';
    row.innerHTML = `
      <div class="cert-info">
        <div class="cert-name">${cert.name}</div>
        <div class="cert-org">${cert.org}</div>
        <div class="cert-date">${cert.date}</div>
      </div>
    `;
    row.appendChild(makeCopyBtn(cert.name));
    certsEl.appendChild(row);
  });
}

// ── Render: Summary ────────────────────────────────────────
function renderSummary() {
  document.getElementById('summary-text').textContent = resume.summary;
  document.getElementById('btn-copy-summary').addEventListener('click', function () {
    copyText(resume.summary, this);
  });
}

// ── Render all view tabs ───────────────────────────────────
function renderAll() {
  renderContact();
  renderExperience();
  renderEducation();
  renderSkills();
  renderSummary();
}

// ── Editor: Contact ────────────────────────────────────────
function renderEditorContact() {
  const el = document.getElementById('editor-contact');
  const c = resume.contact;
  el.innerHTML = '';
  const fields = [
    ['name', 'Full Name', c.name],
    ['firstName', 'First Name', c.firstName],
    ['lastName', 'Last Name', c.lastName],
    ['email', 'Email', c.email],
    ['phone', 'Phone', c.phone],
    ['location', 'Location (City, ST)', c.location],
    ['city', 'City', c.city],
    ['state', 'State', c.state],
    ['zip', 'ZIP', c.zip],
    ['linkedin', 'LinkedIn URL', c.linkedin],
  ];
  fields.forEach(([key, label, val]) => {
    const grp = document.createElement('div');
    grp.className = 'form-group';
    grp.innerHTML = `<label class="form-label">${label}</label>
      <input class="form-input" data-key="${key}" value="${val || ''}">`;
    el.appendChild(grp);
  });
}

function collectEditorContact() {
  document.querySelectorAll('#editor-contact .form-input').forEach(inp => {
    resume.contact[inp.dataset.key] = inp.value;
  });
}

// ── Editor: Experience ─────────────────────────────────────
function renderEditorExperience() {
  const el = document.getElementById('editor-experience');
  el.innerHTML = '';
  resume.experience.forEach((exp, idx) => {
    const card = document.createElement('div');
    card.className = 'editor-card';
    card.dataset.expIdx = idx;
    card.innerHTML = `
      <div class="editor-card-header">
        <span class="editor-card-title">Position ${idx + 1}</span>
        <button class="btn-danger" data-remove-exp="${idx}">Remove</button>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Job Title</label>
          <input class="form-input" data-field="title" value="${exp.title || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Company</label>
          <input class="form-input" data-field="company" value="${exp.company || ''}">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Start Date</label>
          <input class="form-input" data-field="startDate" value="${exp.startDate || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">End Date</label>
          <input class="form-input" data-field="endDate" value="${exp.endDate || ''}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Location</label>
        <input class="form-input" data-field="location" value="${exp.location || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Bullets (one per line)</label>
        <textarea class="form-textarea" data-field="bullets" rows="5">${(exp.bullets || []).join('\n')}</textarea>
      </div>
    `;
    card.querySelector('[data-remove-exp]').addEventListener('click', () => {
      resume.experience.splice(idx, 1);
      renderEditorExperience();
    });
    el.appendChild(card);
  });
}

function collectEditorExperience() {
  document.querySelectorAll('#editor-experience .editor-card').forEach((card, idx) => {
    const exp = resume.experience[idx];
    if (!exp) return;
    card.querySelectorAll('[data-field]').forEach(inp => {
      if (inp.dataset.field === 'bullets') {
        exp.bullets = inp.value.split('\n').map(s => s.trim()).filter(Boolean);
      } else {
        exp[inp.dataset.field] = inp.value;
      }
    });
  });
}

// ── Editor: Education ──────────────────────────────────────
function renderEditorEducation() {
  const el = document.getElementById('editor-education');
  el.innerHTML = '';
  resume.education.forEach((edu, idx) => {
    const card = document.createElement('div');
    card.className = 'editor-card';
    card.dataset.eduIdx = idx;
    card.innerHTML = `
      <div class="editor-card-header">
        <span class="editor-card-title">Education ${idx + 1}</span>
        <button class="btn-danger" data-remove-edu="${idx}">Remove</button>
      </div>
      <div class="form-group">
        <label class="form-label">School</label>
        <input class="form-input" data-field="school" value="${edu.school || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Degree</label>
        <input class="form-input" data-field="degree" value="${edu.degree || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Field of Study</label>
        <input class="form-input" data-field="field" value="${edu.field || ''}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Location</label>
          <input class="form-input" data-field="location" value="${edu.location || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Graduation Date</label>
          <input class="form-input" data-field="graduationDate" value="${edu.graduationDate || ''}">
        </div>
      </div>
    `;
    card.querySelector('[data-remove-edu]').addEventListener('click', () => {
      resume.education.splice(idx, 1);
      renderEditorEducation();
    });
    el.appendChild(card);
  });
}

function collectEditorEducation() {
  document.querySelectorAll('#editor-education .editor-card').forEach((card, idx) => {
    const edu = resume.education[idx];
    if (!edu) return;
    card.querySelectorAll('[data-field]').forEach(inp => {
      edu[inp.dataset.field] = inp.value;
    });
  });
}

// ── Editor: Skills ─────────────────────────────────────────
function renderEditorSkills() {
  const el = document.getElementById('editor-skills');
  el.innerHTML = `
    <div class="form-group">
      <label class="form-label">Skills (one per line)</label>
      <textarea id="editor-skills-ta" class="form-textarea" rows="8">${resume.skills.join('\n')}</textarea>
    </div>
    <div id="editor-certs-section">
      <div class="section-header" style="margin-bottom:8px">
        <span class="section-title">Certifications</span>
        <button id="btn-add-cert" class="btn-sm">+ Add</button>
      </div>
      <div id="editor-certs-list"></div>
    </div>
  `;
  renderEditorCerts();
  document.getElementById('btn-add-cert').addEventListener('click', () => {
    resume.certifications.push({ id: 'cert' + Date.now(), name: '', org: '', date: '' });
    renderEditorCerts();
  });
}

function renderEditorCerts() {
  const el = document.getElementById('editor-certs-list');
  el.innerHTML = '';
  resume.certifications.forEach((cert, idx) => {
    const card = document.createElement('div');
    card.className = 'editor-card';
    card.dataset.certIdx = idx;
    card.innerHTML = `
      <div class="editor-card-header">
        <span class="editor-card-title">Cert ${idx + 1}</span>
        <button class="btn-danger" data-remove-cert="${idx}">Remove</button>
      </div>
      <div class="form-group">
        <label class="form-label">Name</label>
        <input class="form-input" data-field="name" value="${cert.name || ''}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Issuing Org</label>
          <input class="form-input" data-field="org" value="${cert.org || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Date</label>
          <input class="form-input" data-field="date" value="${cert.date || ''}">
        </div>
      </div>
    `;
    card.querySelector('[data-remove-cert]').addEventListener('click', () => {
      resume.certifications.splice(idx, 1);
      renderEditorCerts();
    });
    el.appendChild(card);
  });
}

function collectEditorSkills() {
  const ta = document.getElementById('editor-skills-ta');
  if (ta) resume.skills = ta.value.split('\n').map(s => s.trim()).filter(Boolean);
  document.querySelectorAll('#editor-certs-list .editor-card').forEach((card, idx) => {
    const cert = resume.certifications[idx];
    if (!cert) return;
    card.querySelectorAll('[data-field]').forEach(inp => {
      cert[inp.dataset.field] = inp.value;
    });
  });
}

// ── Editor: Summary ────────────────────────────────────────
function renderEditorSummary() {
  const el = document.getElementById('editor-summary');
  el.innerHTML = `
    <div class="form-group">
      <label class="form-label">Professional Summary</label>
      <textarea id="editor-summary-ta" class="form-textarea" rows="10">${resume.summary || ''}</textarea>
    </div>
  `;
}

function collectEditorSummary() {
  const ta = document.getElementById('editor-summary-ta');
  if (ta) resume.summary = ta.value;
}

// ── Collect all editor data ────────────────────────────────
function collectAll() {
  collectEditorContact();
  collectEditorExperience();
  collectEditorEducation();
  collectEditorSkills();
  collectEditorSummary();
}

// ── Fill / Scan ────────────────────────────────────────────
function sendToContent(action, data) {
  return new Promise(resolve => {
    chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
      if (!tabs[0]) return resolve({ error: 'No active tab' });
      chrome.tabs.sendMessage(tabs[0].id, { action, resume: data }, resp => {
        if (chrome.runtime.lastError) {
          resolve({ error: chrome.runtime.lastError.message });
        } else {
          resolve(resp || {});
        }
      });
    });
  });
}

// ── Init ───────────────────────────────────────────────────
async function init() {
  resume = await loadResume();
  renderAll();

  // View tabs
  initTabs('[data-tab]', 'data-tab');

  // Editor tabs
  document.querySelectorAll('[data-etab]').forEach(tab => {
    tab.addEventListener('click', () => {
      // collect current editor state before switching
      collectAll();
      document.querySelectorAll('[data-etab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const id = tab.dataset.etab;
      document.querySelectorAll('[id^="etab-"]').forEach(el => {
        el.classList.toggle('hidden', el.id !== `etab-${id}`);
      });
    });
  });

  // Edit button
  document.getElementById('btn-edit').addEventListener('click', () => {
    renderEditorContact();
    renderEditorExperience();
    renderEditorEducation();
    renderEditorSkills();
    renderEditorSummary();
    document.getElementById('view-main').classList.add('hidden');
    document.getElementById('view-editor').classList.remove('hidden');
    // Reset editor tabs
    document.querySelectorAll('[data-etab]').forEach((t, i) => t.classList.toggle('active', i === 0));
    document.querySelectorAll('[id^="etab-"]').forEach((el, i) => el.classList.toggle('hidden', i !== 0));
  });

  // Back button
  document.getElementById('btn-back').addEventListener('click', () => {
    collectAll();
    document.getElementById('view-editor').classList.add('hidden');
    document.getElementById('view-main').classList.remove('hidden');
    renderAll();
  });

  // Save button
  document.getElementById('btn-save').addEventListener('click', async () => {
    collectAll();
    await saveResume(resume);
    document.getElementById('view-editor').classList.add('hidden');
    document.getElementById('view-main').classList.remove('hidden');
    renderAll();
    showStatus('Resume saved ✓', 'success');
  });

  // Add buttons
  document.getElementById('btn-add-exp').addEventListener('click', () => {
    collectEditorExperience();
    resume.experience.unshift({ id: 'exp' + Date.now(), title: '', company: '', location: '', startDate: '', endDate: '', bullets: [] });
    renderEditorExperience();
  });
  document.getElementById('btn-add-edu').addEventListener('click', () => {
    collectEditorEducation();
    resume.education.unshift({ id: 'edu' + Date.now(), school: '', degree: '', field: '', location: '', graduationDate: '' });
    renderEditorEducation();
  });

  // Search experience
  document.getElementById('search-exp').addEventListener('input', e => {
    renderExperience(e.target.value);
  });

  // Expand/Collapse all
  document.getElementById('btn-expand-all').addEventListener('click', function () {
    allExpanded = !allExpanded;
    this.textContent = allExpanded ? 'Collapse All' : 'Expand All';
    this.classList.toggle('active', allExpanded);
    document.querySelectorAll('.exp-card').forEach(card => {
      card.classList.toggle('open', allExpanded);
    });
  });

  // Fill page
  document.getElementById('btn-fill').addEventListener('click', async () => {
    const btn = document.getElementById('btn-fill');
    btn.textContent = 'Filling…';
    btn.disabled = true;
    const resp = await sendToContent('fill', resume);
    btn.textContent = 'Fill This Page';
    btn.disabled = false;
    if (resp.error) {
      showStatus('Error: ' + resp.error, 'error');
    } else {
      showStatus(`Filled ${resp.filled || 0} field${resp.filled !== 1 ? 's' : ''} ✓`, 'success');
    }
  });

  // Scan
  document.getElementById('btn-scan').addEventListener('click', async () => {
    const btn = document.getElementById('btn-scan');
    btn.textContent = 'Scanning…';
    btn.disabled = true;
    const resp = await sendToContent('scan', resume);
    btn.textContent = 'Scan Fields';
    btn.disabled = false;
    if (resp.error) {
      showStatus('Error: ' + resp.error, 'error');
    } else {
      showStatus(`Found ${resp.count || 0} fillable field${resp.count !== 1 ? 's' : ''}`);
    }
  });
}

document.addEventListener('DOMContentLoaded', init);
