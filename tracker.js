/**
 * tracker.js — Subject Progress, Lecture Tracker, Reading & Revision, and Daily Study Log views.
 */
window.CFA = window.CFA || {};

(function (CFA) {
  CFA.renderSubjectProgress = function (computed) {
    let rows = '';
    for (let i = 0; i < computed.subjectProgress.length; i++) {
      const s = computed.subjectProgress[i];
      const meta = CFA.SUBJECT_MAP[s.subject];
      const badgeCls =
        s.status === 'Completed' || s.status === 'Ahead of plan'
          ? 'badge-emerald'
          : s.status === 'Behind plan'
            ? 'badge-rose'
            : 'badge-blue';
      rows +=
        '<tr class="row-click" data-action="subject-drill" data-subject="' + CFA.escapeHtml(s.subject) + '">' +
        '<td><div class="sub-title"><span class="dot" style="background:' + meta.color + '"></span><div><strong>' + CFA.escapeHtml(s.subject) + '</strong><div class="muted">' + CFA.escapeHtml(s.fullName) + '</div></div></div></td>' +
        '<td>Track ' + s.trackId + '</td>' +
        '<td class="num">' + s.lecturesDone + ' / ' + s.lecturesTotal + '</td>' +
        '<td class="num">' + s.minDone + ' / ' + s.minTotal + '</td>' +
        '<td class="num">' + s.readingHrsDone + ' / ' + s.readingHrsTotal + '</td>' +
        '<td class="num">' + s.doneEffortHrs.toFixed(1) + ' / ' + s.totalEffortHrs.toFixed(1) + ' h</td>' +
        '<td class="num text-amber">' + s.remainingEffortHrs.toFixed(1) + ' h</td>' +
        '<td class="num text-blue"><strong>' + (s.overallPct * 100).toFixed(1) + '%</strong></td>' +
        '<td class="num muted">' + (s.plannedPctByToday * 100).toFixed(1) + '%</td>' +
        '<td><span class="badge ' + badgeCls + '">' + s.status + '</span></td>' +
        '</tr>';
    }

    return (
      '<div class="stack">' +
      '<div class="card card-pad"><h3>Effort Completed vs Remaining by Subject (Hours)</h3><div class="chart-box-lg"><canvas id="chart-sub-stack"></canvas></div></div>' +
      '<div class="card card-pad"><div class="section-head"><h3>All 9 CFA Level I Subjects</h3><span class="muted">Click any row to open Lecture Tracker</span></div>' +
      '<div class="table-wrap"><table><thead><tr>' +
      '<th>Subject</th><th>Track</th><th class="num">Lectures</th><th class="num">Min Done / Total</th><th class="num">Readings (h)</th><th class="num">Effort Done / Total</th><th class="num">Remaining</th><th class="num">Overall %</th><th class="num">Planned %</th><th>Status</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div></div>'
    );
  };

  CFA.mountSubjectCharts = function (computed) {
    CFA.renderBarChart(
      'chart-sub-stack',
      computed.subjectProgress.map(function (s) { return s.subject; }),
      [
        { label: 'Completed (h)', data: computed.subjectProgress.map(function (s) { return Number(s.doneEffortHrs.toFixed(1)); }), backgroundColor: '#059669' },
        { label: 'Remaining (h)', data: computed.subjectProgress.map(function (s) { return Number(s.remainingEffortHrs.toFixed(1)); }), backgroundColor: '#cbd5e1' },
      ],
      true
    );
  };

  CFA.renderLectureTracker = function (computed, ui) {
    const f = ui.lectureFilters;
    const readingSet = new Set();
    for (let i = 0; i < computed.tasks.length; i++) {
      const t = computed.tasks[i];
      if (f.subject === 'ALL' || t.subject === f.subject) readingSet.add(t.readingId);
    }

    let list = computed.tasks.filter(function (t) {
      if (f.subject !== 'ALL' && t.subject !== f.subject) return false;
      if (f.type !== 'ALL' && t.type !== f.type) return false;
      if (f.status !== 'ALL' && t.status !== f.status) return false;
      if (f.reading !== 'ALL' && t.readingId !== f.reading) return false;
      if (f.date && t.livePlannedDate !== f.date && t.basePlannedDate !== f.date && t.doneDate !== f.date) return false;
      if (f.search.trim()) {
        const q = f.search.toLowerCase();
        if (!(t.subject + ' ' + t.readingId + ' ' + t.readingName + ' ' + t.taskName).toLowerCase().includes(q)) return false;
      }
      return true;
    });

    if (f.sort === 'effort') {
      list = list.slice().sort(function (a, b) { return b.effortHrs - a.effortHrs; });
    } else if (f.sort === 'date') {
      list = list.slice().sort(function (a, b) {
        return (a.livePlannedDate || a.doneDate || a.basePlannedDate).localeCompare(
          b.livePlannedDate || b.doneDate || b.basePlannedDate
        );
      });
    }

    const pageSize = 50;
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    const page = Math.min(f.page || 1, totalPages);
    const pageItems = list.slice((page - 1) * pageSize, page * pageSize);

    const doneCount = list.filter(function (t) { return Boolean(t.doneDate); }).length;
    const totalEff = list.reduce(function (s, t) { return s + t.effortHrs; }, 0);

    const subOpts = ['<option value="ALL">All 9 Subjects</option>']
      .concat(
        CFA.SUBJECT_LIST.map(function (s) {
          return '<option value="' + s.key + '"' + (f.subject === s.key ? ' selected' : '') + '>' + s.key + ' (Track ' + s.trackId + ')</option>';
        })
      )
      .join('');

    const readOpts = ['<option value="ALL">All Readings</option>']
      .concat(
        Array.from(readingSet).map(function (r) {
          return '<option value="' + r + '"' + (f.reading === r ? ' selected' : '') + '>' + r + '</option>';
        })
      )
      .join('');

    let rows = '';
    for (let i = 0; i < pageItems.length; i++) {
      const t = pageItems[i];
      const isDone = Boolean(t.doneDate);
      const meta = CFA.SUBJECT_MAP[t.subject];
      const stCls =
        t.status === 'Done'
          ? 'badge-emerald'
          : t.status === 'Overdue'
            ? 'badge-rose'
            : t.status === 'Due today'
              ? 'badge-amber'
              : 'badge-slate';
      rows +=
        '<tr class="' + (isDone ? 'row-done' : '') + '">' +
        '<td><button type="button" class="icon-toggle ' + (isDone ? 'is-done' : '') + '" data-action="toggle-task" data-id="' + t.id + '"><i data-lucide="' + (isDone ? 'check-circle-2' : 'circle') + '"></i></button></td>' +
        '<td class="muted">T' + t.trackId + '</td>' +
        '<td><span class="badge" style="background:' + meta.badgeBg + ';color:' + meta.badgeText + '">' + CFA.escapeHtml(t.subject) + '</span></td>' +
        '<td><strong>' + CFA.escapeHtml(t.readingId) + '</strong> <span class="muted">' + CFA.escapeHtml(t.readingName) + '</span></td>' +
        '<td><strong>' + CFA.escapeHtml(t.taskName) + '</strong></td>' +
        '<td>' + (t.type === 'Lecture' ? 'Lec' : 'Read') + '</td>' +
        '<td class="num">' + (t.type === 'Lecture' ? '<input type="number" min="1" max="300" class="input-sm num" style="width:62px" data-action="task-lecture-min" data-id="' + t.id + '" value="' + t.lectureMin + '">' : '—') + '</td>' +
        '<td class="num">' + (t.watchMin ? t.watchMin.toFixed(1) : '—') + '</td>' +
        '<td class="num muted">' + (t.notesRevMin ? t.notesRevMin.toFixed(1) : '—') + '</td>' +
        '<td class="num text-blue"><strong>' + t.effortHrs.toFixed(2) + '</strong></td>' +
        '<td>' + t.basePlannedDate + '</td>' +
        '<td>' + (t.livePlannedDate || '—') + '</td>' +
        '<td><span class="badge ' + stCls + '">' + t.status + '</span></td>' +
        '<td><input type="date" class="input-sm" data-action="task-done-date" data-id="' + t.id + '" value="' + CFA.escapeHtml(t.doneDate) + '"></td>' +
        '</tr>';
    }

    return (
      '<div class="stack">' +
      '<div class="card card-pad stack-sm">' +
      '<div class="filter-grid">' +
      '<input type="text" class="input-sm" placeholder="Search task, reading ID, subject..." data-action="lec-filter-search" value="' + CFA.escapeHtml(f.search) + '">' +
      '<select class="input-sm" data-action="lec-filter-subject">' + subOpts + '</select>' +
      '<select class="input-sm" data-action="lec-filter-reading">' + readOpts + '</select>' +
      '<select class="input-sm" data-action="lec-filter-type"><option value="ALL"' + (f.type === 'ALL' ? ' selected' : '') + '>All Types</option><option value="Lecture"' + (f.type === 'Lecture' ? ' selected' : '') + '>Lectures Only</option><option value="Reading"' + (f.type === 'Reading' ? ' selected' : '') + '>Readings Only</option></select>' +
      '<select class="input-sm" data-action="lec-filter-status"><option value="ALL"' + (f.status === 'ALL' ? ' selected' : '') + '>All Statuses</option><option value="Done"' + (f.status === 'Done' ? ' selected' : '') + '>Done</option><option value="Due today"' + (f.status === 'Due today' ? ' selected' : '') + '>Due today</option><option value="Overdue"' + (f.status === 'Overdue' ? ' selected' : '') + '>Overdue</option><option value="Upcoming"' + (f.status === 'Upcoming' ? ' selected' : '') + '>Upcoming</option></select>' +
      '</div>' +
      '<div class="toolbar-row"><div class="toolbar-actions">' +
      '<label class="inline-lbl">Date: <input type="date" class="input-sm" data-action="lec-filter-date" value="' + CFA.escapeHtml(f.date) + '"></label>' +
      '<select class="input-sm" data-action="lec-filter-sort"><option value="order"' + (f.sort === 'order' ? ' selected' : '') + '>Sort: Track Order</option><option value="effort"' + (f.sort === 'effort' ? ' selected' : '') + '>Sort: Effort (High)</option><option value="date"' + (f.sort === 'date' ? ' selected' : '') + '>Sort: Planned Date</option></select>' +
      '<button type="button" class="btn-secondary" data-action="lec-filter-reset">Reset Filters</button>' +
      '</div><div class="muted">Showing <strong>' + list.length + '</strong> tasks · <span class="text-emerald">' + doneCount + ' done</span> · <span class="text-blue">' + totalEff.toFixed(1) + 'h effort</span></div></div>' +
      '</div>' +
      '<div class="card card-pad"><div class="table-wrap"><table><thead><tr>' +
      '<th></th><th>Trk</th><th>Subject</th><th>Reading</th><th>Task</th><th>Type</th><th class="num">Content (m)</th><th class="num">Watch (m)</th><th class="num">Notes (m)</th><th class="num">Effort (h)</th><th>Base Date</th><th>Live Date</th><th>Status</th><th>Done Date</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="toolbar-row" style="margin-top:12px"><span class="muted">Page ' + page + ' of ' + totalPages + '</span>' +
      '<div class="toolbar-actions">' +
      '<button type="button" class="btn-secondary" data-action="lec-page" data-page="' + Math.max(1, page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>Prev</button>' +
      '<button type="button" class="btn-secondary" data-action="lec-page" data-page="' + Math.min(totalPages, page + 1) + '"' + (page >= totalPages ? ' disabled' : '') + '>Next</button>' +
      '</div></div></div></div>'
    );
  };

  CFA.renderReadingRevision = function (computed, ui) {
    const f = ui.readingFilters;
    const today = computed.dashboard.todayDate;
    const in7 = CFA.addDays(today, 7);

    const counts = {
      all: computed.readings.length,
      dueToday: computed.readings.filter(function (r) { return (r.rev1DueOn === today && !r.rev1DoneOn) || (r.rev2DueOn === today && !r.rev2DoneOn); }).length,
      overdue: computed.readings.filter(function (r) { return (r.rev1DueOn && r.rev1DueOn < today && !r.rev1DoneOn) || (r.rev2DueOn && r.rev2DueOn < today && !r.rev2DoneOn); }).length,
      next7: computed.readings.filter(function (r) { return (r.rev1DueOn && r.rev1DueOn > today && r.rev1DueOn <= in7 && !r.rev1DoneOn) || (r.rev2DueOn && r.rev2DueOn > today && r.rev2DueOn <= in7 && !r.rev2DoneOn); }).length,
      completed: computed.readings.filter(function (r) { return Boolean(r.rev1DoneOn && r.rev2DoneOn); }).length,
    };

    const filtered = computed.readings.filter(function (r) {
      if (f.subject !== 'ALL' && r.subject !== f.subject) return false;
      if (f.search.trim()) {
        const q = f.search.toLowerCase();
        if (!(r.readingId + ' ' + r.readingLabel + ' ' + r.subject).toLowerCase().includes(q)) return false;
      }
      if (f.tab === 'due-today') return (r.rev1DueOn === today && !r.rev1DoneOn) || (r.rev2DueOn === today && !r.rev2DoneOn);
      if (f.tab === 'overdue') return (r.rev1DueOn && r.rev1DueOn < today && !r.rev1DoneOn) || (r.rev2DueOn && r.rev2DueOn < today && !r.rev2DoneOn);
      if (f.tab === 'next-7') return (r.rev1DueOn && r.rev1DueOn > today && r.rev1DueOn <= in7 && !r.rev1DoneOn) || (r.rev2DueOn && r.rev2DueOn > today && r.rev2DueOn <= in7 && !r.rev2DoneOn);
      if (f.tab === 'completed') return Boolean(r.rev1DoneOn && r.rev2DoneOn);
      return true;
    });

    const subOpts = ['<option value="ALL">All Subjects</option>']
      .concat(
        CFA.SUBJECT_LIST.map(function (s) {
          return '<option value="' + s.key + '"' + (f.subject === s.key ? ' selected' : '') + '>' + s.key + '</option>';
        })
      )
      .join('');

    let rows = '';
    for (let i = 0; i < filtered.length; i++) {
      const r = filtered[i];
      const meta = CFA.SUBJECT_MAP[r.subject];
      const stCls =
        r.stage === 'Question Bank' || r.stage === 'Revision 2'
          ? 'badge-emerald'
          : r.stage === 'Not Started'
            ? 'badge-slate'
            : 'badge-blue';
      rows +=
        '<tr>' +
        '<td><strong>' + CFA.escapeHtml(r.readingId) + '</strong></td>' +
        '<td><span class="badge" style="background:' + meta.badgeBg + ';color:' + meta.badgeText + '">' + CFA.escapeHtml(r.subject) + '</span></td>' +
        '<td>' + CFA.escapeHtml(r.readingLabel) + ' <span class="muted">(' + r.readingHrs + 'h)</span></td>' +
        '<td class="num">' + r.lecturesDone + '/' + r.lecturesTotal + '</td>' +
        '<td>' + (r.readingDoneOn || '—') + '</td>' +
        '<td><input type="date" class="input-sm" data-action="reading-field" data-field="notesMadeOn" data-id="' + r.readingId + '" value="' + CFA.escapeHtml(r.notesMadeOn) + '"></td>' +
        '<td class="text-amber">' + (r.rev1DueOn || '—') + '</td>' +
        '<td><input type="date" class="input-sm" data-action="reading-field" data-field="rev1DoneOn" data-id="' + r.readingId + '" value="' + CFA.escapeHtml(r.rev1DoneOn) + '"></td>' +
        '<td class="text-amber">' + (r.rev2DueOn || '—') + '</td>' +
        '<td><input type="date" class="input-sm" data-action="reading-field" data-field="rev2DoneOn" data-id="' + r.readingId + '" value="' + CFA.escapeHtml(r.rev2DoneOn) + '"></td>' +
        '<td><input type="number" min="0" max="100" class="input-sm num" style="width:60px" placeholder="%" data-action="reading-qbank" data-id="' + r.readingId + '" value="' + (r.qBankScore !== null && r.qBankScore !== undefined ? r.qBankScore : '') + '"></td>' +
        '<td><span class="badge ' + stCls + '">' + r.stage + '</span></td>' +
        '</tr>';
    }

    return (
      '<div class="stack">' +
      '<div class="card card-pad-sm toolbar-row"><strong>Mastery Pipeline:</strong>' +
      '<div class="pipeline-strip">Not Started &rarr; Lectures Completed &rarr; Reading Completed &rarr; Notes Completed &rarr; Revision 1 &rarr; Revision 2 &rarr; Question Bank</div></div>' +
      '<div class="card card-pad toolbar-row">' +
      '<div class="toolbar-actions">' +
      '<button type="button" class="tab-btn ' + (f.tab === 'all' ? 'active' : '') + '" data-action="read-tab" data-tab="all">All Blocks (' + counts.all + ')</button>' +
      '<button type="button" class="tab-btn ' + (f.tab === 'due-today' ? 'active' : '') + '" data-action="read-tab" data-tab="due-today">Due Today (' + counts.dueToday + ')</button>' +
      '<button type="button" class="tab-btn ' + (f.tab === 'overdue' ? 'active' : '') + '" data-action="read-tab" data-tab="overdue">Overdue (' + counts.overdue + ')</button>' +
      '<button type="button" class="tab-btn ' + (f.tab === 'next-7' ? 'active' : '') + '" data-action="read-tab" data-tab="next-7">Next 7 Days (' + counts.next7 + ')</button>' +
      '<button type="button" class="tab-btn ' + (f.tab === 'completed' ? 'active' : '') + '" data-action="read-tab" data-tab="completed">Fully Revised (' + counts.completed + ')</button>' +
      '</div>' +
      '<div class="toolbar-actions">' +
      '<input type="text" class="input-sm" placeholder="Search reading..." data-action="read-search" value="' + CFA.escapeHtml(f.search) + '">' +
      '<select class="input-sm" data-action="read-subject">' + subOpts + '</select>' +
      '</div></div>' +
      '<div class="card card-pad"><div class="table-wrap"><table><thead><tr>' +
      '<th>ID</th><th>Subject</th><th>Reading</th><th class="num">Lectures</th><th>Read Done</th><th>Notes Made</th><th>Rev-1 Due</th><th>Rev-1 Done</th><th>Rev-2 Due</th><th>Rev-2 Done</th><th>Q-Bank %</th><th>Stage</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div></div>'
    );
  };

  CFA.renderDailyLog = function (computed, ui) {
    const d = computed.dashboard;
    const logs = ui.dailyShowAll ? computed.dailyLogs : computed.dailyLogs.slice(0, 105);

    const projOptions = function (selected) {
      return ['<option value="">—</option>']
        .concat(
          computed.projects.map(function (p) {
            return '<option value="' + CFA.escapeHtml(p.name) + '"' + (selected === p.name ? ' selected' : '') + '>' + CFA.escapeHtml(p.name) + '</option>';
          })
        )
        .join('');
    };

    const focusOptions = function (selected) {
      return ['<option value="">—</option>']
        .concat(
          [1, 2, 3, 4, 5].map(function (n) {
            return '<option value="' + n + '"' + (selected === n ? ' selected' : '') + '>' + n + '</option>';
          })
        )
        .join('');
    };

    let rows = '';
    for (let i = 0; i < logs.length; i++) {
      const row = logs[i];
      const isToday = row.date === d.todayDate;
      const modeCls = row.livePlanMode.includes('BUFFER')
        ? 'badge-amber'
        : row.livePlanMode.includes('OFF')
          ? 'badge-purple'
          : 'badge-blue';
      rows +=
        '<tr class="' + (isToday ? 'row-today' : '') + '">' +
        '<td class="muted">#' + row.dayNum + ' ' + row.dayOfWeek + '</td>' +
        '<td style="white-space:nowrap">' + CFA.formatDisplayDate(row.date) + '</td>' +
        '<td><span class="badge ' + modeCls + '">' + CFA.escapeHtml(row.livePlanMode) + '</span></td>' +
        '<td class="num"><input type="number" step="0.5" min="0" max="18" class="input-sm num" style="width:60px" placeholder="' + row.baseHrs + '" data-action="dl-num" data-field="overrideHrs" data-date="' + row.date + '" value="' + (row.overrideHrs !== null ? row.overrideHrs : '') + '"></td>' +
        '<td class="num"><input type="number" step="0.5" min="0" max="18" class="input-sm num" style="width:60px" placeholder="0" data-action="dl-num" data-field="collegeHrsPlanned" data-date="' + row.date + '" value="' + (row.collegeHrsPlanned || '') + '"></td>' +
        '<td><select class="input-sm" style="width:140px" data-action="dl-str" data-field="collegeProject" data-date="' + row.date + '">' + projOptions(row.collegeProject) + '</select></td>' +
        '<td class="num">' + row.studyHrsAvailable.toFixed(1) + '</td>' +
        '<td class="num text-blue">' + row.liveEffortHrs.toFixed(1) + '</td>' +
        '<td class="num text-emerald">' + row.effortHrsDone.toFixed(1) + '</td>' +
        '<td class="num"><input type="number" step="0.5" min="0" max="24" class="input-sm num" style="width:60px" placeholder="—" data-action="dl-num" data-field="studyHrsLogged" data-date="' + row.date + '" value="' + (row.studyHrsLogged !== null ? row.studyHrsLogged : '') + '"></td>' +
        '<td class="num"><input type="number" step="0.5" min="0" max="24" class="input-sm num" style="width:60px" placeholder="—" data-action="dl-num" data-field="collegeHrsLogged" data-date="' + row.date + '" value="' + (row.collegeHrsLogged !== null ? row.collegeHrsLogged : '') + '"></td>' +
        '<td><select class="input-sm" data-action="dl-focus" data-date="' + row.date + '">' + focusOptions(row.focusScore) + '</select></td>' +
        '<td><input type="text" class="input-sm" style="width:150px" placeholder="Remarks..." data-action="dl-str" data-field="remarks" data-date="' + row.date + '" value="' + CFA.escapeHtml(row.remarks) + '"></td>' +
        '</tr>';
    }

    return (
      '<div class="stack">' +
      '<div class="grid-4">' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Study Hours Logged</div><div class="mini-val">' + d.studyHoursLoggedTotal.toFixed(1) + ' h</div><div class="muted">' + d.daysLoggedCount + ' days logged</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Last 7 Days Logged</div><div class="mini-val text-blue">' + d.studyHoursLoggedLast7Days.toFixed(1) + ' h</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">College Hours Logged</div><div class="mini-val text-purple">' + d.collegeHoursLoggedTotal.toFixed(1) + ' h</div><div class="muted">Next 14d planned: ' + d.collegeHoursPlannedNext14Days.toFixed(1) + ' h</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Avg Focus (1-5)</div><div class="mini-val text-emerald">' + (d.avgFocusScore ? d.avgFocusScore.toFixed(2) : '—') + '</div></div>' +
      '</div>' +
      '<div class="card card-pad-sm toolbar-row"><span class="muted">Block college hours or override daily capacity to automatically recalculate your live CFA schedule.</span>' +
      '<div class="toolbar-actions">' +
      '<button type="button" class="tab-btn ' + (!ui.dailyShowAll ? 'active' : '') + '" data-action="dl-toggle-all" data-val="0">Study Window (105d)</button>' +
      '<button type="button" class="tab-btn ' + (ui.dailyShowAll ? 'active' : '') + '" data-action="dl-toggle-all" data-val="1">All Days (' + computed.dailyLogs.length + ')</button>' +
      '</div></div>' +
      '<div class="card card-pad"><div class="table-wrap"><table><thead><tr>' +
      '<th>Day</th><th>Date</th><th>Mode (Live)</th><th class="num">Override</th><th class="num">College Plan</th><th>College Project</th><th class="num">Avail</th><th class="num">Plan</th><th class="num">Done</th><th class="num">Study Log</th><th class="num">Col Log</th><th>Focus</th><th>Remarks</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div></div>'
    );
  };
})(window.CFA);
