// Form Builder — all the interaction lives here.
// State is a plain object; everything re-renders from it. Drag and drop uses the
// native HTML5 API (no library) so the whole thing runs straight off the file system.

const STORAGE_KEY = 'formBuilder.v1';

const state = {
  title: 'Untitled form',
  submitUrl: '/forms/submit',
  fields: [],
  selectedId: null,
};

let undoStack = [];
let redoStack = [];
let beforeEdit = null; // snapshot captured while a text field has focus

// ---- tiny DOM helpers ------------------------------------------------------
const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];

// ===========================================================================
//  Persistence + history
// ===========================================================================
function serialize() {
  return JSON.stringify({ title: state.title, submitUrl: state.submitUrl, fields: state.fields });
}

function save() {
  localStorage.setItem(STORAGE_KEY, serialize());
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    state.title = data.title ?? state.title;
    state.submitUrl = data.submitUrl ?? state.submitUrl;
    state.fields = Array.isArray(data.fields) ? data.fields : [];
  } catch (e) {
    console.warn('Could not read saved form, starting fresh.', e);
  }
}

// Call right before a structural change so it can be undone.
function record() {
  undoStack.push(serialize());
  if (undoStack.length > 60) undoStack.shift();
  redoStack = [];
  refreshHistoryButtons();
}

function applySnapshot(json) {
  const data = JSON.parse(json);
  state.title = data.title;
  state.submitUrl = data.submitUrl;
  state.fields = data.fields;
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(serialize());
  applySnapshot(undoStack.pop());
  if (!state.fields.some(f => f.id === state.selectedId)) state.selectedId = null;
  save();
  renderAll();
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(serialize());
  applySnapshot(redoStack.pop());
  save();
  renderAll();
}

function refreshHistoryButtons() {
  $('#btnUndo').disabled = undoStack.length === 0;
  $('#btnRedo').disabled = redoStack.length === 0;
}

// ===========================================================================
//  Field operations
// ===========================================================================
function addField(type, index) {
  record();
  const field = buildField(type);
  if (index == null || index > state.fields.length) index = state.fields.length;
  state.fields.splice(index, 0, field);
  state.selectedId = field.id;
  $('#subAdd').classList.remove('active'); // jump straight to options after a drop
  selectSubTab('options');
  save();
  renderAll();
}

function duplicateField(id) {
  const i = state.fields.findIndex(f => f.id === id);
  if (i < 0) return;
  record();
  const copy = JSON.parse(JSON.stringify(state.fields[i]));
  copy.id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  state.fields.splice(i + 1, 0, copy);
  state.selectedId = copy.id;
  save();
  renderAll();
}

function deleteField(id) {
  const i = state.fields.findIndex(f => f.id === id);
  if (i < 0) return;
  record();
  state.fields.splice(i, 1);
  if (state.selectedId === id) {
    state.selectedId = null;
    selectSubTab('add');
  }
  save();
  renderAll();
}

function moveField(id, toIndex) {
  const from = state.fields.findIndex(f => f.id === id);
  if (from < 0) return;
  record();
  const [item] = state.fields.splice(from, 1);
  if (from < toIndex) toIndex--;
  state.fields.splice(toIndex, 0, item);
  save();
  renderAll();
}

function selectField(id) {
  state.selectedId = id;
  selectSubTab('options');
  renderAll();
}

// ===========================================================================
//  Rendering
// ===========================================================================
function renderAll() {
  renderCanvas();
  renderOptions();
  refreshHistoryButtons();
  $('#titleCount').textContent = `${state.title.length}/200`;
}

function renderCanvas() {
  const canvas = $('#canvas');
  if (!state.fields.length) {
    canvas.innerHTML = `<div class="empty" id="emptyState">
        ${icon('grid', 'empty__icon')}
        <p>Drag elements from the right panel to build your form ${icon('arrow', 'inline')}</p>
        <span>Your form is empty for now.</span>
      </div>`;
    return;
  }

  canvas.innerHTML = state.fields.map(f => {
    const def = CATALOG[f.type];
    const selected = f.id === state.selectedId ? ' is-selected' : '';
    return `
      <div class="field-card${selected}" data-id="${f.id}">
        <div class="field-card__bar">
          <button class="field-card__handle" data-act="move" title="Drag to reorder">${icon('move', 'w4')}</button>
          <span class="field-card__name">${icon(def.icon, 'w4 muted')}${esc(def.label)}</span>
          <div class="field-card__actions">
            <button data-act="edit" title="Edit">${icon('pencil', 'w4')}</button>
            <button data-act="duplicate" title="Duplicate">${icon('duplicate', 'w4')}</button>
            <button data-act="delete" class="danger" title="Delete">${icon('trash', 'w4')}</button>
          </div>
        </div>
        <div class="field-card__body">${def.preview(f)}</div>
        <div class="field-card__confirm" hidden>
          <span>Remove this field?</span>
          <button data-act="confirm-delete" class="btn-danger-sm">Delete</button>
          <button data-act="cancel-delete" class="btn-ghost-sm">Cancel</button>
        </div>
      </div>`;
  }).join('');
}

function renderOptions() {
  const body = $('#optionsBody');
  const field = state.fields.find(f => f.id === state.selectedId);

  if (!field) {
    body.innerHTML = `<div class="hint">Select a field on the canvas (or drop a new one) to edit its options.</div>`;
    return;
  }

  const def = CATALOG[field.type];
  const opts = def.opts;
  const rows = [];

  rows.push(`<div class="opt-head">${icon(def.icon, 'w4')} <strong>${esc(def.label)}</strong></div>`);

  if (opts.includes('label')) {
    rows.push(textRow('Label', 'label', field.label));
  }
  if (opts.includes('placeholder')) {
    rows.push(textRow('Placeholder', 'placeholder', field.placeholder || ''));
  }
  if (opts.includes('minmax')) {
    rows.push(`<div class="opt-row two">
        <label>Min characters<input type="number" min="0" data-opt="minChars" value="${esc(field.minChars ?? '')}"></label>
        <label>Max characters<input type="number" min="0" data-opt="maxChars" value="${esc(field.maxChars ?? '')}"></label>
      </div>`);
  }
  if (opts.includes('default')) {
    rows.push(textRow('Default value', 'defaultValue', field.defaultValue || ''));
  }
  if (opts.includes('choices')) {
    rows.push(choiceEditor(field));
  }
  if (opts.includes('css')) {
    rows.push(textRow('CSS class', 'cssClass', field.cssClass || '', 'e.g. col-span-2'));
  }
  if (opts.includes('required')) {
    rows.push(`<label class="opt-toggle">
        <input type="checkbox" data-opt="required" ${field.required ? 'checked' : ''}>
        <span>Required field</span>
      </label>`);
  }

  rows.push(`<button class="btn-remove" data-act="remove-from-panel">${icon('trash', 'w4')} Remove element</button>`);

  body.innerHTML = rows.join('');
}

function textRow(label, key, value, placeholder = '') {
  return `<label class="opt-row"><span>${label}</span>
      <input type="text" data-opt="${key}" value="${esc(value)}" placeholder="${esc(placeholder)}"></label>`;
}

function choiceEditor(field) {
  const rows = (field.options || []).map((o, i) => `
    <div class="choice-edit">
      <input type="text" data-choice="${i}" value="${esc(o)}">
      <button data-act="remove-choice" data-i="${i}" title="Remove">${icon('x', 'w4')}</button>
    </div>`).join('');
  return `<div class="opt-row"><span>Options</span>
      <div class="choice-list">${rows}</div>
      <button class="btn-add-choice" data-act="add-choice">${icon('plus', 'w4')} Add option</button>
    </div>`;
}

// ===========================================================================
//  Tabs
// ===========================================================================
function selectSubTab(which) {
  $$('.subtab').forEach(t => t.classList.toggle('active', t.dataset.sub === which));
  $('#subAdd').hidden = which !== 'add';
  $('#subOptions').hidden = which !== 'options';
}

function selectMainTab(which) {
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === which));
  $('#panel-editor').hidden = which !== 'editor';
  $('#panel-settings').hidden = which !== 'settings';
}

// ===========================================================================
//  Drag and drop
// ===========================================================================
let dragKind = null;   // 'new' | 'move'
let dragPayload = null; // type string or field id

function indexFromY(y) {
  const cards = $$('#canvas .field-card');
  for (let i = 0; i < cards.length; i++) {
    const r = cards[i].getBoundingClientRect();
    if (y < r.top + r.height / 2) return i;
  }
  return cards.length;
}

function showMarker(y) {
  let marker = $('#dropMarker');
  if (!marker) {
    marker = document.createElement('div');
    marker.id = 'dropMarker';
    marker.className = 'drop-marker';
  }
  const cards = $$('#canvas .field-card');
  const idx = indexFromY(y);
  if (idx >= cards.length) $('#canvas').appendChild(marker);
  else $('#canvas').insertBefore(marker, cards[idx]);
}

function clearMarker() {
  const m = $('#dropMarker');
  if (m) m.remove();
}

function wireDragAndDrop() {
  const canvas = $('#canvas');

  // Palette tiles -> start a "new field" drag.
  $$('#paletteTiles .tile').forEach(tile => {
    tile.addEventListener('dragstart', e => {
      dragKind = 'new';
      dragPayload = tile.dataset.type;
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData('text/plain', tile.dataset.type);
      tile.classList.add('dragging');
    });
    tile.addEventListener('dragend', () => tile.classList.remove('dragging'));
  });

  canvas.addEventListener('dragover', e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = dragKind === 'move' ? 'move' : 'copy';
    canvas.classList.add('drag-over');
    if (state.fields.length) showMarker(e.clientY);
  });

  canvas.addEventListener('dragleave', e => {
    // only clear when actually leaving the canvas, not when moving over a child
    if (!canvas.contains(e.relatedTarget)) {
      canvas.classList.remove('drag-over');
      clearMarker();
    }
  });

  canvas.addEventListener('drop', e => {
    e.preventDefault();
    canvas.classList.remove('drag-over');
    const index = indexFromY(e.clientY);
    clearMarker();
    if (dragKind === 'new') addField(dragPayload, index);
    else if (dragKind === 'move') moveField(dragPayload, index);
    dragKind = dragPayload = null;
  });

  // Field cards reorder — only draggable while the move handle is held.
  canvas.addEventListener('mousedown', e => {
    const handle = e.target.closest('[data-act="move"]');
    const card = e.target.closest('.field-card');
    if (handle && card) card.setAttribute('draggable', 'true');
  });
  canvas.addEventListener('dragstart', e => {
    const card = e.target.closest('.field-card');
    if (!card || !card.getAttribute('draggable')) return;
    dragKind = 'move';
    dragPayload = card.dataset.id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.dataset.id);
    card.classList.add('dragging');
  });
  canvas.addEventListener('dragend', e => {
    const card = e.target.closest('.field-card');
    if (card) { card.classList.remove('dragging'); card.removeAttribute('draggable'); }
  });
}

// ===========================================================================
//  Event wiring
// ===========================================================================
function wireCanvasClicks() {
  $('#canvas').addEventListener('click', e => {
    const card = e.target.closest('.field-card');
    if (!card) return;
    const id = card.dataset.id;
    const act = e.target.closest('[data-act]')?.dataset.act;

    if (act === 'edit') return selectField(id);
    if (act === 'duplicate') return duplicateField(id);
    if (act === 'delete') {
      card.querySelector('[data-role="confirm"], .field-card__confirm').hidden = false;
      return;
    }
    if (act === 'cancel-delete') {
      card.querySelector('.field-card__confirm').hidden = true;
      return;
    }
    if (act === 'confirm-delete') return deleteField(id);
    if (act === 'move') return; // handled by drag
    // clicking anywhere else on the card selects it for editing
    selectField(id);
  });
}

function wireOptionsPanel() {
  const body = $('#optionsBody');

  // live text/number/select edits -> update + preview immediately
  body.addEventListener('input', e => {
    const field = state.fields.find(f => f.id === state.selectedId);
    if (!field) return;

    if (e.target.dataset.opt) {
      field[e.target.dataset.opt] = e.target.value;
      renderCanvas();
      save();
    } else if (e.target.dataset.choice != null) {
      field.options[+e.target.dataset.choice] = e.target.value;
      renderCanvas();
      save();
    }
  });

  body.addEventListener('change', e => {
    const field = state.fields.find(f => f.id === state.selectedId);
    if (!field) return;
    if (e.target.dataset.opt === 'required') {
      record();
      field.required = e.target.checked;
      renderCanvas();
      save();
    }
  });

  body.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    const field = state.fields.find(f => f.id === state.selectedId);
    if (!field) return;

    if (act === 'add-choice') {
      record();
      field.options.push('Option ' + (field.options.length + 1));
      save();
      renderAll();
    } else if (act === 'remove-choice') {
      record();
      field.options.splice(+e.target.closest('[data-i]').dataset.i, 1);
      save();
      renderAll();
    } else if (act === 'remove-from-panel') {
      deleteField(field.id);
    }
  });
}

function wireHeader() {
  const title = $('#formTitle');
  title.value = state.title;
  title.addEventListener('input', () => {
    state.title = title.value.slice(0, 200);
    if (title.value.length > 200) title.value = state.title;
    $('#titleCount').textContent = `${state.title.length}/200`;
    save();
  });

  const url = $('#submitUrl');
  url.value = state.submitUrl;
  url.addEventListener('input', () => { state.submitUrl = url.value; save(); });
}

// One undo step per focused text-field edit (header + options panel).
function wireEditTracking() {
  document.addEventListener('focusin', e => {
    if (e.target.matches('[data-opt], [data-choice], #formTitle, #submitUrl')) {
      beforeEdit = serialize();
    }
  });
  document.addEventListener('focusout', e => {
    if (e.target.matches('[data-opt], [data-choice], #formTitle, #submitUrl') && beforeEdit) {
      if (beforeEdit !== serialize()) {
        undoStack.push(beforeEdit);
        if (undoStack.length > 60) undoStack.shift();
        redoStack = [];
        refreshHistoryButtons();
      }
      beforeEdit = null;
    }
  });
}

function wireToolbar() {
  $('#btnUndo').addEventListener('click', undo);
  $('#btnRedo').addEventListener('click', redo);
  $('#btnPreview').addEventListener('click', openPreview);
  $('#btnClosePreview').addEventListener('click', closePreview);
  $('#btnClear').addEventListener('click', () => {
    if (!state.fields.length) return;
    if (!confirm('Clear the whole form?')) return;
    record();
    state.fields = [];
    state.selectedId = null;
    selectSubTab('add');
    save();
    renderAll();
  });

  $('#btnCancel').addEventListener('click', () => {
    if (confirm('Discard this form and reset?')) {
      record();
      state.fields = [];
      state.selectedId = null;
      save();
      renderAll();
    }
  });

  $('#btnNext').addEventListener('click', () => {
    const schema = getSchema();
    console.log('FORM SCHEMA', schema);
    $('#jsonOut').textContent = JSON.stringify(schema, null, 2);
    $('#jsonModal').hidden = false;
  });
  $('#btnCloseJson').addEventListener('click', () => { $('#jsonModal').hidden = true; });
  $('#btnCopyJson').addEventListener('click', () => {
    navigator.clipboard?.writeText($('#jsonOut').textContent);
    $('#btnCopyJson').textContent = 'Copied!';
    setTimeout(() => ($('#btnCopyJson').textContent = 'Copy'), 1500);
  });

  // tabs
  $$('.tab').forEach(t => t.addEventListener('click', () => selectMainTab(t.dataset.tab)));
  $$('.subtab').forEach(t => t.addEventListener('click', () => selectSubTab(t.dataset.sub)));

  // keyboard undo / redo
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
  });
}

// ===========================================================================
//  Schema export
// ===========================================================================
function getSchema() {
  return {
    title: state.title,
    submitUrl: state.submitUrl,
    fields: state.fields.map(f => {
      const def = CATALOG[f.type];
      const out = { id: f.id, type: f.type, label: f.label };
      if (def.opts.includes('placeholder')) out.placeholder = f.placeholder || '';
      if (def.opts.includes('default')) out.defaultValue = f.defaultValue || '';
      if (def.opts.includes('minmax')) { out.minChars = f.minChars || null; out.maxChars = f.maxChars || null; }
      if (def.opts.includes('choices')) out.options = f.options || [];
      if (def.opts.includes('required')) out.required = !!f.required;
      if (f.cssClass) out.cssClass = f.cssClass;
      return out;
    }),
  };
}

// ===========================================================================
//  Live preview (renders the schema as a real, fillable form)
// ===========================================================================
function openPreview() {
  const form = $('#previewForm');
  form.innerHTML = `<h2>${esc(state.title)}</h2>` + state.fields.map(previewControl).join('') +
    `<button type="submit" class="btn-primary">Submit</button>`;
  $('#preview').hidden = false;
}

function closePreview() { $('#preview').hidden = true; }

function wirePreviewSubmit() {
  $('#previewForm').addEventListener('submit', e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    alert('Submitted values:\n\n' + JSON.stringify(data, null, 2));
  });
}

function previewControl(f) {
  const name = f.id;
  const req = f.required ? 'required' : '';
  const lab = `<label>${esc(f.label)}${f.required ? ' <span class="req">*</span>' : ''}</label>`;
  switch (f.type) {
    case 'textarea':
      return `<div class="pv">${lab}<textarea name="${name}" placeholder="${esc(f.placeholder || '')}" ${req}></textarea></div>`;
    case 'dropdown':
      return `<div class="pv">${lab}<select name="${name}" ${req}><option value="" hidden>Select…</option>${(f.options || []).map(o => `<option>${esc(o)}</option>`).join('')}</select></div>`;
    case 'radio':
    case 'checkbox':
      return `<div class="pv">${lab}<div class="fld-choices">${(f.options || []).map(o => `<label class="choice"><input type="${f.type}" name="${name}"><span>${esc(o)}</span></label>`).join('')}</div></div>`;
    case 'file':
      return `<div class="pv">${lab}<input type="file" name="${name}" ${req}></div>`;
    case 'title':
      return `<h3 class="fld-title">${esc(f.label)}</h3>`;
    case 'description':
      return `<p class="fld-desc">${esc(f.label)}</p>`;
    case 'newline':
    case 'pagebreak':
      return `<hr>`;
    case 'hidden':
      return `<input type="hidden" name="${name}" value="${esc(f.defaultValue || '')}">`;
    case 'state':
    case 'city':
      return `<div class="pv">${lab}<select name="${name}" ${req}><option value="" hidden>Select…</option></select></div>`;
    case 'statecity':
      return `<div class="pv">${lab}<div class="fld-row"><select name="${name}_state"><option>State…</option></select><select name="${name}_city"><option>City…</option></select></div></div>`;
    default: {
      const type = { number: 'number', email: 'email', phone: 'tel', date: 'date' }[f.type] || 'text';
      return `<div class="pv">${lab}<input type="${type}" name="${name}" placeholder="${esc(f.placeholder || '')}" value="${esc(f.defaultValue || '')}" ${req}></div>`;
    }
  }
}

// ===========================================================================
//  Palette
// ===========================================================================
function renderPalette() {
  const groups = {};
  for (const [type, def] of Object.entries(CATALOG)) {
    (groups[def.group] ||= []).push({ type, def });
  }
  $('#paletteTiles').innerHTML = Object.entries(groups).map(([name, items]) => `
    <div class="palette-group">
      <h4>${name}</h4>
      <div class="tiles">
        ${items.map(({ type, def }) => `
          <div class="tile" draggable="true" data-type="${type}">
            ${icon(def.icon, 'tile__icon')}
            <span>${esc(def.label)}</span>
          </div>`).join('')}
      </div>
    </div>`).join('');
}

// ===========================================================================
//  Boot
// ===========================================================================
function init() {
  load();
  renderPalette();
  wireDragAndDrop();
  wireCanvasClicks();
  wireOptionsPanel();
  wireHeader();
  wireEditTracking();
  wireToolbar();
  wirePreviewSubmit();
  selectMainTab('editor');
  selectSubTab('add');
  renderAll();
}

document.addEventListener('DOMContentLoaded', init);
