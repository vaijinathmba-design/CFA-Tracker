/**
 * scheduler.js — Fixed-Timetable & Comparison Engine for CFA_L1_Fixed_Timetable_14Dec.xlsx.
 * Compares actual progress (Lecture Tracker + Daily Log) against the frozen timetable.
 */
window.CFA = window.CFA || {};

(function (CFA) {
  const EPS = 1e-7;

  CFA.recalculateAll = function (data) {
    const setup = data.setup;
    const tracks = data.tracks;
    const timetable = data.timetable || [];
    const todayDate = (setup.todayOverride || '').trim() || CFA.getTodayISO();
    const todayDayNum = CFA.diffDays(setup.planStartDate, todayDate) + 1;

    // 1. Recompute task-level effort & watch time from Setup assumptions
    const trackCumEffort = {};
    const tasks = data.tasks.map(function (t) {
      const isLecture = t.type === 'Lecture';
      const watchMin = isLecture ? t.lectureMin / setup.playbackSpeed : 0;
      const notesRevMin = isLecture ? watchMin * setup.notesRevisionAllowance : 0;
      const readingHrsInput = isLecture ? 0 : setup.readingHoursPerReading;
      const effortHrs = isLecture ? (watchMin + notesRevMin) / 60 : readingHrsInput;

      trackCumEffort[t.trackId] = (trackCumEffort[t.trackId] || 0) + effortHrs;

      const basePlannedDate = t.basePlannedDate || t.plannedStartDate || setup.planStartDate;
      let status = 'Upcoming';
      let isCarryOver = false;
      if (t.doneDate) {
        status = 'Done';
      } else if (basePlannedDate < todayDate) {
        status = 'Overdue';
        isCarryOver = true;
      } else if (basePlannedDate === todayDate) {
        status = 'Due today';
      }

      return Object.assign({}, t, {
        watchMin: watchMin,
        notesRevMin: notesRevMin,
        readingHrsInput: readingHrsInput,
        effortHrs: effortHrs,
        cumEffortInTrack: trackCumEffort[t.trackId],
        basePlannedDate: basePlannedDate,
        livePlannedDate: t.doneDate ? '' : basePlannedDate,
        status: status,
        isCarryOver: isCarryOver,
      });
    });

    // Map tasks by doneDate & by basePlannedDate
    const tasksByDoneDate = new Map();
    const tasksByBaseDate = new Map();
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      if (t.doneDate) {
        const arr = tasksByDoneDate.get(t.doneDate) || [];
        arr.push(t);
        tasksByDoneDate.set(t.doneDate, arr);
      }
      if (t.basePlannedDate) {
        const arr2 = tasksByBaseDate.get(t.basePlannedDate) || [];
        arr2.push(t);
        tasksByBaseDate.set(t.basePlannedDate, arr2);
      }
    }

    // 2. Build Daily Log entries anchored to Fixed Timetable
    const existingLogByDate = new Map();
    for (let i = 0; i < data.dailyLogs.length; i++) {
      existingLogByDate.set(data.dailyLogs[i].date, data.dailyLogs[i]);
    }

    const ttSource = timetable.length > 0 ? timetable : data.dailyLogs;
    const days = ttSource.map(function (tt, idx) {
      const dateStr = tt.date;
      const existing = existingLogByDate.get(dateStr) || {};
      const weekend = CFA.isWeekendDate(dateStr);
      const baseHrs = weekend ? setup.weekendHours : setup.weekdayHours;
      const plannedStudyHrs = tt.studyHrsPlanned !== undefined ? tt.studyHrsPlanned : (existing.studyHrsPlanned || 0);
      const freeHrs = tt.freeHrs !== undefined ? tt.freeHrs : Math.max(0, baseHrs - plannedStudyHrs);
      const collegeHrsLogged =
        existing.collegeHrsLogged !== undefined && existing.collegeHrsLogged !== null
          ? existing.collegeHrsLogged
          : existing.collegeHrsPlanned || 0;
      const doneTasks = tasksByDoneDate.get(dateStr) || [];
      const lectureMinDone = doneTasks.reduce(function (s, t) { return s + t.lectureMin; }, 0);
      const lecturesDone = doneTasks.filter(function (t) { return t.type === 'Lecture'; }).length;
      const readingsDone = doneTasks.filter(function (t) { return t.type === 'Reading'; }).length;
      const effortHrsDone = doneTasks.reduce(function (s, t) { return s + t.effortHrs; }, 0);

      let dayStatus = existing.dayStatus || '';
      if (!dayStatus) {
        if (dateStr > todayDate) dayStatus = '';
        else if (effortHrsDone > 0 || (existing.studyHrsLogged || 0) > 0) {
          dayStatus = effortHrsDone >= plannedStudyHrs - 0.1 ? 'On target' : 'Partial';
        } else if (dateStr === todayDate) dayStatus = 'Not logged';
        else if (plannedStudyHrs > 0) dayStatus = 'Missed';
        else dayStatus = 'Rest / Buffer';
      }

      return {
        dayNum: idx + 1,
        date: dateStr,
        dayOfWeek: tt.dayOfWeek || CFA.getDayOfWeekShort(dateStr),
        weekNum: tt.weekNum || Math.floor(idx / 7) + 1,
        dayType: weekend ? 'Weekend' : 'Weekday',
        phase: tt.phase || '',
        baseHrs: baseHrs,
        overrideHrs: existing.overrideHrs !== undefined ? existing.overrideHrs : null,
        collegeHrsPlanned: collegeHrsLogged,
        collegeProject: existing.collegeProject || '',
        studyHrsAvailable: plannedStudyHrs,
        freeHrs: freeHrs,
        cumCapacityHrs: 0,
        basePlanMode: tt.mode || existing.mode || '',
        baseContentMin: tt.lectureContentMin || 0,
        baseLectures: (tasksByBaseDate.get(dateStr) || []).filter(function (t) { return t.type === 'Lecture'; }).length,
        baseReadings: (tasksByBaseDate.get(dateStr) || []).filter(function (t) { return t.type === 'Reading'; }).length,
        baseEffortHrs: plannedStudyHrs,
        baseWatchMin: tt.plannedWatchMin || 0,
        livePlanMode: tt.mode || existing.mode || '',
        liveContentMin: tt.lectureContentMin || 0,
        liveLectures: (tasksByBaseDate.get(dateStr) || []).filter(function (t) { return t.type === 'Lecture' && !t.doneDate; }).length,
        liveReadings: (tasksByBaseDate.get(dateStr) || []).filter(function (t) { return t.type === 'Reading' && !t.doneDate; }).length,
        liveEffortHrs: plannedStudyHrs,
        liveWatchMin: tt.plannedWatchMin || 0,
        lecturesToWatch: tt.lecturesToWatch || '',
        readingToDo: tt.readingToDo || '',
        chaptersCompletedToday: tt.chaptersCompletedToday || '',
        readingsCompleteCumulative: tt.readingsCompleteCumulative || '',
        watchCapMin: tt.watchCapMin || 0,
        watchMinLogged: existing.watchMinLogged !== undefined ? existing.watchMinLogged : null,
        studyHrsLogged: existing.studyHrsLogged !== undefined ? existing.studyHrsLogged : null,
        lectureMinDone: lectureMinDone,
        lecturesDone: lecturesDone,
        readingsDone: readingsDone,
        effortHrsDone: effortHrsDone,
        collegeHrsLogged: existing.collegeHrsLogged !== undefined ? existing.collegeHrsLogged : null,
        focusScore: existing.focusScore !== undefined ? existing.focusScore : null,
        dayStatus: dayStatus,
        remarks: existing.remarks || '',
      };
    });

    // 3. Track Roadmaps (Fixed Track Calendar + Live Progress)
    const trackRoadmaps = tracks.map(function (track) {
      const trackTasks = tasks.filter(function (t) { return t.trackId === track.id; });
      const totalEffortHrs = trackTasks.reduce(function (s, t) { return s + t.effortHrs; }, 0);
      const doneEffortHrs = trackTasks
        .filter(function (t) { return Boolean(t.doneDate); })
        .reduce(function (s, t) { return s + t.effortHrs; }, 0);
      const remainingEffortHrs = Math.max(0, totalEffortHrs - doneEffortHrs);
      const totalWatchMin = trackTasks.reduce(function (s, t) { return s + t.watchMin; }, 0);
      const remainingWatchMin = trackTasks
        .filter(function (t) { return !t.doneDate; })
        .reduce(function (s, t) { return s + t.watchMin; }, 0);

      const startDate = track.studyStarts || setup.planStartDate;
      const endDate = track.studyEnds || setup.examDate;
      const startDay = Math.max(1, CFA.diffDays(setup.planStartDate, startDate) + 1);
      const endDay = Math.max(startDay, CFA.diffDays(setup.planStartDate, endDate) + 1);
      const bufEndDay = endDay + (setup.bufferDaysAfterTrack || 2);
      const bufEndDate = CFA.addDays(endDate, setup.bufferDaysAfterTrack || 2);

      let status = 'Not started';
      if (remainingEffortHrs <= EPS) status = 'Completed';
      else if (doneEffortHrs > 0 && todayDate >= startDate) status = 'In progress';
      else if (doneEffortHrs > 0) status = 'Started early';

      return {
        trackId: track.id,
        trackName: track.name,
        totalEffortHrs: totalEffortHrs,
        doneEffortHrs: doneEffortHrs,
        remainingEffortHrs: remainingEffortHrs,
        progressPct: totalEffortHrs > 0 ? doneEffortHrs / totalEffortHrs : 0,
        totalWatchMin: totalWatchMin,
        remainingWatchMin: remainingWatchMin,
        bufferLabel: track.bufferLabel || (CFA.formatShortDate(CFA.addDays(endDate, 1)) + ' – ' + CFA.formatShortDate(bufEndDate)),
        baseStartDay: startDay,
        baseLastStudyDay: endDay,
        baseBufferEndDay: bufEndDay,
        baseStartDate: startDate,
        baseStudyEnds: endDate,
        baseBufferEnds: bufEndDate,
        liveStartDay: startDay,
        liveLastStudyDay: endDay,
        liveBufferEndDay: bufEndDay,
        liveStartDate: startDate,
        liveStudyEnds: endDate,
        liveBufferEnds: bufEndDate,
        status: status,
      };
    });

    // 4. Chapters / Reading Blocks derivation
    const readings = data.readings.map(function (r) {
      const blockTasks = tasks.filter(function (t) { return t.readingId === r.readingId; });
      const lectures = blockTasks.filter(function (t) { return t.type === 'Lecture'; });
      const readingTasks = blockTasks.filter(function (t) { return t.type === 'Reading'; });

      const lecturesTotal = lectures.length;
      const lectureMinTotal = lectures.reduce(function (s, t) { return s + t.lectureMin; }, 0);
      const lecturesDone = lectures.filter(function (t) { return Boolean(t.doneDate); }).length;
      const lecturePct = lecturesTotal > 0 ? lecturesDone / lecturesTotal : 0;

      const allReadingsDone =
        readingTasks.length > 0 && readingTasks.every(function (t) { return Boolean(t.doneDate); });
      const allLecturesDone = lecturesTotal === 0 || lecturesDone === lecturesTotal;
      const readingDoneOn =
        allReadingsDone && allLecturesDone
          ? blockTasks.map(function (t) { return t.doneDate; }).filter(Boolean).sort().slice(-1)[0]
          : '';

      const plannedFinishBase =
        r.plannedFinishBase ||
        blockTasks.map(function (t) { return t.basePlannedDate; }).filter(Boolean).sort().slice(-1)[0] ||
        '';
      const plannedStart =
        r.plannedStart ||
        blockTasks.map(function (t) { return t.plannedStartDate || t.basePlannedDate; }).filter(Boolean).sort()[0] ||
        '';

      const refDateForRev = readingDoneOn || plannedFinishBase;
      const rev1DueOn = refDateForRev ? CFA.addDays(refDateForRev, setup.rev1IntervalDays) : '';
      const rev2DueOn = refDateForRev ? CFA.addDays(refDateForRev, setup.rev2IntervalDays) : '';

      let stage = 'Not Started';
      if (r.qBankScore !== null && r.qBankScore !== undefined) stage = 'Question Bank';
      else if (r.rev2DoneOn) stage = 'Revision 2';
      else if (r.rev1DoneOn) stage = 'Revision 1';
      else if (r.notesMadeOn) stage = 'Notes Completed';
      else if (readingDoneOn) stage = 'Reading Completed';
      else if (lecturesTotal > 0 && lecturesDone === lecturesTotal) stage = 'Lectures Completed';
      else if (lecturesDone > 0) stage = 'In Progress';

      let deadlineStatus = 'Upcoming';
      if (readingDoneOn) deadlineStatus = 'Done';
      else if (plannedFinishBase && plannedFinishBase < todayDate) deadlineStatus = 'Overdue';
      else if (plannedFinishBase === todayDate) deadlineStatus = 'Due today';

      return Object.assign({}, r, {
        lecturesTotal: lecturesTotal,
        lectureMinTotal: lectureMinTotal,
        lecturesDone: lecturesDone,
        lecturePct: lecturePct,
        plannedStart: plannedStart,
        plannedFinishBase: plannedFinishBase,
        readingDoneOn: readingDoneOn,
        rev1DueOn: rev1DueOn,
        rev2DueOn: rev2DueOn,
        stage: stage,
        deadlineStatus: deadlineStatus,
      });
    });

    // 5. Subject Progress
    const subjectProgress = CFA.SUBJECT_LIST.map(function (meta) {
      const subTasks = tasks.filter(function (t) { return t.subject === meta.key; });
      const lectures = subTasks.filter(function (t) { return t.type === 'Lecture'; });
      const readingsOnly = subTasks.filter(function (t) { return t.type === 'Reading'; });

      const lecturesTotal = lectures.length;
      const lecturesDone = lectures.filter(function (t) { return Boolean(t.doneDate); }).length;
      const minTotal = lectures.reduce(function (s, t) { return s + t.lectureMin; }, 0);
      const minDone = lectures
        .filter(function (t) { return Boolean(t.doneDate); })
        .reduce(function (s, t) { return s + t.lectureMin; }, 0);
      const lecturePct = lecturesTotal > 0 ? lecturesDone / lecturesTotal : 0;

      const readingHrsTotal = readingsOnly.reduce(function (s, t) { return s + t.effortHrs; }, 0);
      const readingHrsDone = readingsOnly
        .filter(function (t) { return Boolean(t.doneDate); })
        .reduce(function (s, t) { return s + t.effortHrs; }, 0);

      const totalEffortHrs = subTasks.reduce(function (s, t) { return s + t.effortHrs; }, 0);
      const doneEffortHrs = subTasks
        .filter(function (t) { return Boolean(t.doneDate); })
        .reduce(function (s, t) { return s + t.effortHrs; }, 0);
      const remainingEffortHrs = Math.max(0, totalEffortHrs - doneEffortHrs);
      const overallPct = totalEffortHrs > 0 ? doneEffortHrs / totalEffortHrs : 0;

      const plannedByTodayEffort = subTasks
        .filter(function (t) {
          return t.basePlannedDate && t.basePlannedDate >= setup.planStartDate && t.basePlannedDate <= todayDate;
        })
        .reduce(function (s, t) { return s + t.effortHrs; }, 0);
      const plannedPctByToday = totalEffortHrs > 0 ? plannedByTodayEffort / totalEffortHrs : 0;

      let status = 'On / ahead of plan';
      if (overallPct >= 1 - EPS) status = 'Completed';
      else if (overallPct < plannedPctByToday - 0.02) status = 'Behind plan';

      return {
        subject: meta.key,
        fullName: meta.fullName,
        trackId: meta.trackId,
        lecturesDone: lecturesDone,
        lecturesTotal: lecturesTotal,
        minDone: minDone,
        minTotal: minTotal,
        lecturePct: lecturePct,
        readingHrsDone: readingHrsDone,
        readingHrsTotal: readingHrsTotal,
        totalEffortHrs: totalEffortHrs,
        doneEffortHrs: doneEffortHrs,
        remainingEffortHrs: remainingEffortHrs,
        overallPct: overallPct,
        plannedPctByToday: plannedPctByToday,
        status: status,
      };
    });

    // 6. College Projects (using Free study-plan hrs until due date)
    const projects = data.projects.map(function (p) {
      const hrsPlannedInDailyLog = days
        .filter(function (d) { return d.collegeProject && d.collegeProject.trim() === p.name.trim(); })
        .reduce(function (s, d) { return s + (d.collegeHrsLogged || 0); }, 0);
      const hrsLogged = Math.max(p.hrsLoggedActual || 0, hrsPlannedInDailyLog);
      const stillUnplannedHrs = Math.max(0, p.estimatedHrs - hrsLogged);
      const daysLeft = CFA.diffDays(todayDate, p.dueDate);
      const freeHrsUntilDue = days
        .filter(function (d) { return d.date >= todayDate && d.date <= p.dueDate; })
        .reduce(function (s, d) { return s + (d.freeHrs || 0); }, 0);

      let status = 'Fits in free time';
      if (stillUnplannedHrs <= 0 && p.estimatedHrs > 0) status = 'Completed';
      else if (daysLeft < 0) status = 'Overdue';
      else if (stillUnplannedHrs > freeHrsUntilDue) status = 'Use buffer days';

      return Object.assign({}, p, {
        hrsPlannedInDailyLog: hrsLogged,
        stillUnplannedHrs: stillUnplannedHrs,
        daysLeft: daysLeft,
        freeHrsUntilDue: freeHrsUntilDue,
        status: status,
      });
    });

    // 7. Weekly Summaries (Weeks 1..11 from 14-Dec-2026)
    const weekMap = new Map();
    for (let i = 0; i < days.length; i++) {
      const d = days[i];
      const existing = weekMap.get(d.weekNum);
      const chaptersDueCount = readings.filter(function (r) {
        return r.plannedFinishBase === d.date;
      }).length;
      if (!existing) {
        weekMap.set(d.weekNum, {
          weekNum: d.weekNum,
          weekStarts: d.date,
          hoursAvailable: d.studyHrsAvailable,
          freeHrs: d.freeHrs || 0,
          plannedWatchMin: d.baseWatchMin || 0,
          watchMinLogged: d.watchMinLogged || 0,
          collegeHrsPlanned: d.collegeHrsPlanned || 0,
          effortPlannedHrs: d.baseEffortHrs || 0,
          effortDoneHrs: d.effortHrsDone || 0,
          studyHrsLogged: d.studyHrsLogged || 0,
          collegeHrsLogged: d.collegeHrsLogged || 0,
          lectureMinDone: d.lectureMinDone || 0,
          chaptersDue: chaptersDueCount,
        });
      } else {
        existing.hoursAvailable += d.studyHrsAvailable;
        existing.freeHrs += d.freeHrs || 0;
        existing.plannedWatchMin += d.baseWatchMin || 0;
        existing.watchMinLogged += d.watchMinLogged || 0;
        existing.collegeHrsPlanned += d.collegeHrsPlanned || 0;
        existing.effortPlannedHrs += d.baseEffortHrs || 0;
        existing.effortDoneHrs += d.effortHrsDone || 0;
        existing.studyHrsLogged += d.studyHrsLogged || 0;
        existing.collegeHrsLogged += d.collegeHrsLogged || 0;
        existing.lectureMinDone += d.lectureMinDone || 0;
        existing.chaptersDue += chaptersDueCount;
      }
    }
    const weeklySummaries = Array.from(weekMap.values()).sort(function (a, b) {
      return a.weekNum - b.weekNum;
    });

    // 8. Dashboard KPIs
    const totalPlannedEffortHrs = tasks.reduce(function (s, t) { return s + t.effortHrs; }, 0);
    const actualEffortHrsDone = tasks
      .filter(function (t) { return Boolean(t.doneDate); })
      .reduce(function (s, t) { return s + t.effortHrs; }, 0);
    const remainingEffortHrs = Math.max(0, totalPlannedEffortHrs - actualEffortHrsDone);
    const overallCompletionPct = totalPlannedEffortHrs > 0 ? actualEffortHrsDone / totalPlannedEffortHrs : 0;

    // Fixed plan only expects tasks scheduled >= planStartDate to be done by their fixed dates
    const plannedEffortByYesterdayHrs = tasks
      .filter(function (t) {
        return t.basePlannedDate && t.basePlannedDate >= setup.planStartDate && t.basePlannedDate < todayDate;
      })
      .reduce(function (s, t) { return s + t.effortHrs; }, 0);
    const plannedCompletionByTodayPct =
      totalPlannedEffortHrs > 0
        ? tasks
            .filter(function (t) {
              return t.basePlannedDate && t.basePlannedDate >= setup.planStartDate && t.basePlannedDate <= todayDate;
            })
            .reduce(function (s, t) { return s + t.effortHrs; }, 0) / totalPlannedEffortHrs
        : 0;

    const deltaVsPlan = actualEffortHrsDone - plannedEffortByYesterdayHrs;
    const backlogHrsVsBaseline = tasks
      .filter(function (t) { return !t.doneDate && t.basePlannedDate < todayDate; })
      .reduce(function (s, t) { return s + t.effortHrs; }, 0);

    let scheduleStatus = 'On plan';
    if (deltaVsPlan >= 0.5) scheduleStatus = deltaVsPlan.toFixed(1) + ' h ahead';
    else if (deltaVsPlan <= -0.5) scheduleStatus = Math.abs(deltaVsPlan).toFixed(1) + ' h behind';

    const projectedFinishDate =
      trackRoadmaps.map(function (tr) { return tr.baseStudyEnds; }).sort().slice(-1)[0] || '2027-02-22';
    const daysVsExam = CFA.diffDays(setup.examDate, projectedFinishDate);
    const daysLeftToExam = CFA.diffDays(todayDate, setup.examDate);

    const lecturesDone = tasks.filter(function (t) { return t.type === 'Lecture' && Boolean(t.doneDate); }).length;
    const lecturesTotal = tasks.filter(function (t) { return t.type === 'Lecture'; }).length;
    const lectureContentMinDone = tasks
      .filter(function (t) { return t.type === 'Lecture' && Boolean(t.doneDate); })
      .reduce(function (s, t) { return s + t.lectureMin; }, 0);
    const lectureContentMinTotal = tasks
      .filter(function (t) { return t.type === 'Lecture'; })
      .reduce(function (s, t) { return s + t.lectureMin; }, 0);

    const watchMinDone = lectureContentMinDone / setup.playbackSpeed;
    const watchMinTotal = lectureContentMinTotal / setup.playbackSpeed;

    const readingHrsDone = tasks
      .filter(function (t) { return t.type === 'Reading' && Boolean(t.doneDate); })
      .reduce(function (s, t) { return s + t.effortHrs; }, 0);
    const readingHrsTotal = tasks
      .filter(function (t) { return t.type === 'Reading'; })
      .reduce(function (s, t) { return s + t.effortHrs; }, 0);

    const readingsFullyRevised = readings.filter(function (r) {
      return Boolean(r.rev1DoneOn) && Boolean(r.rev2DoneOn);
    }).length;
    const overdueTasksCount = tasks.filter(function (t) { return t.status === 'Overdue'; }).length;

    const in7Days = CFA.addDays(todayDate, 7);
    const chaptersDueNext7Days = readings.filter(function (r) {
      return !r.readingDoneOn && r.plannedFinishBase >= todayDate && r.plannedFinishBase <= in7Days;
    }).length;
    const overdueChaptersCount = readings.filter(function (r) {
      return !r.readingDoneOn && r.plannedFinishBase < todayDate;
    }).length;

    const freeHrsNext7Days = days
      .filter(function (d) { return d.date >= todayDate && d.date <= in7Days; })
      .reduce(function (s, d) { return s + (d.freeHrs || 0); }, 0);

    const nextChapterDeadlines = readings
      .filter(function (r) { return !r.readingDoneOn; })
      .slice(0, 9);

    const studyHoursLoggedTotal = days.reduce(function (s, d) { return s + (d.studyHrsLogged || 0); }, 0);
    const sevenDaysAgo = CFA.addDays(todayDate, -6);
    const studyHoursLoggedLast7Days = days
      .filter(function (d) { return d.date >= sevenDaysAgo && d.date <= todayDate; })
      .reduce(function (s, d) { return s + (d.studyHrsLogged || 0); }, 0);

    const collegeHoursLoggedTotal = days.reduce(function (s, d) { return s + (d.collegeHrsLogged || 0); }, 0);
    const fourteenDaysAhead = CFA.addDays(todayDate, 13);
    const collegeHoursPlannedNext14Days = days
      .filter(function (d) { return d.date >= todayDate && d.date <= fourteenDaysAhead; })
      .reduce(function (s, d) { return s + (d.collegeHrsPlanned || 0); }, 0);

    const revisionsDueNowCount = readings.filter(function (r) {
      return (
        Boolean(r.readingDoneOn) &&
        ((r.rev1DueOn && !r.rev1DoneOn && r.rev1DueOn <= todayDate) ||
          (r.rev2DueOn && !r.rev2DoneOn && r.rev2DueOn <= todayDate))
      );
    }).length;

    const notesPendingCount = readings.filter(function (r) {
      return Boolean(r.readingDoneOn) && !r.notesMadeOn;
    }).length;

    const focusDays = days.filter(function (d) { return d.focusScore !== null && d.focusScore > 0; });
    const avgFocusScore =
      focusDays.length > 0
        ? focusDays.reduce(function (s, d) { return s + (d.focusScore || 0); }, 0) / focusDays.length
        : null;

    const daysLoggedCount = days.filter(function (d) {
      return d.studyHrsLogged !== null && d.studyHrsLogged > 0;
    }).length;

    const todayEntry = days.find(function (d) { return d.date === todayDate; });
    const todayTargetWatchMin = todayEntry ? Math.round(todayEntry.baseWatchMin) : 0;
    const todayWatchCapMin = todayEntry ? todayEntry.watchCapMin : 0;
    const todayPlanMode = todayEntry ? todayEntry.basePlanMode : 'Outside plan dates';

    const alerts = [];
    if (overdueTasksCount === 0) {
      alerts.push({ type: 'success', text: 'No overdue tasks — on or ahead of fixed timetable' });
    } else {
      alerts.push({ type: 'warning', text: overdueTasksCount + ' overdue task(s) (' + backlogHrsVsBaseline.toFixed(1) + ' h backlog)' });
    }
    if (daysVsExam <= 0) {
      alerts.push({ type: 'success', text: 'Fixed plan finishes ' + Math.abs(daysVsExam) + ' day(s) before target exam (' + CFA.formatShortDate(setup.examDate) + ')' });
    } else {
      alerts.push({ type: 'danger', text: 'Fixed plan overruns exam date by ' + daysVsExam + ' day(s)' });
    }
    if (notesPendingCount > 0) {
      alerts.push({ type: 'info', text: 'Notes pending for ' + notesPendingCount + ' completed chapter(s)' });
    }
    if (revisionsDueNowCount > 0) {
      alerts.push({ type: 'warning', text: revisionsDueNowCount + ' chapter revision(s) due now' });
    } else {
      alerts.push({ type: 'success', text: 'Revision-1 & Revision-2 up to date' });
    }

    return {
      setup: setup,
      tracks: tracks,
      tasks: tasks,
      readings: readings,
      dailyLogs: days,
      projects: projects,
      weeklySummaries: weeklySummaries,
      trackRoadmaps: trackRoadmaps,
      subjectProgress: subjectProgress,
      dashboard: {
        todayDate: todayDate,
        todayDayNum: todayDayNum,
        daysLeftToExam: daysLeftToExam,
        totalPlannedEffortHrs: totalPlannedEffortHrs,
        actualEffortHrsDone: actualEffortHrsDone,
        remainingEffortHrs: remainingEffortHrs,
        overallCompletionPct: overallCompletionPct,
        plannedEffortByYesterdayHrs: plannedEffortByYesterdayHrs,
        plannedCompletionByTodayPct: plannedCompletionByTodayPct,
        scheduleStatus: scheduleStatus,
        deltaVsPlan: deltaVsPlan,
        backlogHrsVsBaseline: backlogHrsVsBaseline,
        projectedFinishDate: projectedFinishDate,
        daysVsExam: daysVsExam,
        lecturesDone: lecturesDone,
        lecturesTotal: lecturesTotal,
        lectureContentMinDone: lectureContentMinDone,
        lectureContentMinTotal: lectureContentMinTotal,
        watchMinDone: watchMinDone,
        watchMinTotal: watchMinTotal,
        readingHrsDone: readingHrsDone,
        readingHrsTotal: readingHrsTotal,
        readingsFullyRevised: readingsFullyRevised,
        totalReadingBlocks: readings.length,
        overdueTasksCount: overdueTasksCount,
        chaptersDueNext7Days: chaptersDueNext7Days,
        overdueChaptersCount: overdueChaptersCount,
        freeHrsNext7Days: freeHrsNext7Days,
        nextChapterDeadlines: nextChapterDeadlines,
        studyHoursLoggedTotal: studyHoursLoggedTotal,
        studyHoursLoggedLast7Days: studyHoursLoggedLast7Days,
        collegeHoursLoggedTotal: collegeHoursLoggedTotal,
        collegeHoursPlannedNext14Days: collegeHoursPlannedNext14Days,
        revisionsDueNowCount: revisionsDueNowCount,
        notesPendingCount: notesPendingCount,
        avgFocusScore: avgFocusScore,
        daysLoggedCount: daysLoggedCount,
        todayTargetWatchMin: todayTargetWatchMin,
        todayWatchCapMin: todayWatchCapMin,
        todayPlanMode: todayPlanMode,
        alerts: alerts,
      },
    };
  };
})(window.CFA);
