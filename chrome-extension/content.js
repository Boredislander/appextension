/* ── App Filler — Content Script ───────────────────────────── */
/* Scans form fields and auto-fills with resume data.
   Covers: Workday, Greenhouse, Lever, iCIMS, Taleo patterns. */

// ── Field value setter (React/Vue/Angular compatible) ──────
function nativeSet(el, value) {
  try {
    // Text inputs and textareas
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      const proto = el.tagName === 'INPUT'
        ? window.HTMLInputElement.prototype
        : window.HTMLTextAreaElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, value);
    } else if (el.tagName === 'SELECT') {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
      setter.call(el, value);
    }
    el.dispatchEvent(new Event('input',  { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur',   { bubbles: true }));
    el.style.outline = '2px solid #22c55e';
    el.style.outlineOffset = '1px';
    setTimeout(() => { el.style.outline = ''; el.style.outlineOffset = ''; }, 2000);
    return true;
  } catch (e) {
    return false;
  }
}

// ── Get label text for a field ────────────────────────────
function getFieldLabel(el) {
  const parts = [];
  // aria-label
  const aria = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
  if (aria) parts.push(aria);
  // placeholder
  if (el.placeholder) parts.push(el.placeholder);
  // associated <label>
  if (el.id) {
    const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (label) parts.push(label.textContent.trim());
  }
  // name / id
  if (el.name) parts.push(el.name);
  if (el.id) parts.push(el.id);
  // Workday data-automation-id
  const auto = el.getAttribute('data-automation-id') || el.getAttribute('data-field-id') || el.getAttribute('data-testid');
  if (auto) parts.push(auto);
  // parent label
  const parentLabel = el.closest('label');
  if (parentLabel) parts.push(parentLabel.textContent.trim());
  // preceding label sibling
  let prev = el.previousElementSibling;
  while (prev && parts.length < 5) {
    if (prev.tagName === 'LABEL' || prev.tagName === 'SPAN' || prev.tagName === 'DIV') {
      const t = prev.textContent.trim();
      if (t.length < 80) parts.push(t);
    }
    prev = prev.previousElementSibling;
  }
  return parts.join(' ').toLowerCase();
}

// ── Keyword map → resume field ────────────────────────────
// Returns { value } or null
function matchField(label, resume) {
  const l = label.toLowerCase();
  const c = resume.contact;

  // ── Contact ──
  if (/\bfirst[\s_-]?name\b|firstname|fname|given[\s_-]?name|preferred[\s_-]?name/.test(l))
    return c.firstName;
  if (/\blast[\s_-]?name\b|lastname|lname|family[\s_-]?name|surname/.test(l))
    return c.lastName;
  if (/\bfull[\s_-]?name\b|your[\s_-]?name\b|applicant[\s_-]?name\b|legalname/.test(l)
      || (l.includes('name') && !l.includes('first') && !l.includes('last') && !l.includes('company') && !l.includes('school') && !l.includes('employer') && !l.includes('university') && !l.includes('institution')))
    return c.name;
  if (/\bemail\b|e-mail|emailaddress/.test(l))
    return c.email;
  if (/\bphone\b|\bmobile\b|\bcell\b|telephone|phonenumber/.test(l))
    return c.phone;
  if (/\bcity\b|municipality/.test(l) && !/company|school|university|employer/.test(l))
    return c.city;
  if (/\bstate\b|province|region/.test(l) && !l.includes('united') && !/company|school|university/.test(l))
    return c.state;
  if (/\bzip\b|postal/.test(l))
    return c.zip || '';
  if (/\bcountry\b/.test(l))
    return c.country || 'United States';
  if (/\baddress\b|street/.test(l) && !l.includes('email'))
    return c.location;
  if (/\blocation\b/.test(l) && !l.includes('job') && !l.includes('work') && !l.includes('remote'))
    return c.location;
  if (/linkedin/.test(l))
    return c.linkedin || '';

  // ── Current position ──
  const cur = resume.experience[0] || {};
  if (/current[\s_-]?title|job[\s_-]?title|position[\s_-]?title|current[\s_-]?position|title\b/.test(l)
      && !l.includes('courtesy') && !l.includes('salutation'))
    return cur.title || '';
  if (/current[\s_-]?company|current[\s_-]?employer|employer\b|company\b|organization\b/.test(l)
      && !l.includes('school') && !l.includes('university'))
    return cur.company || '';
  if (/years[\s_-]?of[\s_-]?exp|experience[\s_-]?years|how[\s_-]?many[\s_-]?years/.test(l))
    return '12'; // total years

  // ── Education ──
  const edu = resume.education[0] || {};
  if (/\bschool\b|university|college|institution|alma[\s_-]?mater/.test(l))
    return edu.school || '';
  if (/\bdegree\b|degree[\s_-]?type|highest[\s_-]?degree/.test(l))
    return edu.degree || '';
  if (/\bmajor\b|field[\s_-]?of[\s_-]?study|area[\s_-]?of[\s_-]?study|concentration/.test(l))
    return edu.field || '';

  // ── Summary / Cover ──
  if (/\bsummary\b|professional[\s_-]?summary|career[\s_-]?summary|about[\s_-]?yourself|about[\s_-]?you\b|cover[\s_-]?letter|motivation[\s_-]?letter|why[\s_-]?apply/.test(l))
    return resume.summary;

  return null;
}

// ── Scan visible form fields ──────────────────────────────
function scanFields() {
  const selectors = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), textarea, select';
  return Array.from(document.querySelectorAll(selectors)).filter(el => {
    if (el.offsetParent === null) return false; // hidden
    if (el.disabled || el.readOnly) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

// ── Fill fields ────────────────────────────────────────────
function fillFields(resume) {
  const fields = scanFields();
  let filled = 0;
  fields.forEach(el => {
    const label = getFieldLabel(el);
    if (!label) return;
    const value = matchField(label, resume);
    if (value === null || value === undefined || value === '') return;
    if (el.tagName === 'SELECT') {
      // Try to find matching option
      const opts = Array.from(el.options);
      const match = opts.find(o =>
        o.text.toLowerCase().includes(value.toLowerCase()) ||
        o.value.toLowerCase().includes(value.toLowerCase())
      );
      if (match) {
        if (nativeSet(el, match.value)) filled++;
      }
    } else {
      if (nativeSet(el, value)) filled++;
    }
  });
  return filled;
}

// ── Scan count ─────────────────────────────────────────────
function countFillable(resume) {
  const fields = scanFields();
  let count = 0;
  fields.forEach(el => {
    const label = getFieldLabel(el);
    if (!label) return;
    const value = matchField(label, resume);
    if (value !== null && value !== undefined && value !== '') count++;
  });
  return count;
}

// ── Message listener ────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.action === 'fill') {
    try {
      const filled = fillFields(msg.resume);
      sendResponse({ filled });
    } catch (e) {
      sendResponse({ error: e.message, filled: 0 });
    }
  } else if (msg.action === 'scan') {
    try {
      const count = countFillable(msg.resume);
      sendResponse({ count });
    } catch (e) {
      sendResponse({ error: e.message, count: 0 });
    }
  }
  return true; // keep channel open for async
});
