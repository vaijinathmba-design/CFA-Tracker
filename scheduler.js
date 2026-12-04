/**
 * scheduler.js — Intelligent Baseline & Live Schedule Recalculation Engine.
 * Faithfully reproduces all formulas from CFA_L1_Study_Tracker_2Dec.xlsx.
 */
window.CFA = window.CFA || {};

(function (CFA) {
  const EPS = 1e-7;

  CFA.recalculateAll = function (data) {
    const setup = data.setup;
    const tracks = data.tracks;
    const todayDate = (setup.todayOverride || '').trim() || CFA.getTodayISO();
    const todayDayNum = CFA.diffDays(setup.planStartDate, todayDate) + 1;
    const liveStartDay = Math.max(1, todayDayNum);

    // 1. Recompute task-level effort & watch time
    const trackCumEffort = {};
    const tasks = data.tasks.map(function (t) {
      const isLecture = t.type === 'Lecture';
      const watchMin = isLecture ? t.lectureMin / setup.playbackSpeed : 0;
      const notesRevMin = isLecture ? watchMin * setup.notesRevisionAllowance : 0;
      const readingHrsInput = isLecture ? 0 : setup.readingHoursPerReading;
      const effortHrs = isLecture ? (watchMin + notesRevMin) / 60 : readingHrsInput;

      trackCumEffort[t.trackId] = (trackCumEffort[t.trackId] || 0) + effortHrs;

      return Object.assign({}, t, {
        watchMin: watchMin,
        notesRevMin: notesRevMin,
        readingHrsInput: readingHrsInput,
        effortHrs: effortHrs,
        cumEffortInTrack: trackCumEffort[t.trackId],
      });
    });

    // 2. Build Daily Log capacity map
    const existingDayMap = new Map();
    for (let i = 0; i < data.dailyLogs.length; i++) {
      existingDayMap.set(data.dailyLogs[i].dayNum, data.dailyLogs[i]);
    }

    const maxInitialDays = Math.max(150, existingDayMap.size, liveStartDay + 120);
    const days = [];

    function getOrCreateDay(dayNum) {
      while (days.length < dayNum) {
        const dNum = days.length + 1;
        const dateStr = CFA.addDays(setup.planStartDate, dNum - 1);
        const weekend = CFA.isWeekendDate(dateStr);
        const baseHrs = weekend ? setup.weekendHours : setup.weekdayHours;
        const existing = existingDayMap.get(dNum);
        const overrideHrs = existing && existing.overrideHrs !== undefined ? existing.overrideHrs : null;
        const collegeHrsPlanned = existing ? (existing.collegeHrsPlanned || 0) : 0;
        const effectiveBase = overrideHrs !== null ? overrideHrs : baseHrs;
        const studyHrsAvailable = Math.max(0, effectiveBase - collegeHrsPlanned);
        const watchCapMin =
          studyHrsAvailable <= 0
            ? 0
            : weekend
              ? setup.maxWeekendWatchMin
              : setup.maxWeekdayWatchMin;

        days.push({
          dayNum: dNum,
          date: dateStr,
          dayOfWeek: CFA.getDayOfWeekShort(dateStr),
          weekNum: Math.floor((dNum - 1) / 7) + 1,
          dayType: weekend ? 'Weekend' : 'Weekday',
          baseHrs: baseHrs,
          overrideHrs: overrideHrs,
          collegeHrsPlanned: collegeHrsPlanned,
          collegeProject: existing ? (existing.collegeProject || '') : '',
          studyHrsAvailable: studyHrsAvailable,
          cumCapacityHrs: 0,
          basePlanMode: '',
          baseContentMin: 0,
          baseLectures: 0,
          baseReadings: 0,
          baseEffortHrs: 0,
          baseWatchMin: 0,
          livePlanMode: '',
          liveContentMin: 0,
          liveLectures: 0,
          liveReadings: 0,
          liveEffortHrs: 0,
          liveWatchMin: 0,
          studyHrsLogged: existing && existing.studyHrsLogged !== undefined ? existing.studyHrsLogged : null,
          lectureMinDone: 0,
          lecturesDone: 0,
          readingsDone: 0,
          effortHrsDone: 0,
          collegeHrsLogged: existing && existing.collegeHrsLogged !== undefined ? existing.collegeHrsLogged : null,
          focusScore: existing && existing.focusScore !== undefined ? existing.focusScore : null,
          dayStatus: '',
          remarks: existing ? (existing.remarks || '') : '',
          watchCapMin: watchCapMin,
        });
      }
      return days[dayNum - 1];
    }

    getOrCreateDay(maxInitialDays);

    // 3. Schedule BASELINE plan track by track
    const trackMetaMap = new Map();
    let baseCursorDay = 1;

    for (let ti = 0; ti < tracks.length; ti++) {
      const track = tracks[ti];
      const trackTasks = tasks.filter(function (t) { return t.trackId === track.id; });
      const totalEffortHrs = trackTasks.reduce(function (s, t) { return s + t.effortHrs; }, 0);
      const totalWatchMin = trackTasks.reduce(function (s, t) { return s + t.watchMin; }, 0);

      while (getOrCreateDay(baseCursorDay).studyHrsAvailable <= 0) {
        baseCursorDay++;
        if (baseCursorDay > 500) break;
      }
      const baseStartDay = baseCursorDay;
      let usedEffort = 0;
      let usedWatch = 0;

      for (let k = 0; k < trackTasks.length; k++) {
        const task = trackTasks[k];
        let placed = false;
        let guard = 0;
        while (!placed && guard < 500) {
          guard++;
          const dayObj = getOrCreateDay(baseCursorDay);
          const fitsEffort = usedEffort + task.effortHrs <= dayObj.studyHrsAvailable + EPS;
          const fitsWatch = usedWatch + task.watchMin <= dayObj.watchCapMin + EPS;
          const canForce =
            usedEffort === 0 && dayObj.studyHrsAvailable > 0 && task.effortHrs > dayObj.studyHrsAvailable;

          if ((fitsEffort && fitsWatch) || canForce) {
            task.baseDayNum = baseCursorDay;
            task.basePlannedDate = dayObj.date;
            usedEffort += task.effortHrs;
            usedWatch += task.watchMin;

            dayObj.basePlanMode = 'Study: ' + track.name;
            dayObj.baseContentMin += task.lectureMin;
            if (task.type === 'Lecture') dayObj.baseLectures += 1;
            else dayObj.baseReadings += 1;
            dayObj.baseEffortHrs += task.effortHrs;
            dayObj.baseWatchMin += task.watchMin;
            placed = true;
          } else {
            baseCursorDay++;
            usedEffort = 0;
            usedWatch = 0;
          }
        }
      }

      const baseLastStudyDay = baseCursorDay;
      const baseBufferEndDay = baseLastStudyDay + setup.bufferDaysAfterTrack;
      for (let b = baseLastStudyDay + 1; b <= baseBufferEndDay; b++) {
        const bDay = getOrCreateDay(b);
        if (!bDay.basePlanMode) bDay.basePlanMode = 'BUFFER / revision';
      }
      baseCursorDay = baseBufferEndDay + 1;

      trackMetaMap.set(track.id, {
        baseStartDay: baseStartDay,
        baseLastStudyDay: baseLastStudyDay,
        baseBufferEndDay: baseBufferEndDay,
        liveStartDay: 0,
        liveLastStudyDay: 0,
        liveBufferEndDay: 0,
        totalEffortHrs: totalEffortHrs,
        remainingEffortHrs: 0,
        totalWatchMin: totalWatchMin,
        remainingWatchMin: 0,
      });
    }

    // 4. Schedule LIVE plan track by track (only incomplete tasks)
    let liveCursorDay = liveStartDay;
    for (let ti = 0; ti < tracks.length; ti++) {
      const track = tracks[ti];
      const meta = trackMetaMap.get(track.id);
      const trackTasks = tasks.filter(function (t) { return t.trackId === track.id; });
      const incompleteTasks = trackTasks.filter(function (t) { return !t.doneDate; });

      meta.remainingEffortHrs = incompleteTasks.reduce(function (s, t) { return s + t.effortHrs; }, 0);
      meta.remainingWatchMin = incompleteTasks.reduce(function (s, t) { return s + t.watchMin; }, 0);

      if (incompleteTasks.length === 0) {
        const doneDates = trackTasks.map(function (t) { return t.doneDate; }).filter(Boolean).sort();
        const lastDoneDate = doneDates[doneDates.length - 1];
        const doneDay = lastDoneDate
          ? Math.max(1, CFA.diffDays(setup.planStartDate, lastDoneDate) + 1)
          : meta.baseLastStudyDay;
        meta.liveStartDay = meta.baseStartDay;
        meta.liveLastStudyDay = doneDay;
        meta.liveBufferEndDay = doneDay + setup.bufferDaysAfterTrack;
        for (let k = 0; k < trackTasks.length; k++) {
          trackTasks[k].liveDayNum = 0;
          trackTasks[k].livePlannedDate = '';
        }
        continue;
      }

      while (getOrCreateDay(liveCursorDay).studyHrsAvailable <= 0) {
        liveCursorDay++;
        if (liveCursorDay > 500) break;
      }

      const trackLiveStart = liveCursorDay;
      let usedEffort = 0;
      let usedWatch = 0;

      for (let k = 0; k < trackTasks.length; k++) {
        const task = trackTasks[k];
        if (task.doneDate) {
          task.liveDayNum = 0;
          task.livePlannedDate = '';
          continue;
        }
        let placed = false;
        let guard = 0;
        while (!placed && guard < 500) {
          guard++;
          const dayObj = getOrCreateDay(liveCursorDay);
          const fitsEffort = usedEffort + task.effortHrs <= dayObj.studyHrsAvailable + EPS;
          const fitsWatch = usedWatch + task.watchMin <= dayObj.watchCapMin + EPS;
          const canForce =
            usedEffort === 0 && dayObj.studyHrsAvailable > 0 && task.effortHrs > dayObj.studyHrsAvailable;

          if ((fitsEffort && fitsWatch) || canForce) {
            task.liveDayNum = liveCursorDay;
            task.livePlannedDate = dayObj.date;
            usedEffort += task.effortHrs;
            usedWatch += task.watchMin;

            dayObj.livePlanMode = 'Study: ' + track.name;
            dayObj.liveContentMin += task.lectureMin;
            if (task.type === 'Lecture') dayObj.liveLectures += 1;
            else dayObj.liveReadings += 1;
            dayObj.liveEffortHrs += task.effortHrs;
            dayObj.liveWatchMin += task.watchMin;
            placed = true;
          } else {
            liveCursorDay++;
            usedEffort = 0;
            usedWatch = 0;
          }
        }
      }

      const liveLastStudyDay = liveCursorDay;
      const liveBufferEndDay = liveLastStudyDay + setup.bufferDaysAfterTrack;
      for (let b = liveLastStudyDay + 1; b <= liveBufferEndDay; b++) {
        const bDay = getOrCreateDay(b);
        if (!bDay.livePlanMode) bDay.livePlanMode = 'BUFFER / revision';
      }
      liveCursorDay = liveBufferEndDay + 1;

      meta.liveStartDay = trackLiveStart;
      meta.liveLastStudyDay = liveLastStudyDay;
      meta.liveBufferEndDay = liveBufferEndDay;
    }

    // 5. Fill day modes, cumulative capacity, and actuals
    let cumCap = 0;
    const tasksByDoneDate = new Map();
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      if (t.doneDate) {
        const arr = tasksByDoneDate.get(t.doneDate) || [];
        arr.push(t);
        tasksByDoneDate.set(t.doneDate, arr);
      }
      if (t.doneDate) {
        t.status = 'Done';
        t.isCarryOver = false;
      } else if (t.basePlannedDate < todayDate) {
        t.status = 'Overdue';
        t.isCarryOver = true;
      } else if (t.livePlannedDate === todayDate || t.basePlannedDate === todayDate) {
        t.status = 'Due today';
        t.isCarryOver = t.basePlannedDate < todayDate;
      } else {
        t.status = 'Upcoming';
        t.isCarryOver = false;
      }
    }

    for (let i = 0; i < days.length; i++) {
      const dayObj = days[i];
      cumCap += dayObj.studyHrsAvailable;
      dayObj.cumCapacityHrs = cumCap;

      if (!dayObj.basePlanMode) {
        dayObj.basePlanMode = dayObj.studyHrsAvailable <= 0 ? 'OFF / College' : 'Free: revision & mocks';
      }
      if (!dayObj.livePlanMode) {
        if (dayObj.dayNum < liveStartDay) {
          dayObj.livePlanMode = dayObj.basePlanMode;
        } else {
          dayObj.livePlanMode = dayObj.studyHrsAvailable <= 0 ? 'OFF / College' : 'Free: revision & mocks';
        }
      }

      const doneTasks = tasksByDoneDate.get(dayObj.date) || [];
      dayObj.lectureMinDone = doneTasks.reduce(function (s, t) { return s + t.lectureMin; }, 0);
      dayObj.lecturesDone = doneTasks.filter(function (t) { return t.type === 'Lecture'; }).length;
      dayObj.readingsDone = doneTasks.filter(function (t) { return t.type === 'Reading'; }).length;
      dayObj.effortHrsDone = doneTasks.reduce(function (s, t) { return s + t.effortHrs; }, 0);

      if (dayObj.date > todayDate) {
        dayObj.dayStatus = '';
      } else if (dayObj.effortHrsDone > 0 || (dayObj.studyHrsLogged || 0) > 0) {
        dayObj.dayStatus = dayObj.effortHrsDone >= dayObj.baseEffortHrs - 0.1 ? 'On target' : 'Partial';
      } else if (dayObj.date === todayDate) {
        dayObj.dayStatus = 'Not logged';
      } else if (dayObj.baseEffortHrs > 0) {
        dayObj.dayStatus = 'Missed';
      } else {
        dayObj.dayStatus = 'Rest / Buffer';
      }
    }

    // 6. Track Roadmaps
    const trackRoadmaps = tracks.map(function (track) {
      const m = trackMetaMap.get(track.id);
      const baseStartDate = getOrCreateDay(m.baseStartDay).date;
      const baseStudyEnds = getOrCreateDay(m.baseLastStudyDay).date;
      const baseBufferEnds = getOrCreateDay(m.baseBufferEndDay).date;
      const liveStartDate = getOrCreateDay(m.liveStartDay).date;
      const liveStudyEnds = getOrCreateDay(m.liveLastStudyDay).date;
      const liveBufferEnds = getOrCreateDay(m.liveBufferEndDay).date;

      let status = 'On time';
      if (m.remainingEffortHrs <= EPS) {
        status = 'Completed';
      } else {
        const diffExam = CFA.diffDays(setup.examDate, liveStudyEnds);
        if (diffExam > 0) status = 'LATE by ' + diffExam + ' d';
        else if (diffExam < 0) status = 'Ahead by ' + Math.abs(diffExam) + ' d';
      }

      return {
        trackId: track.id,
        trackName: track.name,
        totalEffortHrs: m.totalEffortHrs,
        remainingEffortHrs: m.remainingEffortHrs,
        totalWatchMin: m.totalWatchMin,
        remainingWatchMin: m.remainingWatchMin,
        baseStartDay: m.baseStartDay,
        baseLastStudyDay: m.baseLastStudyDay,
        baseBufferEndDay: m.baseBufferEndDay,
        baseStartDate: baseStartDate,
        baseStudyEnds: baseStudyEnds,
        baseBufferEnds: baseBufferEnds,
        liveStartDay: m.liveStartDay,
        liveLastStudyDay: m.liveLastStudyDay,
        liveBufferEndDay: m.liveBufferEndDay,
        liveStartDate: liveStartDate,
        liveStudyEnds: liveStudyEnds,
        liveBufferEnds: liveBufferEnds,
        status: status,
      };
    });

    // 7. Reading Blocks derivation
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
      const readingDoneOn = allReadingsDone
        ? readingTasks.map(function (t) { return t.doneDate; }).sort().slice(-1)[0]
        : '';

      const rev1DueOn = readingDoneOn ? CFA.addDays(readingDoneOn, setup.rev1IntervalDays) : '';
      const rev2DueOn = readingDoneOn ? CFA.addDays(readingDoneOn, setup.rev2IntervalDays) : '';
      const plannedFinishBase =
        blockTasks.map(function (t) { return t.basePlannedDate; }).filter(Boolean).sort().slice(-1)[0] || '';

      let stage = 'Not Started';
      if (r.qBankScore !== null && r.qBankScore !== undefined) stage = 'Question Bank';
      else if (r.rev2DoneOn) stage = 'Revision 2';
      else if (r.rev1DoneOn) stage = 'Revision 1';
      else if (r.notesMadeOn) stage = 'Notes Completed';
      else if (readingDoneOn) stage = 'Reading Completed';
      else if (lecturesTotal > 0 && lecturesDone === lecturesTotal) stage = 'Lectures Completed';
      else if (lecturesDone > 0) stage = 'In Progress';

      return Object.assign({}, r, {
        lecturesTotal: lecturesTotal,
        lectureMinTotal: lectureMinTotal,
        lecturesDone: lecturesDone,
        lecturePct: lecturePct,
        readingDoneOn: readingDoneOn,
        rev1DueOn: rev1DueOn,
        rev2DueOn: rev2DueOn,
        plannedFinishBase: plannedFinishBase,
        stage: stage,
      });
    });

    // 8. Subject Progress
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
        .filter(function (t) { return t.basePlannedDate && t.basePlannedDate <= todayDate; })
        .reduce(function (s, t) { return s + t.effortHrs; }, 0);
      const plannedPctByToday = totalEffortHrs > 0 ? plannedByTodayEffort / totalEffortHrs : 0;

      let status = 'On plan';
      if (overallPct >= 1 - EPS) status = 'Completed';
      else if (overallPct > plannedPctByToday + 0.02) status = 'Ahead of plan';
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

    // 9. College Projects
    const projects = data.projects.map(function (p) {
      const hrsPlannedInDailyLog = days
        .filter(function (d) { return d.collegeProject && d.collegeProject.trim() === p.name.trim(); })
        .reduce(function (s, d) { return s + (d.collegeHrsPlanned || 0); }, 0);
      const stillUnplannedHrs = Math.max(0, p.estimatedHrs - hrsPlannedInDailyLog);
      const daysLeft = CFA.diffDays(todayDate, p.dueDate);

      let status = 'On track';
      if (p.hrsLoggedActual >= p.estimatedHrs && p.estimatedHrs > 0) status = 'Completed';
      else if (daysLeft < 0) status = 'Overdue';
      else if (stillUnplannedHrs > 0) status = 'Plan more hours';

      return Object.assign({}, p, {
        hrsPlannedInDailyLog: hrsPlannedInDailyLog,
        stillUnplannedHrs: stillUnplannedHrs,
        daysLeft: daysLeft,
        status: status,
      });
    });

    // 10. Weekly Summaries
    const weekMap = new Map();
    const limitDays = Math.min(days.length, Math.max(150, liveCursorDay + 7));
    for (let i = 0; i < limitDays; i++) {
      const d = days[i];
      const existing = weekMap.get(d.weekNum);
      if (!existing) {
        weekMap.set(d.weekNum, {
          weekNum: d.weekNum,
          weekStarts: d.date,
          hoursAvailable: d.studyHrsAvailable,
          collegeHrsPlanned: d.collegeHrsPlanned,
          effortPlannedHrs: d.baseEffortHrs,
          effortDoneHrs: d.effortHrsDone,
          studyHrsLogged: d.studyHrsLogged || 0,
          collegeHrsLogged: d.collegeHrsLogged || 0,
          lectureMinDone: d.lectureMinDone,
        });
      } else {
        existing.hoursAvailable += d.studyHrsAvailable;
        existing.collegeHrsPlanned += d.collegeHrsPlanned;
        existing.effortPlannedHrs += d.baseEffortHrs;
        existing.effortDoneHrs += d.effortHrsDone;
        existing.studyHrsLogged += d.studyHrsLogged || 0;
        existing.collegeHrsLogged += d.collegeHrsLogged || 0;
        existing.lectureMinDone += d.lectureMinDone;
      }
    }
    const weeklySummaries = Array.from(weekMap.values()).sort(function (a, b) {
      return a.weekNum - b.weekNum;
    });

    // 11. Dashboard KPIs
    const totalPlannedEffortHrs = tasks.reduce(function (s, t) { return s + t.effortHrs; }, 0);
    const actualEffortHrsDone = tasks
      .filter(function (t) { return Boolean(t.doneDate); })
      .reduce(function (s, t) { return s + t.effortHrs; }, 0);
    const remainingEffortHrs = Math.max(0, totalPlannedEffortHrs - actualEffortHrsDone);
    const overallCompletionPct = totalPlannedEffortHrs > 0 ? actualEffortHrsDone / totalPlannedEffortHrs : 0;

    const plannedEffortByYesterdayHrs = tasks
      .filter(function (t) { return t.basePlannedDate && t.basePlannedDate < todayDate; })
      .reduce(function (s, t) { return s + t.effortHrs; }, 0);
    const plannedCompletionByTodayPct =
      totalPlannedEffortHrs > 0
        ? tasks
            .filter(function (t) { return t.basePlannedDate && t.basePlannedDate <= todayDate; })
            .reduce(function (s, t) { return s + t.effortHrs; }, 0) / totalPlannedEffortHrs
        : 0;

    const backlogHrsVsBaseline = Math.max(0, plannedEffortByYesterdayHrs - actualEffortHrsDone);
    let scheduleStatus = 'On plan';
    if (actualEffortHrsDone > plannedEffortByYesterdayHrs + 1) scheduleStatus = 'Ahead of plan';
    else if (backlogHrsVsBaseline > 1) scheduleStatus = 'Behind plan';

    const projectedFinishDate =
      trackRoadmaps.map(function (tr) { return tr.liveStudyEnds; }).sort().slice(-1)[0] || setup.examDate;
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
        (r.rev1DueOn && !r.rev1DoneOn && r.rev1DueOn <= todayDate) ||
        (r.rev2DueOn && !r.rev2DoneOn && r.rev2DueOn <= todayDate)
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
    const todayTargetWatchMin = todayEntry ? Math.round(todayEntry.liveContentMin) : 0;
    const todayPlanMode = todayEntry ? todayEntry.livePlanMode : 'Free: revision & mocks';

    const alerts = [];
    if (overdueTasksCount === 0) {
      alerts.push({ type: 'success', text: 'No overdue tasks — right on schedule' });
    } else {
      alerts.push({ type: 'warning', text: overdueTasksCount + ' overdue task(s) rolled forward into live plan' });
    }
    if (daysVsExam > 0) {
      alerts.push({ type: 'danger', text: 'Projected finish overruns exam date by ' + daysVsExam + ' day(s)' });
    } else {
      alerts.push({ type: 'success', text: 'Projected finish is ' + Math.abs(daysVsExam) + ' day(s) before target exam' });
    }
    if (collegeHoursPlannedNext14Days === 0) {
      alerts.push({ type: 'info', text: 'No college hours blocked in the next 14 days' });
    }
    const unplannedProjects = projects.filter(function (p) { return p.stillUnplannedHrs > 0; });
    if (unplannedProjects.length > 0) {
      alerts.push({ type: 'warning', text: unplannedProjects.length + ' college project(s) need hours planned in Daily Log' });
    }
    if (revisionsDueNowCount === 0) {
      alerts.push({ type: 'success', text: 'Revision-1 & Revision-2 up to date' });
    } else {
      alerts.push({ type: 'warning', text: revisionsDueNowCount + ' reading revision(s) due now' });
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
        backlogHrsVsBaseline: backlogHrsVsBaseline,
        projectedFinishDate: projectedFinishDate,
        daysVsExam: daysVsExam,
        lecturesDone: lecturesDone,
        lecturesTotal: lecturesTotal,
        lectureContentMinDone: lectureContentMinDone,
        lectureContentMinTotal: lectureContentMinTotal,
        readingHrsDone: readingHrsDone,
        readingHrsTotal: readingHrsTotal,
        readingsFullyRevised: readingsFullyRevised,
        totalReadingBlocks: readings.length,
        overdueTasksCount: overdueTasksCount,
        studyHoursLoggedTotal: studyHoursLoggedTotal,
        studyHoursLoggedLast7Days: studyHoursLoggedLast7Days,
        collegeHoursLoggedTotal: collegeHoursLoggedTotal,
        collegeHoursPlannedNext14Days: collegeHoursPlannedNext14Days,
        revisionsDueNowCount: revisionsDueNowCount,
        notesPendingCount: notesPendingCount,
        avgFocusScore: avgFocusScore,
        daysLoggedCount: daysLoggedCount,
        todayTargetWatchMin: todayTargetWatchMin,
        todayPlanMode: todayPlanMode,
        alerts: alerts,
      },
    };
  };
})(window.CFA);
