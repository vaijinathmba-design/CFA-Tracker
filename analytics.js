/**
 * analytics.js — Weekly Analytics, College Projects, Study Roadmap, and Performance Analytics views.
 */
window.CFA = window.CFA || {};

(function (CFA) {
  CFA.renderWeeklyAnalytics = function (computed) {
    let rows = '';
    const slice = computed.weeklySummaries.slice(0, 22);
    for (let i = 0; i < slice.length; i++) {
      const w = slice[i];
      const ach = w.effortPlannedHrs > 0 ? (w.effortDoneHrs / w.effortPlannedHrs) * 100 : 0;
      rows +=
        '<tr>' +
        '<td><strong>Week ' + w.weekNum + '</strong></td>' +
        '<td>' + CFA.formatShortDate(w.weekStarts) + '</td>' +
        '<td class="num">' + w.hoursAvailable.toFixed(1) + '</td>' +
        '<td class="num text-purple">' + w.collegeHrsPlanned.toFixed(1) + '</td>' +
        '<td class="num text-blue">' + w.effortPlannedHrs.toFixed(2) + '</td>' +
        '<td class="num text-emerald">' + w.effortDoneHrs.toFixed(2) + '</td>' +
        '<td class="num">' + (w.effortPlannedHrs > 0 ? ach.toFixed(1) + '%' : '—') + '</td>' +
        '<td class="num">' + w.studyHrsLogged.toFixed(1) + '</td>' +
        '<td class="num">' + w.lectureMinDone + '</td>' +
        '</tr>';
    }

    return (
      '<div class="stack">' +
      '<div class="grid-2">' +
      '<div class="card card-pad"><h3>Weekly Planned vs Actual CFA Effort (h)</h3><div class="chart-box"><canvas id="chart-wk-effort"></canvas></div></div>' +
      '<div class="card card-pad"><h3>CFA Capacity vs College Workload (h)</h3><div class="chart-box"><canvas id="chart-wk-college"></canvas></div></div>' +
      '<div class="card card-pad"><h3>Lecture Minutes Completed per Week</h3><div class="chart-box"><canvas id="chart-wk-lecmin"></canvas></div></div>' +
      '<div class="card card-pad"><h3>Recent Focus Score & Study Hours Trend</h3><div class="chart-box"><canvas id="chart-wk-focus"></canvas></div></div>' +
      '</div>' +
      '<div class="card card-pad"><h3>Weekly Summary Table</h3><div class="table-wrap"><table><thead><tr>' +
      '<th>Week #</th><th>Week Starts</th><th class="num">Available (h)</th><th class="num">College Plan (h)</th><th class="num">CFA Planned (h)</th><th class="num">CFA Done (h)</th><th class="num">Achievement</th><th class="num">Study Logged (h)</th><th class="num">Lecture Min Done</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div></div>'
    );
  };

  CFA.mountWeeklyCharts = function (computed) {
    const wSlice = computed.weeklySummaries.slice(0, 16);
    const labels = wSlice.map(function (w) { return 'W' + w.weekNum; });

    CFA.renderBarChart('chart-wk-effort', labels, [
      { label: 'Planned CFA (h)', data: wSlice.map(function (w) { return Number(w.effortPlannedHrs.toFixed(1)); }), backgroundColor: '#1d4ed8' },
      { label: 'Effort Done (h)', data: wSlice.map(function (w) { return Number(w.effortDoneHrs.toFixed(1)); }), backgroundColor: '#059669' },
    ]);

    CFA.renderBarChart('chart-wk-college', labels, [
      { label: 'CFA Available (h)', data: wSlice.map(function (w) { return Number(w.hoursAvailable.toFixed(1)); }), backgroundColor: '#0284c7' },
      { label: 'College Planned (h)', data: wSlice.map(function (w) { return Number(w.collegeHrsPlanned.toFixed(1)); }), backgroundColor: '#6d28d9' },
    ]);

    CFA.renderBarChart('chart-wk-lecmin', labels, [
      { label: 'Lecture Min', data: wSlice.map(function (w) { return w.lectureMinDone; }), backgroundColor: '#1d4ed8' },
    ]);

    const focusLogs = computed.dailyLogs
      .filter(function (d) { return d.date <= computed.dashboard.todayDate && (d.focusScore !== null || d.effortHrsDone > 0); })
      .slice(-14);
    CFA.renderLineChart(
      'chart-wk-focus',
      focusLogs.map(function (d) { return CFA.formatShortDate(d.date); }),
      [
        { label: 'Study Hours', data: focusLogs.map(function (d) { return Number((d.studyHrsLogged !== null ? d.studyHrsLogged : d.effortHrsDone).toFixed(1)); }), borderColor: '#0284c7', backgroundColor: 'rgba(2, 132, 199, 0.1)' },
        { label: 'Focus (1-5)', data: focusLogs.map(function (d) { return d.focusScore || 0; }), borderColor: '#d97706', backgroundColor: 'rgba(217, 119, 6, 0.1)' },
      ]
    );
  };

  CFA.renderProjects = function (computed) {
    const today = computed.dashboard.todayDate;
    const projOptions = ['<option value="">Select project...</option>']
      .concat(
        computed.projects.map(function (p) {
          return '<option value="' + CFA.escapeHtml(p.name) + '">' + CFA.escapeHtml(p.name) + '</option>';
        })
      )
      .join('');

    let rows = '';
    for (let i = 0; i < computed.projects.length; i++) {
      const p = computed.projects[i];
      const cls =
        p.status === 'Completed'
          ? 'badge-emerald'
          : p.status === 'Overdue'
            ? 'badge-rose'
            : p.status === 'Plan more hours'
              ? 'badge-amber'
              : 'badge-blue';
      rows +=
        '<tr>' +
        '<td><strong>' + CFA.escapeHtml(p.name) + '</strong></td>' +
        '<td>' + CFA.escapeHtml(p.course) + '</td>' +
        '<td>' + CFA.formatDisplayDate(p.dueDate) + '</td>' +
        '<td class="num"><input type="number" step="0.5" min="0" class="input-sm num" style="width:66px" data-action="proj-edit" data-field="estimatedHrs" data-id="' + p.id + '" value="' + p.estimatedHrs + '"></td>' +
        '<td class="num text-purple">' + p.hrsPlannedInDailyLog.toFixed(1) + '</td>' +
        '<td class="num"><input type="number" step="0.5" min="0" class="input-sm num" style="width:66px" data-action="proj-edit" data-field="hrsLoggedActual" data-id="' + p.id + '" value="' + p.hrsLoggedActual + '"></td>' +
        '<td class="num text-amber">' + p.stillUnplannedHrs.toFixed(1) + '</td>' +
        '<td class="num">' + p.daysLeft + ' d</td>' +
        '<td><span class="badge ' + cls + '">' + p.status + '</span></td>' +
        '<td><button type="button" class="btn-danger-sm" data-action="proj-delete" data-id="' + p.id + '">Delete</button></td>' +
        '</tr>';
    }

    return (
      '<div class="stack">' +
      '<div class="grid-2">' +
      '<form id="form-add-project" class="card card-pad stack-sm">' +
      '<h3>Add College Project / Assignment</h3>' +
      '<div class="grid-2">' +
      '<label class="field-lbl" style="grid-column:span 2">Project / Assignment Name<input type="text" id="new-proj-name" required class="input-sm" placeholder="e.g., Financial Econometrics Term Paper"></label>' +
      '<label class="field-lbl">Course<input type="text" id="new-proj-course" class="input-sm" placeholder="e.g., DBMS / FinTech"></label>' +
      '<label class="field-lbl">Due Date<input type="date" id="new-proj-due" class="input-sm" value="' + today + '"></label>' +
      '<label class="field-lbl">Estimated Hours<input type="number" id="new-proj-hrs" step="0.5" min="0.5" class="input-sm" value="6"></label>' +
      '<div style="display:flex;align-items:flex-end"><button type="submit" class="btn-primary" style="width:100%">Add Project</button></div>' +
      '</div></form>' +
      '<form id="form-block-college" class="card card-pad stack-sm">' +
      '<h3>Block College Hours (Auto-Shifts CFA Plan)</h3>' +
      '<p class="muted">Blocking college hours reduces CFA capacity on that date and immediately recalculates both Baseline and Live schedules.</p>' +
      '<div class="grid-3">' +
      '<label class="field-lbl">Date<input type="date" id="block-col-date" class="input-sm" value="' + today + '"></label>' +
      '<label class="field-lbl">Hours<input type="number" id="block-col-hrs" step="0.5" min="0.5" max="16" class="input-sm" value="2"></label>' +
      '<label class="field-lbl">Project<select id="block-col-proj" class="input-sm">' + projOptions + '</select></label>' +
      '</div>' +
      '<div><button type="submit" class="btn-secondary">Block Time & Recalculate Schedule</button></div>' +
      '</form></div>' +
      '<div class="card card-pad"><h3>Active College Projects (' + computed.projects.length + ')</h3>' +
      '<div class="table-wrap"><table><thead><tr>' +
      '<th>Project / Assignment</th><th>Course</th><th>Due Date</th><th class="num">Est (h)</th><th class="num">Planned in Log</th><th class="num">Actual Logged</th><th class="num">Unplanned</th><th class="num">Days Left</th><th>Status</th><th></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div></div>'
    );
  };

  CFA.renderRoadmap = function (computed) {
    const roadmaps = computed.trackRoadmaps;
    const setup = computed.setup;
    const maxDay = Math.max(
      105,
      Math.max.apply(null, roadmaps.map(function (t) { return Math.max(t.baseBufferEndDay, t.liveBufferEndDay); }))
    );
    const examDay = Math.max(1, CFA.diffDays(setup.planStartDate, setup.examDate) + 1);
    const totalSpan = Math.max(maxDay, examDay + 5);

    function pct(d) {
      return Math.max(0, Math.min(100, ((d - 1) / totalSpan) * 100)).toFixed(2) + '%';
    }
    function wPct(s, e) {
      return Math.max(1.5, ((e - s + 1) / totalSpan) * 100).toFixed(2) + '%';
    }

    let ganttBars = '';
    let tableRows = '';
    for (let i = 0; i < roadmaps.length; i++) {
      const tr = roadmaps[i];
      const donePct = tr.totalEffortHrs > 0 ? ((tr.totalEffortHrs - tr.remainingEffortHrs) / tr.totalEffortHrs) * 100 : 0;
      const stCls = tr.status.includes('LATE') ? 'badge-rose' : 'badge-emerald';

      ganttBars +=
        '<div class="gantt-item">' +
        '<div class="toolbar-row"><strong>Track ' + tr.trackId + ': ' + CFA.escapeHtml(tr.trackName) + '</strong>' +
        '<div class="toolbar-actions muted"><span>' + donePct.toFixed(1) + '% done</span><span class="text-amber">' + tr.remainingEffortHrs.toFixed(1) + 'h left</span><span class="badge ' + stCls + '">' + tr.status + '</span></div></div>' +
        '<div class="gantt-track"><div class="gantt-base" style="left:' + pct(tr.baseStartDay) + ';width:' + wPct(tr.baseStartDay, tr.baseLastStudyDay) + '" title="Baseline: ' + tr.baseStartDate + ' -> ' + tr.baseStudyEnds + '"></div></div>' +
        '<div class="gantt-track-lg"><div class="gantt-live" style="left:' + pct(tr.liveStartDay) + ';width:' + wPct(tr.liveStartDay, tr.liveLastStudyDay) + '" title="Live: ' + tr.liveStartDate + ' -> ' + tr.liveStudyEnds + '"></div>' +
        '<div class="gantt-buf" style="left:' + pct(tr.liveLastStudyDay + 1) + ';width:' + wPct(tr.liveLastStudyDay + 1, tr.liveBufferEndDay) + '" title="Buffer ends ' + tr.liveBufferEnds + '"></div></div>' +
        '</div>';

      tableRows +=
        '<tr>' +
        '<td><strong>T' + tr.trackId + ' · ' + CFA.escapeHtml(tr.trackName) + '</strong></td>' +
        '<td class="num">' + tr.totalEffortHrs.toFixed(1) + '</td>' +
        '<td class="num text-amber">' + tr.remainingEffortHrs.toFixed(1) + '</td>' +
        '<td>' + CFA.formatDisplayDate(tr.baseStartDate) + '</td>' +
        '<td>' + CFA.formatDisplayDate(tr.baseStudyEnds) + '</td>' +
        '<td class="text-blue">' + CFA.formatDisplayDate(tr.liveStartDate) + '</td>' +
        '<td class="text-blue"><strong>' + CFA.formatDisplayDate(tr.liveStudyEnds) + '</strong></td>' +
        '<td class="text-amber">' + CFA.formatDisplayDate(tr.liveBufferEnds) + '</td>' +
        '<td><span class="badge ' + stCls + '">' + tr.status + '</span></td>' +
        '</tr>';
    }

    return (
      '<div class="stack">' +
      '<div class="card card-pad stack-sm">' +
      '<div class="toolbar-row"><div><h3>5-Track Sequential Study Roadmap (Baseline vs Live)</h3><p class="muted">Sequential tracks with ' + setup.bufferDaysAfterTrack + '-day revision buffers</p></div>' +
      '<div class="toolbar-actions muted"><span><span class="legend-sq" style="background:#94a3b8"></span>Baseline</span><span><span class="legend-sq" style="background:#1d4ed8"></span>Live Study</span><span><span class="legend-sq" style="background:#d97706"></span>Buffer</span><span class="text-rose">Exam: ' + CFA.formatShortDate(setup.examDate) + '</span></div></div>' +
      '<div class="gantt-wrap"><div class="gantt-exam-line" style="left:' + pct(examDay) + '"><span>Exam</span></div>' + ganttBars + '</div>' +
      '</div>' +
      '<div class="card card-pad"><h3>Track Schedule Comparison</h3><div class="table-wrap"><table><thead><tr>' +
      '<th>Track</th><th class="num">Total (h)</th><th class="num">Remaining (h)</th><th>Base Start</th><th>Base Ends</th><th>Live Start</th><th>Live Ends</th><th>Buffer Ends</th><th>Status</th>' +
      '</tr></thead><tbody>' + tableRows + '</tbody></table></div></div></div>'
    );
  };

  CFA.renderPerformance = function (computed) {
    const pastAndToday = computed.dailyLogs.filter(function (d) { return d.date <= computed.dashboard.todayDate; });
    let currentStreak = 0;
    let bestStreak = 0;
    let running = 0;
    let activeDays = 0;
    let missedDays = 0;

    for (let i = 0; i < pastAndToday.length; i++) {
      const d = pastAndToday[i];
      const hrs = d.studyHrsLogged !== null ? d.studyHrsLogged : d.effortHrsDone;
      if (hrs > 0) {
        activeDays++;
        running++;
        if (running > bestStreak) bestStreak = running;
      } else {
        if (d.baseEffortHrs > 0 && d.date < computed.dashboard.todayDate) missedDays++;
        running = 0;
      }
    }

    for (let i = pastAndToday.length - 1; i >= 0; i--) {
      const d = pastAndToday[i];
      const hrs = d.studyHrsLogged !== null ? d.studyHrsLogged : d.effortHrsDone;
      if (hrs > 0) currentStreak++;
      else if (d.date === computed.dashboard.todayDate) continue;
      else break;
    }

    const activeObjs = pastAndToday.filter(function (d) { return (d.studyHrsLogged !== null ? d.studyHrsLogged : d.effortHrsDone) > 0; });
    const avgStudy = activeObjs.length > 0
      ? activeObjs.reduce(function (s, d) { return s + (d.studyHrsLogged !== null ? d.studyHrsLogged : d.effortHrsDone); }, 0) / activeObjs.length
      : 0;
    const wkday = activeObjs.filter(function (d) { return d.dayType === 'Weekday'; });
    const wkend = activeObjs.filter(function (d) { return d.dayType === 'Weekend'; });
    const wkdayAvg = wkday.length > 0 ? wkday.reduce(function (s, d) { return s + (d.studyHrsLogged !== null ? d.studyHrsLogged : d.effortHrsDone); }, 0) / wkday.length : 0;
    const wkendAvg = wkend.length > 0 ? wkend.reduce(function (s, d) { return s + (d.studyHrsLogged !== null ? d.studyHrsLogged : d.effortHrsDone); }, 0) / wkend.length : 0;
    const peakHrs = activeObjs.reduce(function (m, d) { return Math.max(m, d.studyHrsLogged !== null ? d.studyHrsLogged : d.effortHrsDone); }, 0);
    const avgWatch = activeObjs.length > 0 ? activeObjs.reduce(function (s, d) { return s + d.lectureMinDone / computed.setup.playbackSpeed; }, 0) / activeObjs.length : 0;

    const doneTasks = computed.tasks.filter(function (t) { return Boolean(t.doneDate); });
    const onTime = doneTasks.filter(function (t) { return t.doneDate <= t.basePlannedDate; }).length;
    const onTimeRate = doneTasks.length > 0 ? (onTime / doneTasks.length) * 100 : 100;

    return (
      '<div class="stack">' +
      '<div class="grid-5">' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Current Streak</div><div class="mini-val text-amber">' + currentStreak + ' d</div><div class="muted">Best: ' + bestStreak + ' d</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Active / Missed Days</div><div class="mini-val text-blue">' + activeDays + ' / ' + missedDays + '</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Avg Study / Active Day</div><div class="mini-val">' + avgStudy.toFixed(1) + ' h</div><div class="muted">Wkday ' + wkdayAvg.toFixed(1) + 'h · Wkend ' + wkendAvg.toFixed(1) + 'h</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">Peak Day & Watch Avg</div><div class="mini-val text-purple">' + peakHrs.toFixed(1) + ' h</div><div class="muted">Avg watch: ' + Math.round(avgWatch) + ' min/day</div></div>' +
      '<div class="card card-pad-sm"><div class="mini-lbl">On-Time Task Rate</div><div class="mini-val text-emerald">' + onTimeRate.toFixed(1) + '%</div><div class="muted">' + doneTasks.length + ' done · ' + (doneTasks.length - onTime) + ' delayed</div></div>' +
      '</div>' +
      '<div class="card card-pad"><h3>Contribution & Study Intensity Heatmap</h3>' + CFA.renderHeatmapHTML(computed.dailyLogs, computed.dashboard.todayDate) + '</div>' +
      '<div class="grid-2">' +
      '<div class="card card-pad"><h3>Subject Completion Speed (%)</h3><div class="chart-box"><canvas id="chart-perf-sub"></canvas></div></div>' +
      '<div class="card card-pad"><h3>Focus Score vs Study Hours</h3><div class="chart-box"><canvas id="chart-perf-focus"></canvas></div></div>' +
      '</div></div>'
    );
  };

  CFA.mountPerformanceCharts = function (computed) {
    CFA.renderBarChart(
      'chart-perf-sub',
      computed.subjectProgress.map(function (s) { return s.subject; }),
      [{ label: 'Completion %', data: computed.subjectProgress.map(function (s) { return Number((s.overallPct * 100).toFixed(1)); }), backgroundColor: '#0284c7' }],
      false,
      100
    );

    const pts = computed.dailyLogs
      .filter(function (d) { return d.date <= computed.dashboard.todayDate && d.focusScore !== null && d.focusScore > 0; })
      .map(function (d) {
        return { x: Number((d.studyHrsLogged !== null ? d.studyHrsLogged : d.effortHrsDone).toFixed(2)), y: d.focusScore };
      });
    CFA.renderScatterChart('chart-perf-focus', pts, 'Study Hours', 'Focus Score (1-5)');
  };
})(window.CFA);
