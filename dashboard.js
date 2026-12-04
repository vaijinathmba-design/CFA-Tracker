/**
 * dashboard.js — Overview Dashboard & Today's Study Plan views.
 */
window.CFA = window.CFA || {};

(function (CFA) {
  function kpiCard(label, value, subtext, icon, accent, trendHtml, navTarget) {
    const clickAttr = navTarget ? ' data-action="nav" data-section="' + navTarget + '" style="cursor:pointer;"' : '';
    return (
      '<div class="card kpi-card"' +
      clickAttr +
      '>' +
      '<div class="kpi-top">' +
      '<span class="kpi-label">' + CFA.escapeHtml(label) + '</span>' +
      '<span class="kpi-icon accent-' + accent + '"><i data-lucide="' + icon + '"></i></span>' +
      '</div>' +
      '<div class="kpi-val">' + CFA.escapeHtml(value) + '</div>' +
      (subtext ? '<div class="kpi-sub">' + CFA.escapeHtml(subtext) + '</div>' : '') +
      (trendHtml || '') +
      '</div>'
    );
  }

  CFA.renderOverview = function (computed) {
    const d = computed.dashboard;
    const pct = (d.overallCompletionPct * 100).toFixed(1);
    const radius = 68;
    const circ = 2 * Math.PI * radius;
    const offset = circ - (Math.min(100, Math.max(0, d.overallCompletionPct * 100)) / 100) * circ;

    const statusBadgeClass =
      d.scheduleStatus === 'Behind plan' ? 'badge-rose' : 'badge-emerald';

    const kpisHtml =
      '<div class="grid-4">' +
      kpiCard(
        'Overall Syllabus Completion',
        pct + '%',
        'Planned by today: ' + (d.plannedCompletionByTodayPct * 100).toFixed(1) + '%',
        'target',
        'blue',
        '<div class="kpi-trend ' + (d.scheduleStatus === 'Behind plan' ? 'text-rose' : 'text-emerald') + '">' + d.scheduleStatus + '</div>'
      ) +
      kpiCard(
        'Total Planned Effort',
        d.totalPlannedEffortHrs.toFixed(1) + ' h',
        'Content: ' + (d.lectureContentMinTotal / 60).toFixed(1) + 'h + ' + d.readingHrsTotal + 'h reading',
        'clock',
        'cyan'
      ) +
      kpiCard(
        'Actual Effort Completed',
        d.actualEffortHrsDone.toFixed(1) + ' h',
        'Baseline by yesterday: ' + d.plannedEffortByYesterdayHrs.toFixed(1) + ' h',
        'check-circle-2',
        'emerald'
      ) +
      kpiCard(
        'Remaining Effort',
        d.remainingEffortHrs.toFixed(1) + ' h',
        'Projected finish: ' + CFA.formatDisplayDate(d.projectedFinishDate),
        'hourglass',
        'amber'
      ) +
      kpiCard(
        'Lectures Completed',
        d.lecturesDone + ' / ' + d.lecturesTotal,
        'Content: ' + (d.lectureContentMinDone / 60).toFixed(1) + ' / ' + (d.lectureContentMinTotal / 60).toFixed(1) + ' h',
        'play-circle',
        'blue',
        '',
        'lectures'
      ) +
      kpiCard(
        'Readings Completed',
        d.readingHrsDone + ' / ' + d.readingHrsTotal + ' h',
        'Fully revised: ' + d.readingsFullyRevised + ' / ' + d.totalReadingBlocks + ' blocks',
        'book-open',
        'purple',
        '',
        'readings'
      ) +
      kpiCard(
        'Overdue Tasks',
        String(d.overdueTasksCount),
        d.backlogHrsVsBaseline.toFixed(1) + ' h backlog vs baseline',
        'alert-triangle',
        d.overdueTasksCount > 0 ? 'rose' : 'emerald',
        '',
        'today'
      ) +
      kpiCard(
        'Days Until Exam',
        d.daysLeftToExam + ' d',
        d.daysVsExam > 0
          ? 'Live plan overruns by ' + d.daysVsExam + ' d'
          : 'On track (' + Math.abs(d.daysVsExam) + ' d buffer)',
        'calendar-clock',
        d.daysVsExam > 0 ? 'amber' : 'emerald',
        '',
        'roadmap'
      ) +
      '</div>';

    // Alerts HTML
    let alertsHtml = '';
    for (let i = 0; i < d.alerts.length; i++) {
      const al = d.alerts[i];
      const iconName = al.type === 'success' ? 'check' : al.type === 'info' ? 'info' : 'alert-triangle';
      alertsHtml +=
        '<div class="alert-item alert-' + al.type + '">' +
        '<i data-lucide="' + iconName + '"></i>' +
        '<span>' + CFA.escapeHtml(al.text) + '</span>' +
        '</div>';
    }

    // Trajectory + Alerts
    const trajectoryHtml =
      '<div class="grid-3-2">' +
      '<div class="card card-pad trajectory-card">' +
      '<div class="circ-wrap">' +
      '<svg width="160" height="160" style="transform:rotate(-90deg)">' +
      '<circle cx="80" cy="80" r="' + radius + '" fill="none" stroke="#e2e8f0" stroke-width="12"/>' +
      '<circle cx="80" cy="80" r="' + radius + '" fill="none" stroke="#1d4ed8" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + circ + '" stroke-dashoffset="' + offset + '"/>' +
      '</svg>' +
      '<div class="circ-center">' +
      '<div class="circ-pct">' + pct + '%</div>' +
      '<div class="circ-lbl">Effort Done</div>' +
      '<div class="circ-sub">' + d.actualEffortHrsDone.toFixed(1) + ' / ' + d.totalPlannedEffortHrs.toFixed(0) + ' h</div>' +
      '</div>' +
      '</div>' +
      '<div class="traj-info">' +
      '<div class="traj-head"><div><h2>Preparation Trajectory</h2><p class="muted">Effort-weighted completion across all 5 sequential tracks</p></div>' +
      '<span class="badge ' + statusBadgeClass + '">' + d.scheduleStatus + '</span></div>' +
      '<div class="mini-grid-4">' +
      '<div class="mini-box"><div class="mini-lbl">Completed</div><div class="mini-val text-emerald">' + d.actualEffortHrsDone.toFixed(1) + ' h</div></div>' +
      '<div class="mini-box"><div class="mini-lbl">Remaining</div><div class="mini-val text-amber">' + d.remainingEffortHrs.toFixed(1) + ' h</div></div>' +
      '<div class="mini-box"><div class="mini-lbl">Projected Finish</div><div class="mini-val">' + CFA.formatShortDate(d.projectedFinishDate) + '</div></div>' +
      '<div class="mini-box"><div class="mini-lbl">Target Exam</div><div class="mini-val text-blue">' + CFA.formatShortDate(computed.setup.examDate) + '</div></div>' +
      '</div></div></div>' +
      '<div class="card card-pad"><div class="section-head"><h3>Command Alerts</h3><span class="muted">Live Engine</span></div><div class="alerts-list">' + alertsHtml + '</div></div>' +
      '</div>';

    // 9 Subject Cards
    let subjectsHtml = '';
    for (let i = 0; i < computed.subjectProgress.length; i++) {
      const s = computed.subjectProgress[i];
      const meta = CFA.SUBJECT_MAP[s.subject];
      const badgeCls =
        s.status === 'Completed' || s.status === 'Ahead of plan'
          ? 'badge-emerald'
          : s.status === 'Behind plan'
            ? 'badge-rose'
            : 'badge-blue';
      subjectsHtml +=
        '<button type="button" class="card card-hover subject-card" data-action="subject-drill" data-subject="' + CFA.escapeHtml(s.subject) + '">' +
        '<div class="sub-head"><div>' +
        '<div class="sub-title"><span class="dot" style="background:' + meta.color + '"></span><strong>' + CFA.escapeHtml(s.subject) + '</strong> <span class="muted">Track ' + s.trackId + '</span></div>' +
        '<div class="sub-full">' + CFA.escapeHtml(s.fullName) + '</div>' +
        '</div><span class="badge ' + badgeCls + '">' + s.status + '</span></div>' +
        '<div class="sub-prog-row"><span>Overall Effort</span><strong>' + (s.overallPct * 100).toFixed(1) + '%</strong></div>' +
        '<div class="prog-bar"><div class="prog-fill" style="width:' + Math.min(100, s.overallPct * 100) + '%;background:' + meta.color + '"></div></div>' +
        '<div class="sub-stats">' +
        '<div><span class="muted">Lectures</span><strong>' + s.lecturesDone + '/' + s.lecturesTotal + '</strong></div>' +
        '<div><span class="muted">Min Done</span><strong>' + s.minDone + '/' + s.minTotal + '</strong></div>' +
        '<div><span class="muted">Remaining</span><strong class="text-amber">' + s.remainingEffortHrs.toFixed(1) + ' h</strong></div>' +
        '</div></button>';
    }

    // Charts containers
    const chartsHtml =
      '<div class="grid-2">' +
      '<div class="card card-pad"><h3>Daily Study Effort Trend (h)</h3><div class="chart-box"><canvas id="chart-daily-trend"></canvas></div></div>' +
      '<div class="card card-pad"><h3>Weekly Planned vs Completed Effort (h)</h3><div class="chart-box"><canvas id="chart-weekly-effort"></canvas></div></div>' +
      '<div class="card card-pad"><h3>Cumulative Preparation Progress (h)</h3><div class="chart-box"><canvas id="chart-cum-progress"></canvas></div></div>' +
      '<div class="card card-pad"><h3>Lecture vs Reading Completion (%)</h3><div class="chart-box"><canvas id="chart-lec-vs-read"></canvas></div></div>' +
      '<div class="card card-pad"><h3>Reading & Revision Pipeline (83 Blocks)</h3><div class="chart-box"><canvas id="chart-rev-pipeline"></canvas></div></div>' +
      '<div class="card card-pad"><h3>Planned Effort Distribution (h)</h3><div class="chart-box"><canvas id="chart-effort-dist"></canvas></div></div>' +
      '</div>';

    // Heatmap
    const heatmapHtml =
      '<div class="card card-pad">' +
      '<div class="section-head"><h3>Study Consistency Heatmap (150-Day Window)</h3>' +
      '<button type="button" class="link-btn" data-action="nav" data-section="performance">Full Performance Analytics &rarr;</button></div>' +
      CFA.renderHeatmapHTML(computed.dailyLogs, d.todayDate) +
      '</div>';

    // Next 7 Days
    const next7 = computed.dailyLogs.filter(function (x) { return x.date >= d.todayDate; }).slice(0, 7);
    let rows7 = '';
    for (let i = 0; i < next7.length; i++) {
      const row = next7[i];
      const modeCls = row.livePlanMode.includes('BUFFER')
        ? 'badge-amber'
        : row.livePlanMode.includes('OFF')
          ? 'badge-purple'
          : 'badge-blue';
      rows7 +=
        '<tr class="row-click" data-action="goto-date" data-date="' + row.date + '">' +
        '<td>' + CFA.formatDisplayDate(row.date) + '</td>' +
        '<td class="muted">' + row.dayOfWeek + '</td>' +
        '<td><span class="badge ' + modeCls + '">' + CFA.escapeHtml(row.livePlanMode) + '</span></td>' +
        '<td class="num">' + row.studyHrsAvailable.toFixed(1) + '</td>' +
        '<td class="num text-purple">' + row.collegeHrsPlanned.toFixed(1) + '</td>' +
        '<td class="num">' + row.liveContentMin + '</td>' +
        '<td class="num">' + row.liveLectures + '</td>' +
        '<td class="num">' + row.liveReadings + '</td>' +
        '<td class="num text-blue"><strong>' + row.liveEffortHrs.toFixed(2) + '</strong></td>' +
        '</tr>';
    }

    const next7Html =
      '<div class="card card-pad">' +
      '<div class="section-head"><div><h3>Next 7 Days (Live Plan)</h3><p class="muted">Click any day to open its execution plan</p></div>' +
      '<button type="button" class="link-btn" data-action="nav" data-section="calendar">Open Study Calendar &rarr;</button></div>' +
      '<div class="table-wrap"><table><thead><tr>' +
      '<th>Date</th><th>Day</th><th>Plan Mode</th><th class="num">Avail (h)</th><th class="num">College (h)</th><th class="num">Lecture Min</th><th class="num">Lectures</th><th class="num">Readings</th><th class="num">Effort (h)</th>' +
      '</tr></thead><tbody>' + rows7 + '</tbody></table></div></div>';

    return (
      '<div class="stack">' +
      kpisHtml +
      trajectoryHtml +
      '<div class="section-head"><h2>Subject-Wise Progress (9 Topics)</h2><button type="button" class="link-btn" data-action="nav" data-section="subjects">Detailed Matrix &rarr;</button></div>' +
      '<div class="grid-3">' + subjectsHtml + '</div>' +
      chartsHtml +
      heatmapHtml +
      next7Html +
      '</div>'
    );
  };

  CFA.mountOverviewCharts = function (computed) {
    const d = computed.dashboard;
    const logs = computed.dailyLogs;
    const todayIdx = Math.max(0, logs.findIndex(function (x) { return x.date === d.todayDate; }));
    const slice = logs.slice(Math.max(0, todayIdx - 10), Math.max(0, todayIdx - 10) + 21);

    CFA.renderLineChart(
      'chart-daily-trend',
      slice.map(function (x) { return CFA.formatShortDate(x.date); }),
      [
        {
          label: 'Planned (h)',
          data: slice.map(function (x) { return Number(x.baseEffortHrs.toFixed(2)); }),
          borderColor: '#1d4ed8',
          backgroundColor: 'rgba(29, 78, 216, 0.1)',
        },
        {
          label: 'Actual (h)',
          data: slice.map(function (x) { return Number((x.studyHrsLogged !== null ? x.studyHrsLogged : x.effortHrsDone).toFixed(2)); }),
          borderColor: '#059669',
          backgroundColor: 'rgba(5, 150, 105, 0.15)',
        },
      ]
    );

    const wSlice = computed.weeklySummaries.slice(0, 15);
    CFA.renderBarChart(
      'chart-weekly-effort',
      wSlice.map(function (w) { return 'W' + w.weekNum; }),
      [
        { label: 'Planned (h)', data: wSlice.map(function (w) { return Number(w.effortPlannedHrs.toFixed(1)); }), backgroundColor: '#1d4ed8' },
        { label: 'Done (h)', data: wSlice.map(function (w) { return Number(w.effortDoneHrs.toFixed(1)); }), backgroundColor: '#059669' },
      ]
    );

    let cumP = 0;
    let cumA = 0;
    const cumPlanned = [];
    const cumActual = [];
    for (let i = 0; i < wSlice.length; i++) {
      cumP += wSlice[i].effortPlannedHrs;
      cumA += wSlice[i].effortDoneHrs;
      cumPlanned.push(Number(cumP.toFixed(1)));
      cumActual.push(Number(cumA.toFixed(1)));
    }
    CFA.renderLineChart(
      'chart-cum-progress',
      wSlice.map(function (w) { return 'W' + w.weekNum; }),
      [
        { label: 'Planned Cumulative (h)', data: cumPlanned, borderColor: '#0284c7', backgroundColor: 'rgba(2, 132, 199, 0.1)' },
        { label: 'Actual Cumulative (h)', data: cumActual, borderColor: '#059669', backgroundColor: 'rgba(5, 150, 105, 0.18)' },
      ]
    );

    CFA.renderBarChart(
      'chart-lec-vs-read',
      computed.subjectProgress.map(function (s) { return s.subject; }),
      [
        { label: 'Lectures %', data: computed.subjectProgress.map(function (s) { return Number((s.lecturePct * 100).toFixed(1)); }), backgroundColor: '#1d4ed8' },
        {
          label: 'Readings %',
          data: computed.subjectProgress.map(function (s) {
            return s.readingHrsTotal > 0 ? Number(((s.readingHrsDone / s.readingHrsTotal) * 100).toFixed(1)) : 0;
          }),
          backgroundColor: '#7c3aed',
        },
      ],
      false,
      100
    );

    const stageMap = {
      'Not Started': 0,
      'In Progress': 0,
      'Lectures Completed': 0,
      'Reading Completed': 0,
      'Notes Completed': 0,
      'Revision 1': 0,
      'Revision 2': 0,
      'Question Bank': 0,
    };
    computed.readings.forEach(function (r) {
      if (stageMap[r.stage] !== undefined) stageMap[r.stage]++;
    });
    CFA.renderBarChart(
      'chart-rev-pipeline',
      ['Not Started', 'In Prog', 'Lec Done', 'Read Done', 'Notes', 'Rev 1', 'Rev 2', 'Q-Bank'],
      [{ label: 'Blocks', data: Object.values(stageMap), backgroundColor: '#0284c7' }]
    );

    const watchH = computed.tasks.filter(function (t) { return t.type === 'Lecture'; }).reduce(function (s, t) { return s + t.watchMin / 60; }, 0);
    const notesH = computed.tasks.filter(function (t) { return t.type === 'Lecture'; }).reduce(function (s, t) { return s + t.notesRevMin / 60; }, 0);
    const readH = computed.tasks.filter(function (t) { return t.type === 'Reading'; }).reduce(function (s, t) { return s + t.effortHrs; }, 0);
    CFA.renderDoughnutChart(
      'chart-effort-dist',
      ['Lecture Watch (h)', 'Notes & Revision (h)', 'Curriculum Reading (h)'],
      [Number(watchH.toFixed(1)), Number(notesH.toFixed(1)), Number(readH.toFixed(1))],
      ['#1d4ed8', '#0284c7', '#7c3aed']
    );
  };

  CFA.renderTodayPlan = function (computed, selectedDate) {
    const dayEntry = computed.dailyLogs.find(function (d) { return d.date === selectedDate; });
    const isPast = selectedDate < computed.dashboard.todayDate;
    const dayTasks = computed.tasks.filter(function (t) {
      if (t.doneDate === selectedDate) return true;
      return isPast ? t.basePlannedDate === selectedDate : t.livePlannedDate === selectedDate;
    });

    const dueRevisions = computed.readings.filter(function (r) {
      return (
        (r.rev1DueOn && !r.rev1DoneOn && r.rev1DueOn <= selectedDate) ||
        (r.rev2DueOn && !r.rev2DoneOn && r.rev2DueOn <= selectedDate)
      );
    });

    const plannedEffort = dayTasks.reduce(function (s, t) { return s + t.effortHrs; }, 0);
    const completedEffort = dayTasks
      .filter(function (t) { return t.doneDate === selectedDate || Boolean(t.doneDate); })
      .reduce(function (s, t) { return s + t.effortHrs; }, 0);
    const plannedWatchMin = dayTasks.reduce(function (s, t) { return s + t.watchMin; }, 0);
    const lecCount = dayTasks.filter(function (t) { return t.type === 'Lecture'; }).length;
    const readCount = dayTasks.filter(function (t) { return t.type === 'Reading'; }).length;
    const compPct = plannedEffort > 0 ? (completedEffort / plannedEffort) * 100 : 0;

    let rowsHtml = '';
    for (let i = 0; i < dayTasks.length; i++) {
      const t = dayTasks[i];
      const isDone = Boolean(t.doneDate);
      const meta = CFA.SUBJECT_MAP[t.subject];
      const statusBadge = isDone
        ? '<span class="badge badge-emerald">Done</span>'
        : t.isCarryOver
          ? '<span class="badge badge-amber">Carry-over</span>'
          : '<span class="badge badge-blue">On schedule</span>';

      rowsHtml +=
        '<tr class="' + (isDone ? 'row-done' : '') + '">' +
        '<td><button type="button" class="icon-toggle ' + (isDone ? 'is-done' : '') + '" data-action="toggle-task" data-id="' + t.id + '" title="Toggle complete"><i data-lucide="' + (isDone ? 'check-circle-2' : 'circle') + '"></i></button></td>' +
        '<td><span class="badge" style="background:' + meta.badgeBg + ';color:' + meta.badgeText + '">' + CFA.escapeHtml(t.subject) + '</span></td>' +
        '<td><div><strong>' + CFA.escapeHtml(t.readingId) + '</strong></div><div class="muted">' + CFA.escapeHtml(t.readingName) + '</div></td>' +
        '<td><strong>' + CFA.escapeHtml(t.taskName) + '</strong></td>' +
        '<td>' + t.type + '</td>' +
        '<td class="num">' + (t.lectureMin ? t.lectureMin + 'm' : '—') + '</td>' +
        '<td class="num">' + (t.watchMin ? Math.round(t.watchMin) + 'm' : '—') + '</td>' +
        '<td class="num">' + (t.notesRevMin ? Math.round(t.notesRevMin) + 'm' : '—') + '</td>' +
        '<td class="num text-blue"><strong>' + t.effortHrs.toFixed(2) + 'h</strong></td>' +
        '<td>' + statusBadge + '</td>' +
        '<td><div class="inline-edit-row">' +
        '<input type="date" class="input-sm" data-action="task-done-date" data-id="' + t.id + '" value="' + CFA.escapeHtml(t.doneDate) + '">' +
        '<input type="text" class="input-sm" style="width:130px" placeholder="Add note..." data-action="task-note" data-id="' + t.id + '" value="' + CFA.escapeHtml(t.notes || '') + '">' +
        '</div></td>' +
        '</tr>';
    }

    let revHtml = '';
    if (dueRevisions.length > 0) {
      let revCards = '';
      for (let i = 0; i < dueRevisions.length; i++) {
        const r = dueRevisions[i];
        revCards +=
          '<div class="rev-due-card"><div><strong>' + CFA.escapeHtml(r.readingId + ' · ' + r.subject) + '</strong><div class="muted">' + CFA.escapeHtml(r.readingLabel) + '</div></div><i data-lucide="clock"></i></div>';
      }
      revHtml =
        '<div class="card card-pad"><div class="section-head"><h3>Revisions Due (' + dueRevisions.length + ')</h3>' +
        '<button type="button" class="link-btn" data-action="nav" data-section="readings">Manage in Reading & Revision &rarr;</button></div>' +
        '<div class="grid-3">' + revCards + '</div></div>';
    }

    const focusOptions = [1, 2, 3, 4, 5]
      .map(function (n) {
        const sel = dayEntry && dayEntry.focusScore === n ? ' selected' : '';
        return '<option value="' + n + '"' + sel + '>' + n + ' / 5</option>';
      })
      .join('');

    return (
      '<div class="stack">' +
      '<div class="card card-pad toolbar-row">' +
      '<div><h2>Mission for ' + CFA.formatDisplayDate(selectedDate) +
      (selectedDate === computed.dashboard.todayDate ? ' <span class="badge badge-blue">Today</span>' : '') +
      '</h2><p class="muted">' + (dayEntry ? 'Plan Day #' + dayEntry.dayNum + ' · ' + dayEntry.dayType + ' · ' + CFA.escapeHtml(dayEntry.livePlanMode) : 'Outside 150-day plan window') + '</p></div>' +
      '<div class="toolbar-actions">' +
      '<input type="date" class="input-sm" data-action="select-date" value="' + selectedDate + '">' +
      '<button type="button" class="btn-secondary" data-action="goto-date" data-date="' + computed.dashboard.todayDate + '">Jump to Today</button>' +
      '</div></div>' +
      '<div class="grid-6">' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Available Capacity</div><div class="mini-val">' + (dayEntry ? dayEntry.studyHrsAvailable.toFixed(1) + ' h' : '—') + '</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Planned Effort</div><div class="mini-val text-blue">' + plannedEffort.toFixed(2) + ' h</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Completed Effort</div><div class="mini-val text-emerald">' + completedEffort.toFixed(2) + ' h</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Daily Completion</div><div class="mini-val">' + compPct.toFixed(0) + '%</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Watch Time / Cap</div><div class="mini-val">' + Math.round(plannedWatchMin) + ' / ' + (dayEntry ? dayEntry.watchCapMin : 0) + ' m</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Tasks</div><div class="mini-val">' + lecCount + ' Lec · ' + readCount + ' Read</div></div>' +
      '</div>' +
      (dayEntry
        ? '<div class="card card-pad-sm toolbar-row"><strong>Quick Evening Log (' + CFA.formatDisplayDate(selectedDate) + '):</strong>' +
          '<div class="toolbar-actions">' +
          '<label class="inline-lbl">Study hrs: <input type="number" step="0.5" min="0" max="24" class="input-sm" style="width:76px" data-action="day-study-hrs" data-date="' + selectedDate + '" value="' + (dayEntry.studyHrsLogged !== null ? dayEntry.studyHrsLogged : '') + '"></label>' +
          '<label class="inline-lbl">Focus (1-5): <select class="input-sm" data-action="day-focus" data-date="' + selectedDate + '"><option value="">—</option>' + focusOptions + '</select></label>' +
          '<button type="button" class="link-btn" data-action="nav" data-section="daily-log">Full Daily Log &rarr;</button>' +
          '</div></div>'
        : '') +
      '<div class="card card-pad">' +
      '<div class="section-head"><h3>Scheduled Lectures & Readings (' + dayTasks.length + ')</h3><span class="muted">Click check circle to mark complete</span></div>' +
      (dayTasks.length === 0
        ? '<p class="empty-msg">No lectures or reading tasks scheduled for this date.</p>'
        : '<div class="table-wrap"><table><thead><tr><th>Done</th><th>Subject</th><th>Reading</th><th>Task</th><th>Type</th><th class="num">Content</th><th class="num">Watch</th><th class="num">Notes</th><th class="num">Effort</th><th>Status</th><th>Done Date & Notes</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>') +
      '</div>' +
      revHtml +
      '</div>'
    );
  };
})(window.CFA);
