/**
 * calendar.js — Interactive Monthly, Weekly, and Daily Study Calendar.
 */
window.CFA = window.CFA || {};

(function (CFA) {
  CFA.renderCalendar = function (computed, selectedDate, ui) {
    const viewMode = ui.calViewMode || 'month';
    const cursorMonth = ui.calCursorMonth || computed.dashboard.todayDate.slice(0, 7);

    const dayMap = new Map();
    for (let i = 0; i < computed.dailyLogs.length; i++) {
      dayMap.set(computed.dailyLogs[i].date, computed.dailyLogs[i]);
    }

    const monthTitle = CFA.parseDate(cursorMonth + '-01').toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    let mainCalHtml = '';
    if (viewMode === 'month') {
      const parts = cursorMonth.split('-').map(Number);
      const year = parts[0];
      const month = parts[1];
      const startDow = new Date(year, month - 1, 1).getDay();
      const daysInMonth = new Date(year, month, 0).getDate();

      let cellsHtml = '';
      for (let i = 0; i < startDow; i++) {
        cellsHtml += '<div class="cal-cell cal-empty"></div>';
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = year + '-' + String(month).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        const e = dayMap.get(iso);
        const isSelected = iso === selectedDate;
        const isToday = iso === computed.dashboard.todayDate;
        const isBuffer = e && e.livePlanMode.includes('BUFFER');
        const isOff = e && e.studyHrsAvailable <= 0;
        let cls = 'cal-cell';
        if (isSelected) cls += ' cal-selected';
        else if (isToday) cls += ' cal-today';
        else if (isBuffer) cls += ' cal-buffer';
        else if (isOff) cls += ' cal-off';

        let body = '<span class="muted">—</span>';
        if (e) {
          if (isBuffer) body = '<div class="cal-tag text-amber">Buffer / Rev</div>';
          else if (isOff) body = '<div class="cal-tag text-purple">Off / College</div>';
          else {
            body =
              '<div class="cal-tag">' +
              (e.liveEffortHrs > 0 ? e.liveEffortHrs.toFixed(1) + 'h plan' : e.baseEffortHrs > 0 ? e.baseEffortHrs.toFixed(1) + 'h base' : 'Free') +
              '</div>' +
              (e.liveLectures > 0 || e.lecturesDone > 0
                ? '<div class="cal-tag text-blue">' + (e.lecturesDone > 0 ? e.lecturesDone + ' done' : e.liveLectures + ' lec') + '</div>'
                : '');
          }
        }

        cellsHtml +=
          '<button type="button" class="' + cls + '" data-action="cal-select-date" data-date="' + iso + '">' +
          '<div class="cal-cell-top"><strong>' + d + '</strong>' +
          (e && e.collegeHrsPlanned > 0 ? '<span class="badge badge-purple">C:' + e.collegeHrsPlanned + 'h</span>' : '') +
          '</div>' +
          '<div class="cal-cell-body">' + body + '</div>' +
          '</button>';
      }

      mainCalHtml =
        '<div class="cal-dow-row"><div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div></div>' +
        '<div class="cal-grid">' + cellsHtml + '</div>';
    } else if (viewMode === 'week') {
      const selEntry = dayMap.get(selectedDate);
      const weekNum = selEntry ? selEntry.weekNum : 1;
      const weekEntries = computed.dailyLogs.filter(function (x) { return x.weekNum === weekNum; });
      mainCalHtml =
        '<h3 style="margin-bottom:10px">Week ' + weekNum + ' Schedule</h3><div class="stack-sm">' +
        weekEntries
          .map(function (e) {
            return (
              '<button type="button" class="week-row ' + (e.date === selectedDate ? 'cal-selected' : '') + '" data-action="cal-select-date" data-date="' + e.date + '">' +
              '<div><strong>' + CFA.formatDisplayDate(e.date) + ' (' + e.dayOfWeek + ')</strong><div class="muted">' + CFA.escapeHtml(e.livePlanMode) + '</div></div>' +
              '<div class="toolbar-actions"><span>Avail: ' + e.studyHrsAvailable.toFixed(1) + 'h</span><span class="text-blue">Plan: ' + e.liveEffortHrs.toFixed(1) + 'h</span><span class="text-emerald">Done: ' + e.effortHrsDone.toFixed(1) + 'h</span></div>' +
              '</button>'
            );
          })
          .join('') +
        '</div>';
    } else {
      const isPast = selectedDate < computed.dashboard.todayDate;
      const dayTasks = computed.tasks.filter(function (t) {
        if (t.doneDate === selectedDate) return true;
        return isPast ? t.basePlannedDate === selectedDate : t.livePlannedDate === selectedDate;
      });
      mainCalHtml =
        '<h3 style="margin-bottom:10px">Daily Schedule — ' + CFA.formatDisplayDate(selectedDate) + '</h3>' +
        (dayTasks.length === 0
          ? '<p class="empty-msg">No tasks scheduled on this day.</p>'
          : '<div class="stack-sm">' +
            dayTasks
              .map(function (t) {
                return '<div class="week-row"><div><strong>' + CFA.escapeHtml(t.subject) + '</strong> · ' + CFA.escapeHtml(t.readingId) + ' · ' + CFA.escapeHtml(t.taskName) + '</div><span class="text-blue"><strong>' + t.effortHrs.toFixed(2) + 'h</strong></span></div>';
              })
              .join('') +
            '</div>');
    }

    // Selected Date Drawer
    const selEntry = dayMap.get(selectedDate);
    const isPastSel = selectedDate < computed.dashboard.todayDate;
    const selTasks = computed.tasks.filter(function (t) {
      if (t.doneDate === selectedDate) return true;
      return isPastSel ? t.basePlannedDate === selectedDate : t.livePlannedDate === selectedDate;
    });

    const drawerTasksHtml =
      selTasks.length === 0
        ? '<p class="empty-msg">No tasks on this date.</p>'
        : selTasks
            .map(function (t) {
              return (
                '<div class="drawer-task"><div><strong>' + CFA.escapeHtml(t.subject + ' · ' + t.taskName) + '</strong><div class="muted">' + CFA.escapeHtml(t.readingId + ' (' + t.readingName + ')') + '</div></div>' +
                '<span class="badge ' + (t.doneDate ? 'badge-emerald' : 'badge-blue') + '">' + (t.doneDate ? 'Done' : t.effortHrs.toFixed(1) + 'h') + '</span></div>'
              );
            })
            .join('');

    return (
      '<div class="stack">' +
      '<div class="card card-pad-sm toolbar-row">' +
      '<div class="toolbar-actions">' +
      '<button type="button" class="btn-secondary" data-action="cal-shift-month" data-delta="-1">&larr;</button>' +
      '<strong style="min-width:140px;text-align:center">' + monthTitle + '</strong>' +
      '<button type="button" class="btn-secondary" data-action="cal-shift-month" data-delta="1">&rarr;</button>' +
      '</div>' +
      '<div class="toolbar-actions">' +
      '<button type="button" class="tab-btn ' + (viewMode === 'month' ? 'active' : '') + '" data-action="cal-mode" data-mode="month">Month</button>' +
      '<button type="button" class="tab-btn ' + (viewMode === 'week' ? 'active' : '') + '" data-action="cal-mode" data-mode="week">Week</button>' +
      '<button type="button" class="tab-btn ' + (viewMode === 'day' ? 'active' : '') + '" data-action="cal-mode" data-mode="day">Day</button>' +
      '</div></div>' +
      '<div class="grid-3-1">' +
      '<div class="card card-pad">' + mainCalHtml + '</div>' +
      '<div class="card card-pad stack-sm">' +
      '<div class="section-head"><div><h3>' + CFA.formatDisplayDate(selectedDate) + '</h3><p class="muted">' + (selEntry ? 'Day #' + selEntry.dayNum + ' · Week ' + selEntry.weekNum + ' · ' + selEntry.dayType : 'Outside plan range') + '</p></div>' +
      '<button type="button" class="btn-primary" data-action="goto-date" data-date="' + selectedDate + '">Execute</button></div>' +
      (selEntry
        ? '<div class="grid-2">' +
          '<div class="mini-box"><div class="mini-lbl">Study Capacity</div><div class="mini-val">' + selEntry.studyHrsAvailable.toFixed(1) + ' h</div></div>' +
          '<div class="mini-box"><div class="mini-lbl">College Planned</div><div class="mini-val text-purple">' + selEntry.collegeHrsPlanned.toFixed(1) + ' h</div></div>' +
          '<div class="mini-box"><div class="mini-lbl">Live Planned</div><div class="mini-val text-blue">' + selEntry.liveEffortHrs.toFixed(2) + ' h</div></div>' +
          '<div class="mini-box"><div class="mini-lbl">Actual Done</div><div class="mini-val text-emerald">' + selEntry.effortHrsDone.toFixed(2) + ' h</div></div>' +
          '</div>'
        : '') +
      '<div><strong>Scheduled Tasks (' + selTasks.length + ')</strong><div class="drawer-list">' + drawerTasksHtml + '</div></div>' +
      '</div></div></div>'
    );
  };
})(window.CFA);
