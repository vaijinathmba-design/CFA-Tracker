/**
 * app.js — Application state, Settings view, navigation, event binding, and bootstrap.
 */
window.CFA = window.CFA || {};

(function (CFA) {
  const AUTH_USER = 'vaijinathmba@gmail.com';
  const AUTH_PASS = '123456';
  const AUTH_KEY = 'cfa_l1_authenticated';

  const state = {
    rawData: null,
    computed: null,
    activeSection: 'overview',
    selectedDate: CFA.getTodayISO(),
    message: null,
    confirmReset: false,
    ui: {
      lectureFilters: {
        search: '',
        subject: 'ALL',
        reading: 'ALL',
        type: 'ALL',
        status: 'ALL',
        date: '',
        sort: 'order',
        page: 1,
      },
      readingFilters: {
        tab: 'all',
        subject: 'ALL',
        search: '',
      },
      dailyShowAll: false,
      calViewMode: 'month',
      calCursorMonth: '2026-12',
      timer: { running: false, seconds: 0, intervalId: null },
      simSpeed: null,
    },
  };

  function persistAndRecompute() {
    if (!state.rawData) return;
    state.rawData.lastSyncedAt = new Date().toISOString();
    state.computed = CFA.recalculateAll(state.rawData);
    CFA.saveWorkbookState(state.rawData);
    render();
  }

  function renderSettings() {
    const s = state.computed.setup;
    const msgHtml = state.message
      ? '<div class="alert-item ' + (state.message.type === 'ok' ? 'alert-success' : 'alert-danger') + '">' +
        CFA.escapeHtml(state.message.text) + '</div>'
      : '';

    return (
      '<div class="stack">' +
      msgHtml +
      '<div class="card card-pad stack-sm">' +
      '<div class="toolbar-row"><div><h3>Study Plan Assumptions (Setup)</h3><p class="muted">Any change immediately recalculates effort hours, watch times, and live projections.</p></div>' +
      '<span class="muted">Last Sync: ' + new Date(state.rawData.lastSyncedAt).toLocaleString() + '</span></div>' +
      '<div class="grid-3">' +
      '<label class="field-lbl">Plan Start Date<input type="date" class="input-sm" data-action="setup-str" data-field="planStartDate" value="' + s.planStartDate + '"></label>' +
      '<label class="field-lbl">Target Examination Date<input type="date" class="input-sm" data-action="setup-str" data-field="examDate" value="' + s.examDate + '"></label>' +
      '<label class="field-lbl">\'Today\' Override (optional)<input type="date" class="input-sm" data-action="setup-str" data-field="todayOverride" value="' + CFA.escapeHtml(s.todayOverride) + '"></label>' +
      '<label class="field-lbl">Weekday Study Hours / Day<input type="number" step="0.5" min="0.5" max="16" class="input-sm" data-action="setup-num" data-field="weekdayHours" value="' + s.weekdayHours + '"></label>' +
      '<label class="field-lbl">Weekend Study Hours / Day<input type="number" step="0.5" min="0.5" max="18" class="input-sm" data-action="setup-num" data-field="weekendHours" value="' + s.weekendHours + '"></label>' +
      '<label class="field-lbl">Lecture Playback Speed (x)<input type="number" step="0.05" min="0.5" max="3" class="input-sm" data-action="setup-num" data-field="playbackSpeed" value="' + s.playbackSpeed + '"></label>' +
      '<label class="field-lbl">Notes + Revision Allowance (% of watch)<input type="number" step="0.05" min="0" max="2" class="input-sm" data-action="setup-num" data-field="notesRevisionAllowance" value="' + s.notesRevisionAllowance + '"></label>' +
      '<label class="field-lbl">Reading Hours per Reading<input type="number" step="0.25" min="0.25" max="5" class="input-sm" data-action="setup-num" data-field="readingHoursPerReading" value="' + s.readingHoursPerReading + '"></label>' +
      '<label class="field-lbl">Buffer Days After Each Track<input type="number" step="1" min="0" max="14" class="input-sm" data-action="setup-num" data-field="bufferDaysAfterTrack" value="' + s.bufferDaysAfterTrack + '"></label>' +
      '<label class="field-lbl">1st Revision Interval (days)<input type="number" step="1" min="1" max="30" class="input-sm" data-action="setup-num" data-field="rev1IntervalDays" value="' + s.rev1IntervalDays + '"></label>' +
      '<label class="field-lbl">2nd Revision Interval (days)<input type="number" step="1" min="1" max="60" class="input-sm" data-action="setup-num" data-field="rev2IntervalDays" value="' + s.rev2IntervalDays + '"></label>' +
      '<div class="grid-2">' +
      '<label class="field-lbl">Max Wkday Watch (m)<input type="number" step="10" min="30" max="600" class="input-sm" data-action="setup-num" data-field="maxWeekdayWatchMin" value="' + s.maxWeekdayWatchMin + '"></label>' +
      '<label class="field-lbl">Max Wkend Watch (m)<input type="number" step="10" min="30" max="720" class="input-sm" data-action="setup-num" data-field="maxWeekendWatchMin" value="' + s.maxWeekendWatchMin + '"></label>' +
      '</div></div></div>' +
      '<div class="card card-pad stack-sm">' +
      '<h3>Excel Synchronization & Data Persistence</h3>' +
      '<p class="muted">Source workbook: <strong>' + CFA.escapeHtml(state.rawData.sourceFileName) + '</strong>. All changes are saved automatically to browser IndexedDB.</p>' +
      '<div class="toolbar-actions">' +
      '<input type="file" id="input-import-excel" accept=".xlsx,.xls" style="display:none">' +
      '<button type="button" class="btn-secondary" data-action="trigger-import-excel">Import Excel Workbook (.xlsx)</button>' +
      '<button type="button" class="btn-primary" data-action="export-excel">Export Updated Excel (.xlsx)</button>' +
      '<button type="button" class="btn-secondary" data-action="export-json">Download JSON Backup</button>' +
      '<input type="file" id="input-import-json" accept=".json" style="display:none">' +
      '<button type="button" class="btn-secondary" data-action="trigger-import-json">Restore JSON Backup</button>' +
      (!state.confirmReset
        ? '<button type="button" class="btn-danger-sm" data-action="ask-reset">Reset to Original Workbook</button>'
        : '<button type="button" class="btn-danger" data-action="confirm-reset">Confirm Reset</button><button type="button" class="btn-secondary" data-action="cancel-reset">Cancel</button>') +
      '</div></div></div>'
    );
  }

  function renderSidebar() {
    const navEl = document.getElementById('sidebar-nav');
    if (navEl) {
      navEl.innerHTML = CFA.NAV_ITEMS.map(function (item) {
        const active = state.activeSection === item.id ? ' active' : '';
        return (
          '<button type="button" class="nav-btn' + active + '" data-action="nav" data-section="' + item.id + '">' +
          '<i data-lucide="' + item.icon + '"></i><span>' + CFA.escapeHtml(item.label) + '</span>' +
          '</button>'
        );
      }).join('');
    }

    const footEl = document.getElementById('sidebar-footer');
    if (footEl && state.computed) {
      const pct = Math.min(100, state.computed.dashboard.overallCompletionPct * 100);
      footEl.innerHTML =
        '<div class="sf-row"><span class="muted">Exam Target</span><strong>' + CFA.formatDisplayDate(state.computed.setup.examDate) + '</strong></div>' +
        '<div class="sf-row"><span class="muted">Days Left</span><strong class="text-blue">' + state.computed.dashboard.daysLeftToExam + ' d</strong></div>' +
        '<div class="prog-bar" style="margin-top:6px"><div class="prog-fill" style="width:' + pct + '%;background:#1d4ed8"></div></div>';
    }
  }

  function renderTopbar() {
    const titleEl = document.getElementById('topbar-title');
    const subEl = document.getElementById('topbar-sub');
    const projEl = document.getElementById('topbar-projected');
    const item = CFA.NAV_ITEMS.find(function (n) { return n.id === state.activeSection; }) || CFA.NAV_ITEMS[0];

    if (titleEl) titleEl.textContent = item.label;
    if (subEl && state.computed) {
      subEl.textContent =
        'As of ' +
        CFA.formatDisplayDate(state.computed.dashboard.todayDate) +
        ' · Plan Day ' +
        state.computed.dashboard.todayDayNum +
        ' · ' +
        state.computed.dashboard.todayPlanMode;
    }
    if (projEl && state.computed) {
      const cls = state.computed.dashboard.daysVsExam > 0 ? 'text-amber' : 'text-emerald';
      projEl.innerHTML =
        '<span class="muted">Projected Finish:</span> <strong class="' + cls + '">' +
        CFA.formatDisplayDate(state.computed.dashboard.projectedFinishDate) +
        '</strong>';
    }
  }

  function render() {
    if (!state.computed) return;
    CFA.destroyAllCharts();
    renderSidebar();
    renderTopbar();

    const main = document.getElementById('main-content');
    if (!main) return;

    let html = '';
    switch (state.activeSection) {
      case 'overview':
        html = CFA.renderOverview(state.computed, state.ui);
        break;
      case 'today':
        html = CFA.renderTodayPlan(state.computed, state.selectedDate);
        break;
      case 'calendar':
        html = CFA.renderCalendar(state.computed, state.selectedDate, state.ui);
        break;
      case 'subjects':
        html = CFA.renderSubjectProgress(state.computed);
        break;
      case 'lectures':
        html = CFA.renderLectureTracker(state.computed, state.ui);
        break;
      case 'readings':
        html = CFA.renderReadingRevision(state.computed, state.ui);
        break;
      case 'daily-log':
        html = CFA.renderDailyLog(state.computed, state.ui);
        break;
      case 'weekly':
        html = CFA.renderWeeklyAnalytics(state.computed);
        break;
      case 'projects':
        html = CFA.renderProjects(state.computed);
        break;
      case 'roadmap':
        html = CFA.renderRoadmap(state.computed);
        break;
      case 'performance':
        html = CFA.renderPerformance(state.computed);
        break;
      case 'settings':
        html = renderSettings();
        break;
      default:
        html = CFA.renderOverview(state.computed);
    }

    main.innerHTML = html;

    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }

    if (state.activeSection === 'overview') CFA.mountOverviewCharts(state.computed);
    else if (state.activeSection === 'subjects') CFA.mountSubjectCharts(state.computed);
    else if (state.activeSection === 'weekly') CFA.mountWeeklyCharts(state.computed);
    else if (state.activeSection === 'performance') CFA.mountPerformanceCharts(state.computed);
  }

  function updateTaskField(taskId, patch) {
    state.rawData.tasks = state.rawData.tasks.map(function (t) {
      return t.id === taskId ? Object.assign({}, t, patch) : t;
    });
    persistAndRecompute();
  }

  function updateDailyLogField(dateStr, patch) {
    const exists = state.rawData.dailyLogs.some(function (d) { return d.date === dateStr; });
    if (exists) {
      state.rawData.dailyLogs = state.rawData.dailyLogs.map(function (d) {
        return d.date === dateStr ? Object.assign({}, d, patch) : d;
      });
    } else {
      const dayNum = CFA.diffDays(state.rawData.setup.planStartDate, dateStr) + 1;
      if (dayNum >= 1) {
        state.rawData.dailyLogs.push(Object.assign({ dayNum: dayNum, date: dateStr }, patch));
      }
    }
    persistAndRecompute();
  }

  function bindEvents() {
    document.addEventListener('click', async function (e) {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');

      if (action === 'nav') {
        state.activeSection = btn.getAttribute('data-section');
        document.getElementById('sidebar').classList.remove('open');
        render();
      } else if (action === 'toggle-sidebar') {
        document.getElementById('sidebar').classList.toggle('open');
      } else if (action === 'export-excel') {
        CFA.exportComputedToExcel(state.computed);
      } else if (action === 'goto-date') {
        state.selectedDate = btn.getAttribute('data-date');
        state.activeSection = 'today';
        render();
      } else if (action === 'subject-drill') {
        state.ui.lectureFilters.subject = btn.getAttribute('data-subject');
        state.ui.lectureFilters.reading = 'ALL';
        state.ui.lectureFilters.page = 1;
        state.activeSection = 'lectures';
        render();
      } else if (action === 'toggle-task') {
        const id = btn.getAttribute('data-id');
        const effToday = (state.rawData.setup.todayOverride || '').trim() || CFA.getTodayISO();
        const targetDate = state.activeSection === 'today' ? state.selectedDate : effToday;
        const t = state.rawData.tasks.find(function (x) { return x.id === id; });
        if (t) updateTaskField(id, { doneDate: t.doneDate ? '' : targetDate });
      } else if (action === 'lec-filter-reset') {
        state.ui.lectureFilters = { search: '', subject: 'ALL', reading: 'ALL', type: 'ALL', status: 'ALL', date: '', sort: 'order', page: 1 };
        render();
      } else if (action === 'lec-page') {
        state.ui.lectureFilters.page = Number(btn.getAttribute('data-page')) || 1;
        render();
      } else if (action === 'read-tab') {
        state.ui.readingFilters.tab = btn.getAttribute('data-tab');
        render();
      } else if (action === 'dl-toggle-all') {
        state.ui.dailyShowAll = btn.getAttribute('data-val') === '1';
        render();
      } else if (action === 'cal-select-date') {
        state.selectedDate = btn.getAttribute('data-date');
        render();
      } else if (action === 'cal-mode') {
        state.ui.calViewMode = btn.getAttribute('data-mode');
        render();
      } else if (action === 'cal-shift-month') {
        const delta = Number(btn.getAttribute('data-delta'));
        const parts = state.ui.calCursorMonth.split('-').map(Number);
        const d = new Date(parts[0], parts[1] - 1 + delta, 1);
        state.ui.calCursorMonth = CFA.formatDateISO(d).slice(0, 7);
        render();
      } else if (action === 'proj-delete') {
        const id = btn.getAttribute('data-id');
        state.rawData.projects = state.rawData.projects.filter(function (p) { return p.id !== id; });
        persistAndRecompute();
      } else if (action === 'trigger-import-excel') {
        document.getElementById('input-import-excel').click();
      } else if (action === 'trigger-import-json') {
        document.getElementById('input-import-json').click();
      } else if (action === 'export-json') {
        const blob = new Blob([JSON.stringify(state.rawData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'cfa-l1-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
        URL.revokeObjectURL(url);
      } else if (action === 'logout') {
        sessionStorage.removeItem(AUTH_KEY);
        document.getElementById('app-shell').style.display = 'none';
        document.getElementById('login-screen').style.display = 'flex';
        document.getElementById('login-password').value = '';
      } else if (action === 'ask-reset') {
        state.confirmReset = true;
        render();
      } else if (action === 'timer-toggle') {
        const t = state.ui.timer;
        if (t.running) {
          clearInterval(t.intervalId);
          t.running = false;
          t.intervalId = null;
        } else {
          t.running = true;
          t.intervalId = setInterval(function () {
            t.seconds += 1;
            const el = document.getElementById('live-timer-display');
            if (el) {
              const h = Math.floor(t.seconds / 3600);
              const m = Math.floor((t.seconds % 3600) / 60);
              const s = t.seconds % 60;
              el.textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
            }
          }, 1000);
        }
        render();
      } else if (action === 'timer-reset') {
        const t = state.ui.timer;
        if (t.intervalId) clearInterval(t.intervalId);
        t.running = false;
        t.seconds = 0;
        t.intervalId = null;
        render();
      } else if (action === 'timer-log') {
        const t = state.ui.timer;
        const mins = Math.round(t.seconds / 60);
        if (mins > 0 && state.computed) {
          const today = state.computed.dashboard.todayDate;
          const existing = state.computed.dailyLogs.find(function (d) { return d.date === today; });
          const curWatch = existing && existing.watchMinLogged ? existing.watchMinLogged : 0;
          const curStudy = existing && existing.studyHrsLogged ? existing.studyHrsLogged : 0;
          if (t.intervalId) clearInterval(t.intervalId);
          t.running = false;
          t.seconds = 0;
          t.intervalId = null;
          updateDailyLogField(today, {
            watchMinLogged: curWatch + mins,
            studyHrsLogged: Number((curStudy + mins / 60).toFixed(2)),
          });
        }
      } else if (action === 'apply-sim-speed') {
        if (state.ui.simSpeed && state.rawData) {
          state.rawData.setup.playbackSpeed = state.ui.simSpeed;
          persistAndRecompute();
        }
      } else if (action === 'cancel-reset') {
        state.confirmReset = false;
        render();
      } else if (action === 'confirm-reset') {
        await CFA.clearWorkbookState();
        state.rawData = await CFA.loadInitialWorkbook();
        await CFA.saveWorkbookState(state.rawData);
        state.confirmReset = false;
        state.message = { type: 'ok', text: 'Reset to original CFA_L1_Fixed_Timetable_14Dec.xlsx.' };
        state.computed = CFA.recalculateAll(state.rawData);
        render();
      }
    });

    document.addEventListener('change', async function (e) {
      const el = e.target;
      if (el.id === 'input-import-excel') {
        const file = el.files && el.files[0];
        if (!file) return;
        try {
          const buf = await file.arrayBuffer();
          state.rawData = CFA.parseWorkbookBuffer(buf, file.name);
          await CFA.saveWorkbookState(state.rawData);
          state.computed = CFA.recalculateAll(state.rawData);
          state.selectedDate = (state.rawData.setup.todayOverride || '').trim() || CFA.getTodayISO();
          state.message = { type: 'ok', text: 'Imported "' + file.name + '" and recalculated schedule.' };
          render();
        } catch (err) {
          state.message = { type: 'err', text: err.message || 'Failed to import Excel' };
          render();
        }
        el.value = '';
        return;
      }

      if (el.id === 'input-import-json') {
        const file = el.files && el.files[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          if (!parsed || !Array.isArray(parsed.tasks) || !parsed.setup) throw new Error('Invalid backup JSON');
          state.rawData = parsed;
          await CFA.saveWorkbookState(state.rawData);
          state.computed = CFA.recalculateAll(state.rawData);
          state.message = { type: 'ok', text: 'Restored backup from "' + file.name + '".' };
          render();
        } catch (err) {
          state.message = { type: 'err', text: err.message || 'Failed to restore backup' };
          render();
        }
        el.value = '';
        return;
      }

      const action = el.getAttribute('data-action');
      if (!action) return;

      if (action === 'select-date') {
        state.selectedDate = el.value;
        render();
      } else if (action === 'task-done-date') {
        updateTaskField(el.getAttribute('data-id'), { doneDate: el.value });
      } else if (action === 'task-note') {
        updateTaskField(el.getAttribute('data-id'), { notes: el.value });
      } else if (action === 'task-lecture-min') {
        updateTaskField(el.getAttribute('data-id'), { lectureMin: Math.max(1, Number(el.value) || 0) });
      } else if (action === 'day-study-hrs') {
        updateDailyLogField(el.getAttribute('data-date'), { studyHrsLogged: el.value === '' ? null : Number(el.value) });
      } else if (action === 'day-focus') {
        updateDailyLogField(el.getAttribute('data-date'), { focusScore: el.value === '' ? null : Number(el.value) });
      } else if (action === 'lec-filter-subject') {
        state.ui.lectureFilters.subject = el.value;
        state.ui.lectureFilters.reading = 'ALL';
        state.ui.lectureFilters.page = 1;
        render();
      } else if (action === 'lec-filter-reading') {
        state.ui.lectureFilters.reading = el.value;
        state.ui.lectureFilters.page = 1;
        render();
      } else if (action === 'lec-filter-type') {
        state.ui.lectureFilters.type = el.value;
        state.ui.lectureFilters.page = 1;
        render();
      } else if (action === 'lec-filter-status') {
        state.ui.lectureFilters.status = el.value;
        state.ui.lectureFilters.page = 1;
        render();
      } else if (action === 'lec-filter-date') {
        state.ui.lectureFilters.date = el.value;
        state.ui.lectureFilters.page = 1;
        render();
      } else if (action === 'lec-filter-sort') {
        state.ui.lectureFilters.sort = el.value;
        render();
      } else if (action === 'read-subject') {
        state.ui.readingFilters.subject = el.value;
        render();
      } else if (action === 'reading-field') {
        const id = el.getAttribute('data-id');
        const field = el.getAttribute('data-field');
        state.rawData.readings = state.rawData.readings.map(function (r) {
          if (r.readingId !== id) return r;
          const patch = {};
          patch[field] = el.value;
          return Object.assign({}, r, patch);
        });
        persistAndRecompute();
      } else if (action === 'reading-qbank') {
        const id = el.getAttribute('data-id');
        const val = el.value === '' ? null : Number(el.value);
        state.rawData.readings = state.rawData.readings.map(function (r) {
          return r.readingId === id ? Object.assign({}, r, { qBankScore: val }) : r;
        });
        persistAndRecompute();
      } else if (action === 'dl-num') {
        const field = el.getAttribute('data-field');
        const patch = {};
        if (field === 'collegeHrsPlanned') patch[field] = el.value === '' ? 0 : Number(el.value);
        else patch[field] = el.value === '' ? null : Number(el.value);
        updateDailyLogField(el.getAttribute('data-date'), patch);
      } else if (action === 'dl-str') {
        const patch = {};
        patch[el.getAttribute('data-field')] = el.value;
        updateDailyLogField(el.getAttribute('data-date'), patch);
      } else if (action === 'dl-focus') {
        updateDailyLogField(el.getAttribute('data-date'), { focusScore: el.value === '' ? null : Number(el.value) });
      } else if (action === 'proj-edit') {
        const id = el.getAttribute('data-id');
        const field = el.getAttribute('data-field');
        state.rawData.projects = state.rawData.projects.map(function (p) {
          if (p.id !== id) return p;
          const patch = {};
          patch[field] = Number(el.value) || 0;
          return Object.assign({}, p, patch);
        });
        persistAndRecompute();
      } else if (action === 'setup-str') {
        state.rawData.setup[el.getAttribute('data-field')] = el.value;
        persistAndRecompute();
      } else if (action === 'setup-num') {
        state.rawData.setup[el.getAttribute('data-field')] = Number(el.value) || 0;
        persistAndRecompute();
      }
    });

    document.addEventListener('input', function (e) {
      const el = e.target;
      const action = el.getAttribute('data-action');
      if (action === 'sim-speed') {
        state.ui.simSpeed = Number(el.value) || 1.5;
        render();
        return;
      }
      if (action === 'lec-filter-search') {
        state.ui.lectureFilters.search = el.value;
        state.ui.lectureFilters.page = 1;
        render();
        const input = document.querySelector('[data-action="lec-filter-search"]');
        if (input) {
          input.focus();
          input.setSelectionRange(el.value.length, el.value.length);
        }
      } else if (action === 'read-search') {
        state.ui.readingFilters.search = el.value;
        render();
        const input = document.querySelector('[data-action="read-search"]');
        if (input) {
          input.focus();
          input.setSelectionRange(el.value.length, el.value.length);
        }
      }
    });

    document.addEventListener('submit', function (e) {
      if (e.target.id === 'form-add-project') {
        e.preventDefault();
        const name = document.getElementById('new-proj-name').value.trim();
        if (!name) return;
        state.rawData.projects.push({
          id: 'PRJ-' + Date.now(),
          name: name,
          course: document.getElementById('new-proj-course').value.trim() || 'General',
          dueDate: document.getElementById('new-proj-due').value,
          estimatedHrs: Number(document.getElementById('new-proj-hrs').value) || 0,
          hrsPlannedInDailyLog: 0,
          hrsLoggedActual: 0,
          stillUnplannedHrs: 0,
          daysLeft: 0,
          status: 'Plan more hours',
        });
        persistAndRecompute();
      } else if (e.target.id === 'form-block-college') {
        e.preventDefault();
        const dateStr = document.getElementById('block-col-date').value;
        const hrs = Number(document.getElementById('block-col-hrs').value) || 0;
        const proj = document.getElementById('block-col-proj').value;
        if (!dateStr) return;
        const existing = state.computed.dailyLogs.find(function (d) { return d.date === dateStr; });
        updateDailyLogField(dateStr, {
          collegeHrsPlanned: (existing ? existing.collegeHrsPlanned : 0) + hrs,
          collegeProject: proj || (existing ? existing.collegeProject : ''),
        });
      }
    });
  }

  async function bootApp() {
    if (bootApp._initialized) {
      render();
      return;
    }
    bootApp._initialized = true;
    try {
      let saved = await CFA.loadWorkbookState();
      if (saved && Array.isArray(saved.tasks) && saved.tasks.length > 0) {
        state.rawData = saved;
      } else {
        state.rawData = await CFA.loadInitialWorkbook();
        await CFA.saveWorkbookState(state.rawData);
      }
      state.computed = CFA.recalculateAll(state.rawData);
      state.selectedDate = (state.rawData.setup.todayOverride || '').trim() || CFA.getTodayISO();
      state.ui.calCursorMonth = state.selectedDate.slice(0, 7);
      bindEvents();
      render();
    } catch (err) {
      const main = document.getElementById('main-content');
      if (main) {
        main.innerHTML =
          '<div class="card card-pad" style="border-color:#fca5a5;color:#991b1b"><h3>Initialization Error</h3><p>' +
          CFA.escapeHtml(err.message || String(err)) +
          '</p></div>';
      }
    }
  }

  function showApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-shell').style.display = 'flex';
    bootApp();
  }

  function initAuth() {
    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }

    const pwBtn = document.getElementById('toggle-pw-btn');
    const pwInput = document.getElementById('login-password');
    if (pwBtn && pwInput) {
      pwBtn.addEventListener('click', function () {
        const isPw = pwInput.type === 'password';
        pwInput.type = isPw ? 'text' : 'password';
        pwBtn.textContent = isPw ? 'Hide' : 'Show';
      });
    }

    const form = document.getElementById('login-form');
    const errBox = document.getElementById('login-error');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const uid = document.getElementById('login-id').value.trim();
        const pwd = document.getElementById('login-password').value;
        if (uid === AUTH_USER && pwd === AUTH_PASS) {
          if (errBox) errBox.style.display = 'none';
          sessionStorage.setItem(AUTH_KEY, '1');
          showApp();
        } else if (errBox) {
          errBox.textContent = 'Invalid Login ID or Password. Please try again.';
          errBox.style.display = 'flex';
        }
      });
    }

    if (sessionStorage.getItem(AUTH_KEY) === '1') {
      showApp();
    }
  }

  document.addEventListener('DOMContentLoaded', initAuth);
})(window.CFA);
