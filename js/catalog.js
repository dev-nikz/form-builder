// Every field type the builder knows about. The palette, the drop logic and the
// options panel all read from this one object so nothing drifts out of sync.
//
//   group   - which heading the tile sits under in the palette
//   icon    - key into ICON_PATHS
//   opts    - which controls show up in the Field Options panel
//   make    - returns the default config object for a freshly dropped field
//   preview - returns the inner HTML shown on the canvas card

const CATALOG = {
  // ---- Input fields -------------------------------------------------------
  text: {
    label: 'Text Input', group: 'Input fields', icon: 'text',
    opts: ['label', 'placeholder', 'minmax', 'default', 'required', 'css'],
    make: () => ({ placeholder: 'Enter text', defaultValue: '', minChars: '', maxChars: '' }),
    preview: f => inputPreview(f, 'text'),
  },
  textarea: {
    label: 'Text Area', group: 'Input fields', icon: 'textarea',
    opts: ['label', 'placeholder', 'minmax', 'required', 'css'],
    make: () => ({ placeholder: 'Enter text', minChars: '', maxChars: '' }),
    preview: f => `${labelHTML(f)}<textarea class="ctl" rows="3" placeholder="${esc(f.placeholder)}" readonly tabindex="-1"></textarea>`,
  },
  number: {
    label: 'Number Input', group: 'Input fields', icon: 'number',
    opts: ['label', 'placeholder', 'default', 'required', 'css'],
    make: () => ({ placeholder: '0', defaultValue: '' }),
    preview: f => inputPreview(f, 'number'),
  },
  email: {
    label: 'Email Input', group: 'Input fields', icon: 'email',
    opts: ['label', 'placeholder', 'default', 'required', 'css'],
    make: () => ({ placeholder: 'name@example.com', defaultValue: '' }),
    preview: f => inputPreview(f, 'email'),
  },
  phone: {
    label: 'Phone Input', group: 'Input fields', icon: 'phone',
    opts: ['label', 'placeholder', 'required', 'css'],
    make: () => ({ placeholder: '+1 (555) 000-0000' }),
    preview: f => inputPreview(f, 'tel'),
  },
  dropdown: {
    label: 'Dropdown', group: 'Input fields', icon: 'dropdown',
    opts: ['label', 'choices', 'required', 'css'],
    make: () => ({ options: ['Option 1', 'Option 2', 'Option 3'] }),
    preview: f => {
      const opts = (f.options || []).map(o => `<option>${esc(o)}</option>`).join('');
      return `${labelHTML(f)}<select class="ctl" disabled tabindex="-1"><option value="" hidden>Select…</option>${opts}</select>`;
    },
  },
  radio: {
    label: 'Radio Buttons', group: 'Input fields', icon: 'radio',
    opts: ['label', 'choices', 'required', 'css'],
    make: () => ({ options: ['Option 1', 'Option 2', 'Option 3'] }),
    preview: f => choicePreview(f, 'radio'),
  },
  checkbox: {
    label: 'Checkboxes', group: 'Input fields', icon: 'checkbox',
    opts: ['label', 'choices', 'required', 'css'],
    make: () => ({ options: ['Option 1', 'Option 2', 'Option 3'] }),
    preview: f => choicePreview(f, 'checkbox'),
  },
  date: {
    label: 'Date Picker', group: 'Input fields', icon: 'date',
    opts: ['label', 'required', 'css'],
    make: () => ({}),
    preview: f => inputPreview(f, 'date'),
  },
  file: {
    label: 'File Upload', group: 'Input fields', icon: 'file',
    opts: ['label', 'required', 'css'],
    make: () => ({}),
    preview: f => `${labelHTML(f)}<div class="ctl ctl--file">${icon('file')}<span>Click to upload or drag a file here</span></div>`,
  },

  // ---- Layout / structural ------------------------------------------------
  title: {
    label: 'Title', group: 'Layout', icon: 'title',
    opts: ['label', 'css'],
    make: () => ({ label: 'Section title' }),
    preview: f => `<h3 class="fld-title">${esc(f.label)}</h3>`,
  },
  description: {
    label: 'Description', group: 'Layout', icon: 'description',
    opts: ['label', 'css'],
    make: () => ({ label: 'Some helper text that explains this section to the person filling the form.' }),
    preview: f => `<p class="fld-desc">${esc(f.label)}</p>`,
  },
  newline: {
    label: 'New Line', group: 'Layout', icon: 'newline',
    opts: ['css'],
    make: () => ({ label: 'New line' }),
    preview: () => `<div class="fld-rule"><span></span><em>line break</em><span></span></div>`,
  },
  pagebreak: {
    label: 'Page Break', group: 'Layout', icon: 'pagebreak',
    opts: ['css'],
    make: () => ({ label: 'Page break' }),
    preview: () => `<div class="fld-rule fld-rule--page"><span></span><em>page break</em><span></span></div>`,
  },
  hidden: {
    label: 'Hidden Field', group: 'Layout', icon: 'hidden',
    opts: ['label', 'default', 'css'],
    make: () => ({ label: 'Hidden field', defaultValue: '' }),
    preview: f => `<div class="fld-hidden">${icon('hidden')}<div><strong>${esc(f.label)}</strong><small>value: <code>${esc(f.defaultValue || '—')}</code></small></div></div>`,
  },

  // ---- Location -----------------------------------------------------------
  state: {
    label: 'State', group: 'Location', icon: 'location',
    opts: ['label', 'required', 'css'],
    make: () => ({ label: 'State' }),
    preview: f => `${labelHTML(f)}<select class="ctl" disabled tabindex="-1"><option>Select a state…</option></select>`,
  },
  city: {
    label: 'City', group: 'Location', icon: 'location',
    opts: ['label', 'required', 'css'],
    make: () => ({ label: 'City' }),
    preview: f => `${labelHTML(f)}<select class="ctl" disabled tabindex="-1"><option>Select a city…</option></select>`,
  },
  statecity: {
    label: 'State & City', group: 'Location', icon: 'location',
    opts: ['label', 'required', 'css'],
    make: () => ({ label: 'Location' }),
    preview: f => `${labelHTML(f)}<div class="fld-row"><select class="ctl" disabled tabindex="-1"><option>State…</option></select><select class="ctl" disabled tabindex="-1"><option>City…</option></select></div>`,
  },
};

// ---- shared preview helpers -----------------------------------------------
function esc(v) {
  return String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function labelHTML(f) {
  return `<label class="fld-label">${esc(f.label)}${f.required ? '<span class="req">*</span>' : ''}</label>`;
}

function inputPreview(f, type) {
  const val = f.defaultValue ? ` value="${esc(f.defaultValue)}"` : '';
  return `${labelHTML(f)}<input class="ctl" type="${type}" placeholder="${esc(f.placeholder || '')}"${val} readonly tabindex="-1">`;
}

function choicePreview(f, type) {
  const rows = (f.options || []).map(o =>
    `<label class="choice"><input type="${type}" disabled tabindex="-1"><span>${esc(o)}</span></label>`
  ).join('');
  return `${labelHTML(f)}<div class="fld-choices">${rows}</div>`;
}

// Builds the config object for a brand new field of the given type.
function buildField(type) {
  const def = CATALOG[type];
  return Object.assign(
    {
      id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      type,
      label: def.label,
      required: false,
      cssClass: '',
    },
    def.make()
  );
}
