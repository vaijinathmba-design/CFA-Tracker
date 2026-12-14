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

  CFA.renderOverview = function (computed, ui) {
    const d = computed.dashboard;
    const pct = (d.overallCompletionPct * 100).toFixed(1);
    const radius = 68;
    const circ = 2 * Math.PI * radius;
    const offset = circ - (Math.min(100, Math.max(0, d.overallCompletionPct * 100)) / 100) * circ;
    const timer = (ui && ui.timer) || { running: false, seconds: 0 };
    const simSpeed = (ui && ui.simSpeed) || computed.setup.playbackSpeed;

    const statusBadgeClass =
      d.scheduleStatus === 'Behind plan' ? 'badge-rose' : 'badge-emerald';

    const kpisHtml =
      '<div class="grid-4">' +
      kpiCard(
        'Overall Syllabus Completion',
        pct + '%',
        d.actualEffortHrsDone.toFixed(1) + ' of ' + d.totalPlannedEffortHrs.toFixed(0) + ' planned hours',
        'target',
        'blue',
        '<div class="kpi-trend ' + (d.deltaVsPlan < -0.5 ? 'text-rose' : 'text-emerald') + '">' + CFA.escapeHtml(d.scheduleStatus) + '</div>'
      ) +
      kpiCard(
        'Chapters / Reading Hours',
        d.readingHrsDone + ' / ' + d.readingHrsTotal,
        'Due next 7d: ' + d.chaptersDueNext7Days + ' · Overdue: ' + d.overdueChaptersCount,
        'book-open',
        'purple',
        '',
        'readings'
      ) +
      kpiCard(
        'Lectures Completed',
        d.lecturesDone + ' / ' + d.lecturesTotal,
        'Watch time done: ' + (d.watchMinDone / 60).toFixed(0) + ' of ' + (d.watchMinTotal / 60).toFixed(0) + ' h (@' + computed.setup.playbackSpeed + 'x)',
        'play-circle',
        'blue',
        '',
        'lectures'
      ) +
      kpiCard(
        'Fixed Plan Ends',
        CFA.formatShortDate(d.projectedFinishDate),
        d.daysVsExam <= 0 ? Math.abs(d.daysVsExam) + ' days before exam (' + CFA.formatShortDate(computed.setup.examDate) + ')' : d.daysVsExam + ' days after exam',
        'calendar-clock',
        d.daysVsExam > 0 ? 'amber' : 'emerald',
        '',
        'roadmap'
      ) +
      kpiCard(
        "Today's Watch Plan",
        d.todayWatchCapMin > 0 ? d.todayTargetWatchMin + ' / ' + d.todayWatchCapMin + ' m' : '—',
        d.todayPlanMode,
        'clock',
        'cyan',
        '',
        'today'
      ) +
      kpiCard(
        'Free Hrs (Next 7 Days)',
        d.freeHrsNext7Days.toFixed(1) + ' h',
        'College / revision capacity in fixed plan',
        'hourglass',
        'amber',
        '',
        'projects'
      ) +
      kpiCard(
        'Overdue Tasks',
        String(d.overdueTasksCount),
        d.backlogHrsVsBaseline.toFixed(1) + ' h of backlog vs fixed plan',
        'alert-triangle',
        d.overdueTasksCount > 0 ? 'rose' : 'emerald',
        '',
        'today'
      ) +
      kpiCard(
        'Days Until Exam',
        d.daysLeftToExam + ' d',
        'Target: ' + CFA.formatDisplayDate(computed.setup.examDate) + ' · Notes pending: ' + d.notesPendingCount,
        'check-circle-2',
        'emerald'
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

    // Next 7 Days (Fixed Timetable)
    const next7 = computed.dailyLogs.filter(function (x) { return x.date >= d.todayDate; }).slice(0, 7);
    let rows7 = '';
    for (let i = 0; i < next7.length; i++) {
      const row = next7[i];
      const modeCls = row.basePlanMode.includes('BUFFER')
        ? 'badge-amber'
        : row.basePlanMode.includes('Free')
          ? 'badge-purple'
          : 'badge-blue';
      rows7 +=
        '<tr class="row-click" data-action="goto-date" data-date="' + row.date + '">' +
        '<td style="white-space:nowrap">' + CFA.formatDisplayDate(row.date) + '</td>' +
        '<td class="muted">' + row.dayOfWeek + '</td>' +
        '<td><span class="badge ' + modeCls + '">' + CFA.escapeHtml(row.basePlanMode) + '</span></td>' +
        '<td class="num">' + Math.round(row.baseWatchMin) + ' / ' + row.watchCapMin + '</td>' +
        '<td class="num text-blue"><strong>' + row.baseEffortHrs.toFixed(2) + '</strong></td>' +
        '<td class="num text-purple">' + (row.freeHrs || 0).toFixed(1) + '</td>' +
        '<td style="max-width:340px;white-space:pre-line;font-size:12px">' + CFA.escapeHtml(row.lecturesToWatch || '—') + '</td>' +
        '<td style="white-space:pre-line;font-size:12px">' + CFA.escapeHtml(row.chaptersCompletedToday || '—') + '</td>' +
        '</tr>';
    }

    const next7Html =
      '<div class="card card-pad">' +
      '<div class="section-head"><div><h3>Next 7 Days (Fixed Timetable)</h3><p class="muted">Click any day to open its mission & checklist</p></div>' +
      '<button type="button" class="link-btn" data-action="nav" data-section="calendar">Open Study Calendar &rarr;</button></div>' +
      '<div class="table-wrap"><table><thead><tr>' +
      '<th>Date</th><th>Day</th><th>Mode</th><th class="num">Watch / Cap</th><th class="num">Study Hrs</th><th class="num">Free Hrs</th><th>Lectures to Watch</th><th>Chapters Completed</th>' +
      '</tr></thead><tbody>' + rows7 + '</tbody></table></div></div>';

    // Interactive Command Strip: 1) Live Focus Timer, 2) What-If Speed Simulator, 3) Quick Mission + Deadlines
    const hrs = Math.floor(timer.seconds / 3600);
    const mins = Math.floor((timer.seconds % 3600) / 60);
    const secs = timer.seconds % 60;
    const timerText =
      String(hrs).padStart(2, '0') + ':' + String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');

    const remContentMin = Math.max(0, d.lectureContentMinTotal - d.lectureContentMinDone);
    const currentWatchHrs = remContentMin / computed.setup.playbackSpeed / 60;
    const simWatchHrs = remContentMin / simSpeed / 60;
    const savedHrs = currentWatchHrs - simWatchHrs;

    // Quick tasks: today's tasks or next upcoming 5 tasks if today is outside plan dates
    let quickTasks = computed.tasks.filter(function (t) { return t.basePlannedDate === d.todayDate; });
    let quickLabel = "Today's Checklist";
    if (quickTasks.length === 0) {
      quickTasks = computed.tasks.filter(function (t) { return !t.doneDate; }).slice(0, 5);
      quickLabel = 'Next Up in Queue';
    } else {
      quickTasks = quickTasks.slice(0, 6);
    }

    let quickTasksHtml = '';
    for (let i = 0; i < quickTasks.length; i++) {
      const qt = quickTasks[i];
      const isDone = Boolean(qt.doneDate);
      quickTasksHtml +=
        '<div class="quick-task-item' + (isDone ? ' is-done' : '') + '">' +
        '<div style="display:flex;align-items:center;gap:8px;min-width:0">' +
        '<button type="button" class="icon-toggle ' + (isDone ? 'is-done' : '') + '" data-action="toggle-task" data-id="' + qt.id + '"><i data-lucide="' + (isDone ? 'check-circle-2' : 'circle') + '"></i></button>' +
        '<div style="min-width:0"><strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + CFA.escapeHtml(qt.subject + ' · ' + qt.taskName) + '</strong>' +
        '<span class="muted">' + CFA.escapeHtml(qt.readingId) + ' · ' + qt.effortHrs.toFixed(2) + 'h</span></div>' +
        '</div>' +
        '<span class="badge ' + (isDone ? 'badge-emerald' : 'badge-blue') + '">' + (isDone ? 'Done' : qt.basePlannedDate.slice(5)) + '</span>' +
        '</div>';
    }

    let deadlinesHtml = '';
    const nextDeadlines = (d.nextChapterDeadlines || []).slice(0, 5);
    for (let i = 0; i < nextDeadlines.length; i++) {
      const ch = nextDeadlines[i];
      const dLeft = CFA.diffDays(d.todayDate, ch.plannedFinishBase);
      const cls = dLeft < 0 ? 'badge-rose' : dLeft <= 3 ? 'badge-amber' : 'badge-blue';
      deadlinesHtml +=
        '<div class="deadline-row">' +
        '<div><strong>' + CFA.escapeHtml(ch.subject + ' ' + ch.readingLabel) + '</strong> <span class="muted">(' + ch.lecturesDone + '/' + ch.lecturesTotal + ')</span></div>' +
        '<span class="badge ' + cls + '">' + CFA.formatShortDate(ch.plannedFinishBase) + ' (' + (dLeft >= 0 ? dLeft + 'd' : Math.abs(dLeft) + 'd late') + ')</span>' +
        '</div>';
    }

    const interactiveStripHtml =
      '<div class="interactive-strip">' +
      '<div class="card card-pad stack-sm">' +
      '<div class="section-head"><h3><i data-lucide="timer" style="width:16px;height:16px;vertical-align:middle;margin-right:6px"></i>Live Study Stopwatch</h3><span class="badge badge-blue">Interactive</span></div>' +
      '<div id="live-timer-display" class="timer-display">' + timerText + '</div>' +
      '<div class="toolbar-actions" style="justify-content:center">' +
      '<button type="button" class="btn-primary" data-action="timer-toggle">' + (timer.running ? 'Pause' : 'Start Focus') + '</button>' +
      '<button type="button" class="btn-secondary" data-action="timer-reset">Reset</button>' +
      '<button type="button" class="btn-secondary" data-action="timer-log"' + (timer.seconds < 60 ? ' disabled' : '') + '>Log to Today</button>' +
      '</div>' +
      '<p class="muted" style="text-align:center">Logs elapsed minutes directly into Today\'s Daily Log</p>' +
      '</div>' +
      '<div class="card card-pad stack-sm">' +
      '<div class="section-head"><h3>What-If Speed Simulator</h3><span class="badge badge-purple">' + simSpeed.toFixed(2) + 'x</span></div>' +
      '<input type="range" class="range-slider" min="1.0" max="2.0" step="0.05" data-action="sim-speed" value="' + simSpeed + '">' +
      '<div class="sim-grid">' +
      '<div class="mini-box"><div class="mini-lbl">Remaining Watch (@' + simSpeed.toFixed(2) + 'x)</div><div id="sim-watch-val" class="mini-val text-blue">' + simWatchHrs.toFixed(1) + ' h</div></div>' +
      '<div class="mini-box"><div class="mini-lbl">Time Saved vs ' + computed.setup.playbackSpeed + 'x</div><div id="sim-saved-val" class="mini-val ' + (savedHrs >= 0 ? 'text-emerald' : 'text-rose') + '">' + (savedHrs >= 0 ? '+' : '') + savedHrs.toFixed(1) + ' h</div></div>' +
      '</div>' +
      '<button type="button" class="btn-secondary" data-action="apply-sim-speed">Apply ' + simSpeed.toFixed(2) + 'x to Plan</button>' +
      '</div>' +
      '<div class="card card-pad stack-sm">' +
      '<div class="section-head"><h3>' + quickLabel + '</h3><button type="button" class="link-btn" data-action="nav" data-section="today">Full Plan &rarr;</button></div>' +
      '<div class="stack-sm">' + quickTasksHtml + '</div>' +
      '</div>' +
      '</div>';

    const deadlinesCardHtml =
      '<div class="card card-pad">' +
      '<div class="section-head"><h3>Upcoming Chapter Deadlines</h3><button type="button" class="link-btn" data-action="nav" data-section="readings">All 81 Chapters &rarr;</button></div>' +
      deadlinesHtml +
      '</div>';

    return (
      '<div class="stack">' +
      kpisHtml +
      interactiveStripHtml +
      trajectoryHtml +
      deadlinesCardHtml +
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
    const dayTasks = computed.tasks.filter(function (t) {
      return t.doneDate === selectedDate || t.basePlannedDate === selectedDate;
    });
    const overdueTasks = computed.tasks.filter(function (t) {
      return !t.doneDate && t.basePlannedDate < computed.dashboard.todayDate;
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

    let overdueHtml = '';
    if (overdueTasks.length > 0) {
      let ovRows = '';
      for (let i = 0; i < overdueTasks.length; i++) {
        const ot = overdueTasks[i];
        ovRows +=
          '<tr>' +
          '<td><button type="button" class="icon-toggle" data-action="toggle-task" data-id="' + ot.id + '" title="Mark done today"><i data-lucide="circle"></i></button></td>' +
          '<td><strong>' + CFA.escapeHtml(ot.subject) + '</strong></td>' +
          '<td>' + CFA.escapeHtml(ot.readingId) + ' (' + CFA.escapeHtml(ot.readingName) + ')</td>' +
          '<td>' + CFA.escapeHtml(ot.taskName) + '</td>' +
          '<td class="num">' + (ot.lectureMin ? ot.lectureMin + 'm' : '—') + '</td>' +
          '<td class="text-rose">' + ot.basePlannedDate + '</td>' +
          '<td class="num">' + ot.effortHrs.toFixed(2) + 'h</td>' +
          '</tr>';
      }
      overdueHtml =
        '<div class="card card-pad" style="border-color:#fecdd3"><div class="section-head"><h3 class="text-rose">OVERDUE — Still To Do (' + overdueTasks.length + ')</h3><span class="muted">Planned earlier, not yet marked done</span></div>' +
        '<div class="table-wrap"><table><thead><tr><th>Done</th><th>Subject</th><th>Chapter</th><th>Task</th><th class="num">Min</th><th>Was Due</th><th class="num">Effort</th></tr></thead><tbody>' + ovRows + '</tbody></table></div></div>';
    }

    const timetableBox = dayEntry
      ? '<div class="card card-pad stack-sm">' +
        '<div class="grid-3">' +
        '<div><div class="mini-lbl">LECTURES TO WATCH</div><div style="white-space:pre-line;font-size:13px;margin-top:4px">' + CFA.escapeHtml(dayEntry.lecturesToWatch || '—') + '</div></div>' +
        '<div><div class="mini-lbl">READING TO DO</div><div style="white-space:pre-line;font-size:13px;margin-top:4px">' + CFA.escapeHtml(dayEntry.readingToDo || '—') + '</div></div>' +
        '<div><div class="mini-lbl">CHAPTERS TO COMPLETE TODAY</div><div style="white-space:pre-line;font-size:13px;margin-top:4px;font-weight:700;color:#059669">' + CFA.escapeHtml(dayEntry.chaptersCompletedToday || '—') + '</div></div>' +
        '</div></div>'
      : '';

    return (
      '<div class="stack">' +
      '<div class="card card-pad toolbar-row">' +
      '<div><h2>Mission for ' + CFA.formatDisplayDate(selectedDate) +
      (selectedDate === computed.dashboard.todayDate ? ' <span class="badge badge-blue">Today</span>' : '') +
      '</h2><p class="muted">' + (dayEntry ? 'Plan Day #' + dayEntry.dayNum + ' · ' + CFA.escapeHtml(dayEntry.phase || dayEntry.dayType) + ' · ' + CFA.escapeHtml(dayEntry.basePlanMode) : 'Outside fixed timetable dates (14-Dec to 28-Feb)') + '</p></div>' +
      '<div class="toolbar-actions">' +
      '<input type="date" class="input-sm" data-action="select-date" value="' + selectedDate + '">' +
      '<button type="button" class="btn-secondary" data-action="goto-date" data-date="' + computed.dashboard.todayDate + '">Jump to Today</button>' +
      '</div></div>' +
      '<div class="grid-6">' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Study Hrs Planned</div><div class="mini-val">' + (dayEntry ? dayEntry.baseEffortHrs.toFixed(2) + ' h' : '—') + '</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Free Hrs (College/Rev)</div><div class="mini-val text-purple">' + (dayEntry ? (dayEntry.freeHrs || 0).toFixed(2) + ' h' : '—') + '</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Completed Effort</div><div class="mini-val text-emerald">' + completedEffort.toFixed(2) + ' h</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Daily Completion</div><div class="mini-val">' + compPct.toFixed(0) + '%</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Watch Plan / Cap</div><div class="mini-val">' + (dayEntry ? Math.round(dayEntry.baseWatchMin) + ' / ' + dayEntry.watchCapMin + ' m' : '—') + '</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Checklist Tasks</div><div class="mini-val">' + lecCount + ' Lec · ' + readCount + ' Read</div></div>' +
      '</div>' +
      timetableBox +
      (dayEntry
        ? '<div class="card card-pad-sm toolbar-row"><strong>Quick Evening Log (' + CFA.formatDisplayDate(selectedDate) + '):</strong>' +
          '<div class="toolbar-actions">' +
          '<label class="inline-lbl">Watch min: <input type="number" step="5" min="0" max="600" class="input-sm" style="width:76px" data-action="dl-num" data-field="watchMinLogged" data-date="' + selectedDate + '" value="' + (dayEntry.watchMinLogged !== null ? dayEntry.watchMinLogged : '') + '"></label>' +
          '<label class="inline-lbl">Study hrs: <input type="number" step="0.5" min="0" max="24" class="input-sm" style="width:76px" data-action="day-study-hrs" data-date="' + selectedDate + '" value="' + (dayEntry.studyHrsLogged !== null ? dayEntry.studyHrsLogged : '') + '"></label>' +
          '<label class="inline-lbl">Focus (1-5): <select class="input-sm" data-action="day-focus" data-date="' + selectedDate + '"><option value="">—</option>' + focusOptions + '</select></label>' +
          '<button type="button" class="link-btn" data-action="nav" data-section="daily-log">Full Daily Log &rarr;</button>' +
          '</div></div>'
        : '') +
      '<div class="card card-pad">' +
      '<div class="section-head"><h3>CHECKLIST — Tasks That Must Be Finished on This Date (' + dayTasks.length + ')</h3><span class="muted">Click check circle to mark complete</span></div>' +
      (dayTasks.length === 0
        ? '<p class="empty-msg">No lectures or reading tasks finishing on this date.</p>'
        : '<div class="table-wrap"><table><thead><tr><th>Done</th><th>Subject</th><th>Chapter</th><th>Task</th><th>Type</th><th class="num">Content</th><th class="num">Watch</th><th class="num">Notes</th><th class="num">Effort</th><th>Status</th><th>Done Date & Notes</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>') +
      '</div>' +
      overdueHtml +
      revHtml +
      '</div>'
    );
  };
})(window.CFA);
