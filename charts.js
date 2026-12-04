/**
 * charts.js — Chart.js lifecycle manager with White Theme + Times New Roman styling.
 */
window.CFA = window.CFA || {};

(function (CFA) {
  const instances = {};

  CFA.destroyAllCharts = function () {
    Object.keys(instances).forEach(function (id) {
      if (instances[id]) {
        instances[id].destroy();
        delete instances[id];
      }
    });
  };

  function createChart(canvasId, config) {
    const el = document.getElementById(canvasId);
    if (!el || !window.Chart) return null;
    if (instances[canvasId]) {
      instances[canvasId].destroy();
    }
    if (window.Chart.defaults) {
      window.Chart.defaults.font.family = "'Times New Roman', Times, serif";
      window.Chart.defaults.color = '#475569';
    }
    instances[canvasId] = new window.Chart(el.getContext('2d'), config);
    return instances[canvasId];
  }

  CFA.renderLineChart = function (canvasId, labels, datasets, yOptions) {
    return createChart(canvasId, {
      type: 'line',
      data: {
        labels: labels,
        datasets: datasets.map(function (ds) {
          return Object.assign(
            {
              tension: 0.3,
              borderWidth: 2,
              pointRadius: 2.5,
              fill: ds.fill !== undefined ? ds.fill : true,
            },
            ds
          );
        }),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { font: { family: "'Times New Roman', Times, serif", size: 12 } } },
        },
        scales: {
          x: { grid: { color: '#f1f5f9' } },
          y: Object.assign({ grid: { color: '#e2e8f0' }, beginAtZero: true }, yOptions || {}),
        },
      },
    });
  };

  CFA.renderBarChart = function (canvasId, labels, datasets, stacked, maxY) {
    return createChart(canvasId, {
      type: 'bar',
      data: { labels: labels, datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { font: { family: "'Times New Roman', Times, serif", size: 12 } } },
        },
        scales: {
          x: { stacked: Boolean(stacked), grid: { display: false } },
          y: {
            stacked: Boolean(stacked),
            beginAtZero: true,
            max: maxY || undefined,
            grid: { color: '#e2e8f0' },
          },
        },
      },
    });
  };

  CFA.renderDoughnutChart = function (canvasId, labels, values, colors) {
    return createChart(canvasId, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [
          {
            data: values,
            backgroundColor: colors,
            borderColor: '#ffffff',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { font: { family: "'Times New Roman', Times, serif", size: 12 } },
          },
        },
      },
    });
  };

  CFA.renderScatterChart = function (canvasId, points, xLabel, yLabel) {
    return createChart(canvasId, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Logged Days',
            data: points,
            backgroundColor: '#d97706',
            pointRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: xLabel }, beginAtZero: true, grid: { color: '#e2e8f0' } },
          y: { title: { display: true, text: yLabel }, min: 1, max: 5, grid: { color: '#e2e8f0' } },
        },
      },
    });
  };

  CFA.renderHeatmapHTML = function (dailyLogs, todayDate) {
    const days = dailyLogs.slice(0, 154);
    const weeks = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }

    function cellClass(d) {
      const hrs = d.studyHrsLogged !== null && d.studyHrsLogged !== undefined ? d.studyHrsLogged : d.effortHrsDone;
      if (d.date > todayDate) return 'hm-future';
      if (!hrs || hrs <= 0) return 'hm-0';
      if (hrs < 2) return 'hm-1';
      if (hrs < 4) return 'hm-2';
      if (hrs <= 6) return 'hm-3';
      return 'hm-4';
    }

    let colsHtml = '';
    for (let w = 0; w < weeks.length; w++) {
      let cellsHtml = '';
      for (let r = 0; r < weeks[w].length; r++) {
        const d = weeks[w][r];
        const hrs = d.studyHrsLogged !== null && d.studyHrsLogged !== undefined ? d.studyHrsLogged : d.effortHrsDone;
        const title = CFA.formatDisplayDate(d.date) + ' (' + d.dayOfWeek + '): ' + hrs.toFixed(1) + 'h | ' + d.lecturesDone + ' lectures';
        const todayRing = d.date === todayDate ? ' hm-today' : '';
        cellsHtml +=
          '<button type="button" class="hm-cell ' +
          cellClass(d) +
          todayRing +
          '" data-action="goto-date" data-date="' +
          d.date +
          '" title="' +
          CFA.escapeHtml(title) +
          '"></button>';
      }
      colsHtml += '<div class="hm-col">' + cellsHtml + '</div>';
    }

    return (
      '<div class="hm-wrap"><div class="hm-grid">' +
      colsHtml +
      '</div></div>' +
      '<div class="hm-legend">' +
      '<span>Click any day cell to open its schedule</span>' +
      '<div class="hm-legend-scale">' +
      '<span>No study</span>' +
      '<span class="hm-swatch hm-0"></span>' +
      '<span class="hm-swatch hm-1"></span>' +
      '<span class="hm-swatch hm-2"></span>' +
      '<span class="hm-swatch hm-3"></span>' +
      '<span class="hm-swatch hm-4"></span>' +
      '<span>6h+</span>' +
      '</div></div>'
    );
  };
})(window.CFA);
