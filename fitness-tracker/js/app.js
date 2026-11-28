/**
 * app.js
 * ----------------------------------------------------------
 * Main application logic: form handling, validation, rendering
 * the history list, and connecting storage + charts together.
 * Depends on WorkoutStorage (storage.js) and ChartManager (charts.js).
 */

document.addEventListener('DOMContentLoaded', () => {
  /* ===================== DOM references ===================== */
  const form = document.getElementById('workout-form');
  const fields = {
    name: document.getElementById('assignment-name'),
    date: document.getElementById('workout-date'),
    weight: document.getElementById('weight'),
    reps: document.getElementById('reps'),
  };
  const errorEls = {
    name: document.getElementById('name-error'),
    date: document.getElementById('date-error'),
    weight: document.getElementById('weight-error'),
    reps: document.getElementById('reps-error'),
  };
  const statusEl = document.getElementById('status-message');
  const filterSelect = document.getElementById('chart-filter');
  const suggestions = document.getElementById('assignment-suggestions');
  const historyList = document.getElementById('history-list');
  const clearAllBtn = document.getElementById('clear-all');
  const chartEmpty = document.getElementById('chart-empty');

  /* ===================== App state ===================== */
  let state = WorkoutStorage.createEmptyData();
  let statusTimer = null;

  /* ===================== Helpers ===================== */

  /** Today's date as "YYYY-MM-DD" in LOCAL time (toISOString() uses UTC and can be off by a day). */
  const getLocalDateString = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  /** Escapes user text before putting it into innerHTML (prevents HTML injection). */
  const escapeHTML = (str) =>
    String(str).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]);

  /** Shows a success or error banner at the top of the page. */
  const showStatus = (message, type = 'success') => {
    clearTimeout(statusTimer);
    statusEl.textContent = message;
    statusEl.className = `status-message ${type}`;
    statusEl.setAttribute('role', type === 'error' ? 'alert' : 'status');
    statusEl.hidden = false;
    // Success messages fade away; errors stay until the next action
    if (type === 'success') {
      statusTimer = setTimeout(() => { statusEl.hidden = true; }, 3000);
    }
  };

  /** Consistent handling for anything that goes wrong. */
  const handleError = (err, fallbackMessage = 'Something went wrong.') => {
    console.error(err);
    const message = err instanceof StorageError || err instanceof Error ? err.message : fallbackMessage;
    showStatus(message, 'error');
  };

  /* ===================== Validation ===================== */

  /**
   * Validates one field. Returns an error message string, or '' if valid.
   * Each rule is checked in order; the first failure wins.
   */
  const validators = {
    name: (value) => {
      const trimmed = value.trim();
      if (!trimmed) return 'Please enter an assignment name.';
      if (trimmed.length < 2) return 'Name must be at least 2 characters.';
      if (trimmed.length > 50) return 'Name must be 50 characters or fewer.';
      if (!/^[\w\s\-'()&/.]+$/.test(trimmed)) return 'Name contains invalid characters.';
      return '';
    },
    date: (value) => {
      if (!value) return 'Please choose a date.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Date must be in YYYY-MM-DD format.';
      const [y, m, d] = value.split('-').map(Number);
      const parsed = new Date(y, m - 1, d);
      // Catches impossible dates like 2024-02-31
      if (parsed.getFullYear() !== y || parsed.getMonth() !== m - 1 || parsed.getDate() !== d) {
        return 'Please enter a real date.';
      }
      if (value > getLocalDateString()) return 'Date cannot be in the future.';
      return '';
    },
    weight: (value) => {
      if (value.trim() === '') return 'Please enter the weight used.';
      const num = Number(value);
      if (Number.isNaN(num)) return 'Weight must be a number.';
      if (num < 0) return 'Weight cannot be negative.';
      if (num > 1500) return 'Weight must be 1500 lbs or less.';
      if (!Number.isInteger(num * 2)) return 'Use whole or half pounds (e.g. 135 or 137.5).';
      return '';
    },
    reps: (value) => {
      if (value.trim() === '') return 'Please enter the number of reps.';
      const num = Number(value);
      if (!Number.isInteger(num)) return 'Reps must be a whole number.';
      if (num < 1) return 'Reps must be at least 1.';
      if (num > 100) return 'Reps must be 100 or fewer.';
      return '';
    },
  };

  /** Shows/clears the error message for one field. Returns true if valid. */
  const validateField = (key) => {
    const message = validators[key](fields[key].value);
    errorEls[key].textContent = message;
    fields[key].setAttribute('aria-invalid', message ? 'true' : 'false');
    return !message;
  };

  /** Validates every field. Returns true only if all are valid. */
  const validateForm = () => {
    const results = Object.keys(fields).map(validateField);
    return results.every(Boolean);
  };

  /* ===================== Rendering ===================== */

  /** Refreshes the chart filter dropdown and the name autocomplete list. */
  const renderAssignmentOptions = () => {
    const names = WorkoutStorage.getAssignmentNames(state);
    const current = filterSelect.value;

    filterSelect.innerHTML =
      '<option value="all">All Assignments</option>' +
      names.map((n) => `<option value="${escapeHTML(n)}">${escapeHTML(n)}</option>`).join('');

    // Keep the user's selection if it still exists
    filterSelect.value = names.some((n) => n === current) ? current : 'all';

    suggestions.innerHTML = names.map((n) => `<option value="${escapeHTML(n)}"></option>`).join('');
  };

  /** Redraws the charts, with its own error handling so a chart bug never breaks the form. */
  const renderCharts = () => {
    try {
      if (state.workouts.length === 0) {
        ChartManager.destroyAll();
        chartEmpty.hidden = false;
        return;
      }
      chartEmpty.hidden = true;
      ChartManager.render(state, filterSelect.value);
    } catch (err) {
      chartEmpty.hidden = false;
      chartEmpty.textContent = 'Charts are unavailable right now.';
      handleError(err, 'The charts could not be updated.');
    }
  };

  /** Draws the history list, newest date first. */
  const renderHistory = () => {
    if (state.workouts.length === 0) {
      historyList.innerHTML = '<p class="empty-state">Your logged workouts will appear here.</p>';
      clearAllBtn.disabled = true;
      return;
    }
    clearAllBtn.disabled = false;

    const newestFirst = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date));

    historyList.innerHTML = newestFirst
      .map(({ date, Assignments }) => `
        <article class="history-day">
          <h3>${escapeHTML(ChartManager.formatDateLabel(date))}</h3>
          ${Assignments.map(({ name, sets }) => `
            <div class="history-assignment">
              <h4>${escapeHTML(name)}</h4>
              <ul class="set-list">
                ${sets.map(({ weight, reps }, index) => `
                  <li>
                    Set ${index + 1}: ${weight} lbs × ${reps}
                    <button type="button" class="btn btn-small delete-set"
                      data-date="${escapeHTML(date)}"
                      data-name="${escapeHTML(name)}"
                      data-index="${index}"
                      aria-label="Delete set ${index + 1} of ${escapeHTML(name)} on ${escapeHTML(date)}">✕</button>
                  </li>`).join('')}
              </ul>
            </div>`).join('')}
        </article>`)
      .join('');
  };

  /** Re-renders everything that depends on the data. */
  const renderAll = () => {
    renderAssignmentOptions();
    renderHistory();
    renderCharts();
  };

  /**
   * Applies a change safely: works on a COPY of state, saves it,
   * and only replaces the real state if saving succeeded.
   * This way a failed save (e.g. storage full) never leaves the
   * screen out of sync with what is actually stored.
   */
  const commitChange = (changeFn) => {
    const draft = structuredClone(state);
    changeFn(draft);
    WorkoutStorage.save(draft); // throws StorageError on failure
    state = draft;
    renderAll();
  };

  /* ===================== Event handlers ===================== */

  /** Form submit: validate -> save -> update UI. */
  const handleSubmit = (event) => {
    event.preventDefault(); // stop the page from reloading

    if (!validateForm()) {
      // Move focus to the first invalid field for keyboard/screen reader users
      const firstInvalid = Object.values(fields).find((f) => f.getAttribute('aria-invalid') === 'true');
      firstInvalid?.focus();
      showStatus('Please fix the highlighted fields.', 'error');
      return;
    }

    const entry = {
      date: fields.date.value,
      name: fields.name.value.trim().replace(/\s+/g, ' '),
      weight: Number(fields.weight.value),
      reps: Number(fields.reps.value),
    };

    try {
      commitChange((draft) => WorkoutStorage.addSet(draft, entry));
      showStatus(`Saved: ${entry.name} — ${entry.weight} lbs × ${entry.reps}`);

      // Keep name + date so logging the next set is quick; clear the numbers
      fields.weight.value = '';
      fields.reps.value = '';
      ['weight', 'reps'].forEach((key) => {
        errorEls[key].textContent = '';
        fields[key].removeAttribute('aria-invalid');
      });
      fields.weight.focus();
    } catch (err) {
      handleError(err, 'Could not save your set.');
    }
  };

  /** Live validation: re-check a field as the user types, but only once it has been flagged. */
  const handleInput = (event) => {
    const key = Object.keys(fields).find((k) => fields[k] === event.target);
    if (key && fields[key].getAttribute('aria-invalid') === 'true') validateField(key);
  };

  /** Validate a field when the user leaves it (if they typed something). */
  const handleBlur = (event) => {
    const key = Object.keys(fields).find((k) => fields[k] === event.target);
    if (key && fields[key].value !== '') validateField(key);
  };

  /** Delete buttons use event delegation: one listener handles every button. */
  const handleHistoryClick = (event) => {
    const button = event.target.closest('.delete-set');
    if (!button) return;

    const { date, name, index } = button.dataset;
    try {
      commitChange((draft) => WorkoutStorage.deleteSet(draft, { date, name, setIndex: Number(index) }));
      showStatus('Set deleted.');
    } catch (err) {
      handleError(err, 'Could not delete that set.');
    }
  };

  const handleClearAll = () => {
    if (!confirm('Delete ALL workout data? This cannot be undone.')) return;
    try {
      WorkoutStorage.clear();
      state = WorkoutStorage.createEmptyData();
      renderAll();
      showStatus('All workout data cleared.');
    } catch (err) {
      handleError(err, 'Could not clear data.');
    }
  };

  /* ===================== Start-up ===================== */

  const init = () => {
    fields.date.value = getLocalDateString();
    fields.date.max = getLocalDateString(); // browser date picker won't allow future dates

    if (!WorkoutStorage.isAvailable()) {
      showStatus('Local storage is unavailable (private browsing?). Your workouts will NOT be saved.', 'error');
    } else {
      try {
        state = WorkoutStorage.load();
      } catch (err) {
        state = WorkoutStorage.createEmptyData();
        handleError(err, 'Could not load saved workouts.');
      }
    }

    form.addEventListener('submit', handleSubmit);
    form.addEventListener('input', handleInput);
    form.addEventListener('focusout', handleBlur);
    filterSelect.addEventListener('change', renderCharts);
    historyList.addEventListener('click', handleHistoryClick);
    clearAllBtn.addEventListener('click', handleClearAll);

    renderAll();
  };

  init();
});