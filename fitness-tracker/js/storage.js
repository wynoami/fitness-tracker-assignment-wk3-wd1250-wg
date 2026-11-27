/**
 * storage.js
 * ----------------------------------------------------------
 * Everything that touches localStorage lives in this file.
 * The rest of the app never calls localStorage directly.
 *
 * Data shape saved under STORAGE_KEY:
 * {
 *   workouts: [
 *     {
 *       date: "2024-03-15",
 *       Assignments: [
 *         { name: "Bench Press", sets: [ { weight: 135, reps: 10 } ] }
 *       ]
 *     }
 *   ]
 * }
 */

const STORAGE_KEY = 'fitnessTrackerData';
const BACKUP_KEY = `${STORAGE_KEY}_corruptBackup`;

/** Custom error so the app can tell storage problems apart from other bugs. */
class StorageError extends Error {
  constructor(message, { cause = null, type = 'unknown' } = {}) {
    super(message);
    this.name = 'StorageError';
    this.cause = cause;
    this.type = type; // 'unavailable' | 'quota' | 'corrupt' | 'unknown'
  }
}

const WorkoutStorage = {
  /** A brand-new, empty data object. */
  createEmptyData: () => ({ workouts: [] }),

  /**
   * Checks that localStorage exists and is writable.
   * (It can be disabled in private browsing or by browser settings.)
   */
  isAvailable() {
    try {
      const testKey = '__storage_test__';
      localStorage.setItem(testKey, testKey);
      localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  },

  /** True if the error means "storage is full". Browsers name it differently. */
  isQuotaError(err) {
    return (
      err instanceof DOMException &&
      (err.code === 22 || // most browsers
        err.code === 1014 || // old Firefox
        err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED')
    );
  },

  /** Makes sure parsed data actually matches the shape we expect. */
  isValidData(data) {
    return (
      data !== null &&
      typeof data === 'object' &&
      Array.isArray(data.workouts) &&
      data.workouts.every(
        (w) =>
          typeof w.date === 'string' &&
          Array.isArray(w.Assignments) &&
          w.Assignments.every((a) => typeof a.name === 'string' && Array.isArray(a.sets))
      )
    );
  },

  /**
   * Reads and parses saved data.
   * - Nothing saved yet  -> returns empty data
   * - Corrupted data     -> backs it up, resets, throws a 'corrupt' StorageError
   * - Storage blocked    -> throws an 'unavailable' StorageError
   */
  load() {
    let raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      throw new StorageError('Your browser is blocking local storage, so data cannot be loaded.', {
        cause: err,
        type: 'unavailable',
      });
    }

    if (raw === null) return this.createEmptyData();

    try {
      const data = JSON.parse(raw);
      if (!this.isValidData(data)) throw new Error('Saved data has an unexpected shape.');
      return data;
    } catch (err) {
      // Keep a copy of the bad data so nothing is silently lost, then reset.
      try {
        localStorage.setItem(BACKUP_KEY, raw);
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* if even this fails there is nothing more we can do */
      }
      throw new StorageError(
        'Your saved data was unreadable and has been reset. A backup copy was kept in storage.',
        { cause: err, type: 'corrupt' }
      );
    }
  },

  /** Writes the whole data object. Throws a StorageError if it fails. */
  save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      if (this.isQuotaError(err)) {
        throw new StorageError(
          'Storage is full. Delete some old workouts and try again.',
          { cause: err, type: 'quota' }
        );
      }
      throw new StorageError('Could not save your workout. Please try again.', {
        cause: err,
        type: 'unknown',
      });
    }
  },

  /** Removes all saved workout data. */
  clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      throw new StorageError('Could not clear saved data.', { cause: err, type: 'unavailable' });
    }
  },

  /* --------------------------------------------------------
   * Pure helpers: these change a data object in memory but
   * do NOT save it. The app saves afterwards, so if saving
   * fails, the app can throw away the change (no half-saves).
   * -------------------------------------------------------- */

  /**
   * Adds one set to the right date + assignment, creating them if needed.
   * Assignment names are matched case-insensitively ("bench press" = "Bench Press").
   */
  addSet(data, { date, name, weight, reps }) {
    let workout = data.workouts.find((w) => w.date === date);

    if (!workout) {
      workout = { date, Assignments: [] };
      data.workouts.push(workout);
      // Keep workouts in chronological order ("YYYY-MM-DD" strings sort correctly as text).
      data.workouts.sort((a, b) => a.date.localeCompare(b.date));
    }

    let assignment = workout.Assignments.find(
      (a) => a.name.toLowerCase() === name.toLowerCase()
    );

    if (!assignment) {
      assignment = { name, sets: [] };
      workout.Assignments.push(assignment);
    }

    assignment.sets.push({ weight, reps });
    return data;
  },

  /** Removes one set; also removes the assignment/date if they become empty. */
  deleteSet(data, { date, name, setIndex }) {
    const workout = data.workouts.find((w) => w.date === date);
    if (!workout) return data;

    const assignment = workout.Assignments.find((a) => a.name === name);
    if (!assignment) return data;

    assignment.sets.splice(setIndex, 1);

    if (assignment.sets.length === 0) {
      workout.Assignments = workout.Assignments.filter((a) => a !== assignment);
    }
    if (workout.Assignments.length === 0) {
      data.workouts = data.workouts.filter((w) => w !== workout);
    }
    return data;
  },

  /** Unique assignment names across all workouts (used for the dropdown + autocomplete). */
  getAssignmentNames(data) {
    const names = new Map(); // lowercase key -> display name
    data.workouts.forEach(({ Assignments }) =>
      Assignments.forEach(({ name }) => {
        const key = name.toLowerCase();
        if (!names.has(key)) names.set(key, name);
      })
    );
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  },
};