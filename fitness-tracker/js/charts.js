/**
 * charts.js
 * ----------------------------------------------------------
 * Builds and updates the two Chart.js charts:
 *   1. Line chart  -> max weight per day (one line per assignment)
 *   2. Bar chart   -> total volume (weight x reps) per day
 *
 * Old chart instances are ALWAYS destroyed before new ones are
 * created. Without this, Chart.js throws "Canvas is already in use"
 * and old charts flicker underneath new ones on hover.
 */

const ChartManager = (() => {
  // Private variables (only this file can see them, thanks to the IIFE closure)
  let maxWeightChart = null;
  let volumeChart = null;

  const COLORS = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#4b5563'];

  /** Turns "2024-03-15" into "Mar 15, 2024" without timezone shifting. */
  const formatDateLabel = (dateString) => {
    const [year, month, day] = dateString.split('-').map(Number);
    // new Date(y, m, d) uses LOCAL time. new Date("2024-03-15") would use UTC
    // and can show the previous day in US time zones.
    return new Date(year, month - 1, day).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  /** Safely destroys a chart instance and returns null so we can reset the variable. */
  const destroyChart = (chart) => {
    if (chart) chart.destroy();
    return null;
  };

  /** Does this assignment match the dropdown filter? */
  const matchesFilter = (assignmentName, filter) =>
    filter === 'all' || assignmentName.toLowerCase() === filter.toLowerCase();

  /**
   * Converts saved workout data into arrays Chart.js understands.
   * Returns { labels, maxWeightDatasets, volumes }.
   */
  const buildChartData = (data, filter = 'all') => {
    // Only keep dates that have at least one matching assignment
    const workouts = [...data.workouts]
      .sort((a, b) => a.date.localeCompare(b.date))
      .filter((w) => w.Assignments.some((a) => matchesFilter(a.name, filter)));

    const labels = workouts.map((w) => formatDateLabel(w.date));

    // Collect unique assignment names (case-insensitive) that pass the filter
    const names = [
      ...new Map(
        workouts
          .flatMap((w) => w.Assignments)
          .filter((a) => matchesFilter(a.name, filter))
          .map((a) => [a.name.toLowerCase(), a.name])
      ).values(),
    ];

    // One line per assignment. null = "not done that day" (Chart.js leaves a gap / spans it)
    const maxWeightDatasets = names.map((name, i) => {
      const color = COLORS[i % COLORS.length];
      return {
        label: name,
        data: workouts.map((w) => {
          const match = w.Assignments.find((a) => a.name.toLowerCase() === name.toLowerCase());
          return match && match.sets.length ? Math.max(...match.sets.map((s) => s.weight)) : null;
        }),
        borderColor: color,
        backgroundColor: color,
        tension: 0.25,
        spanGaps: true,
        pointRadius: 4,
      };
    });

    // Total volume per day = sum of (weight x reps) for every matching set
    const volumes = workouts.map((w) =>
      w.Assignments.filter((a) => matchesFilter(a.name, filter))
        .flatMap((a) => a.sets)
        .reduce((total, { weight, reps }) => total + weight * reps, 0)
    );

    return { labels, maxWeightDatasets, volumes };
  };

  /** Shared options for both charts. */
  const baseOptions = (yTitle) => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    scales: {
      y: { beginAtZero: true, title: { display: true, text: yTitle } },
      x: { title: { display: true, text: 'Date' } },
    },
  });

  /**
   * Main public function: (re)draws both charts.
   * Throws an Error if Chart.js is missing so the app can show a message.
   */
  const render = (data, filter = 'all') => {
    if (typeof Chart === 'undefined') {
      throw new Error('Chart.js could not be loaded. Check your internet connection and refresh.');
    }

    const { labels, maxWeightDatasets, volumes } = buildChartData(data, filter);

    // Clean up old instances FIRST
    maxWeightChart = destroyChart(maxWeightChart);
    volumeChart = destroyChart(volumeChart);

    const maxCanvas = document.getElementById('max-weight-chart');
    const volumeCanvas = document.getElementById('volume-chart');
    if (!maxCanvas || !volumeCanvas) throw new Error('Chart canvas elements are missing from the page.');

    maxWeightChart = new Chart(maxCanvas, {
      type: 'line',
      data: { labels, datasets: maxWeightDatasets },
      options: {
        ...baseOptions('Weight (lbs)'),
        plugins: {
          tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y} lbs` } },
        },
      },
    });

    volumeChart = new Chart(volumeCanvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: filter === 'all' ? 'Total Volume (all assignments)' : `Total Volume (${filter})`,
            data: volumes,
            backgroundColor: 'rgba(37, 99, 235, 0.7)',
            borderColor: '#2563eb',
            borderWidth: 1,
            borderRadius: 4,
          },
        ],
      },
      options: {
        ...baseOptions('Volume (lbs × reps)'),
        plugins: {
          tooltip: {
            callbacks: { label: (ctx) => `Volume: ${ctx.parsed.y.toLocaleString()} lbs` },
          },
        },
      },
    });

    return labels.length; // how many days are plotted (0 = empty)
  };

  /** Destroys both charts (used when all data is cleared). */
  const destroyAll = () => {
    maxWeightChart = destroyChart(maxWeightChart);
    volumeChart = destroyChart(volumeChart);
  };

  // Only these are visible outside this file
  return { render, destroyAll, buildChartData, formatDateLabel };
})();