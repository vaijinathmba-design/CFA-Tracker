/**
 * config.js — Application constants, subject metadata, date utilities, and navigation config.
 */
window.CFA = window.CFA || {};

(function (CFA) {
  CFA.SUBJECT_LIST = [
    { key: 'Quant', fullName: 'Quantitative Methods', trackId: 1, color: '#1d4ed8', badgeBg: '#dbeafe', badgeText: '#1e40af' },
    { key: 'Derivatives', fullName: 'Derivatives', trackId: 1, color: '#0284c7', badgeBg: '#e0f2fe', badgeText: '#075985' },
    { key: 'Corp Fin', fullName: 'Corporate Issuers / Finance', trackId: 2, color: '#6d28d9', badgeBg: '#ede9fe', badgeText: '#5b21b6' },
    { key: 'Economics', fullName: 'Economics', trackId: 2, color: '#9333ea', badgeBg: '#f3e8ff', badgeText: '#6b21a8' },
    { key: 'FSA', fullName: 'Financial Statement Analysis', trackId: 3, color: '#059669', badgeBg: '#d1fae5', badgeText: '#065f46' },
    { key: 'Equities', fullName: 'Equity Investments', trackId: 3, color: '#0d9488', badgeBg: '#ccfbf1', badgeText: '#115e59' },
    { key: 'Fixed Income', fullName: 'Fixed Income', trackId: 4, color: '#d97706', badgeBg: '#fef3c7', badgeText: '#92400e' },
    { key: 'Portfolio', fullName: 'Portfolio Management', trackId: 4, color: '#ea580c', badgeBg: '#ffedd5', badgeText: '#9a3412' },
    { key: 'Ethics', fullName: 'Ethical & Professional Standards', trackId: 5, color: '#db2777', badgeBg: '#fce7f3', badgeText: '#9d174d' },
  ];

  CFA.SUBJECT_MAP = CFA.SUBJECT_LIST.reduce(function (acc, item) {
    acc[item.key] = item;
    return acc;
  }, {});

  CFA.NAV_ITEMS = [
    { id: 'overview', label: 'Overview', icon: 'layout-dashboard' },
    { id: 'today', label: "Today's Study Plan", icon: 'check-square' },
    { id: 'calendar', label: 'Study Calendar', icon: 'calendar' },
    { id: 'subjects', label: 'Subject Progress', icon: 'book-open' },
    { id: 'lectures', label: 'Lecture Tracker', icon: 'play-circle' },
    { id: 'readings', label: 'Reading & Revision', icon: 'book-marked' },
    { id: 'daily-log', label: 'Daily Study Log', icon: 'clipboard-list' },
    { id: 'weekly', label: 'Weekly Analytics', icon: 'bar-chart-3' },
    { id: 'projects', label: 'College Projects', icon: 'briefcase' },
    { id: 'roadmap', label: 'Study Roadmap', icon: 'git-branch' },
    { id: 'performance', label: 'Performance Analytics', icon: 'activity' },
    { id: 'settings', label: 'Settings & Data', icon: 'settings' },
  ];

  CFA.normalizeSubjectName = function (raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (s.includes('quant')) return 'Quant';
    if (s.includes('deriv')) return 'Derivatives';
    if (s.includes('corp')) return 'Corp Fin';
    if (s.includes('econ')) return 'Economics';
    if (s.includes('fsa') || s.includes('financial statement')) return 'FSA';
    if (s.includes('equit')) return 'Equities';
    if (s.includes('fixed')) return 'Fixed Income';
    if (s.includes('port')) return 'Portfolio';
    if (s.includes('ethic')) return 'Ethics';
    return 'Quant';
  };

  // Timezone-safe YYYY-MM-DD utilities
  CFA.parseDate = function (dateStr) {
    const parts = String(dateStr || '').split('-').map(Number);
    return new Date(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1);
  };

  CFA.formatDateISO = function (date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  };

  CFA.addDays = function (dateStr, days) {
    const d = CFA.parseDate(dateStr);
    d.setDate(d.getDate() + days);
    return CFA.formatDateISO(d);
  };

  CFA.diffDays = function (startStr, endStr) {
    const a = CFA.parseDate(startStr);
    const b = CFA.parseDate(endStr);
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  };

  CFA.getDayOfWeekShort = function (dateStr) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days[CFA.parseDate(dateStr).getDay()];
  };

  CFA.isWeekendDate = function (dateStr) {
    const dow = CFA.parseDate(dateStr).getDay();
    return dow === 0 || dow === 6;
  };

  CFA.getTodayISO = function () {
    return CFA.formatDateISO(new Date());
  };

  CFA.formatDisplayDate = function (dateStr) {
    if (!dateStr) return '—';
    return CFA.parseDate(dateStr).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  CFA.formatShortDate = function (dateStr) {
    if (!dateStr) return '—';
    return CFA.parseDate(dateStr).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
    });
  };

  CFA.excelSerialToISO = function (val) {
    if (val === null || val === undefined || val === '') return '';
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
      const parsed = new Date(trimmed);
      if (!isNaN(parsed.getTime())) return CFA.formatDateISO(parsed);
      return '';
    }
    if (typeof val === 'number' && val > 20000) {
      const utcDays = Math.floor(val - 25569);
      const d = new Date(utcDays * 86400 * 1000);
      return (
        d.getUTCFullYear() +
        '-' +
        String(d.getUTCMonth() + 1).padStart(2, '0') +
        '-' +
        String(d.getUTCDate()).padStart(2, '0')
      );
    }
    if (val instanceof Date && !isNaN(val.getTime())) {
      return CFA.formatDateISO(val);
    }
    return '';
  };

  CFA.escapeHtml = function (str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  };
})(window.CFA);
