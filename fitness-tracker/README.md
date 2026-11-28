# Fitness Progress Tracker

A small web app for logging workout sets (assignment name, weight, and reps) and seeing progress in two charts. It's built with vanilla JavaScript and Chart.js, and data stays in the browser with `localStorage`.

## Features

- A form to log an assignment name, date, weight (lbs) and reps, with validation on each field and error messages next to the fields
- A **line chart** of the maximum weight per day, with one line per assignment
- A **bar chart** of total volume (weight × reps) per day
- A filter to chart all assignments or just one
- Workout history grouped by date, where you can delete single sets or clear everything
- Data saved in `localStorage`, so it's still there after you refresh or close the browser
- Error handling for invalid input, a full storage quota, corrupted saved data, storage being turned off, and Chart.js failing to load

## Project Structure

```
fitness-tracker/
├── index.html        # Page structure, Chart.js CDN, script tags
├── css/
│   └── styles.css    # All styling
├── js/
│   ├── storage.js    # localStorage: load, save, clear, data helpers, error types
│   ├── charts.js     # Chart.js: data transformation, rendering, cleanup
│   └── app.js        # Form, validation, events, history rendering, start-up
└── README.md
```

## Data Structure

```javascript
{
  workouts: [
    {
      date: "2024-03-15",
      Assignments: [
        {
          name: "Bench Press",
          sets: [
            { weight: 135, reps: 10 },
            { weight: 155, reps: 8 }
          ]
        }
      ]
    }
  ]
}
```

Everything is saved under the `localStorage` key `fitnessTrackerData`.

## Setup Instructions

You don't need to install anything or run a build step.

**Option 1: open the file**
1. Download or clone this repository.
2. Double-click `index.html` to open it in a modern browser (Chrome, Edge, Firefox or Safari).

**Option 2: use a local static server (good for dev containers)**
```bash
cd fitness-tracker
python3 -m http.server 8000
```
Then open `http://localhost:8000`. In VS Code you can also use the **Live Server** extension.

An internet connection is needed the first time, because Chart.js loads from the jsDelivr CDN.

## Known Limitations

- **Data is stored per browser.** Workouts saved in Chrome won't show up in Firefox or on another device, and clearing browser data deletes them.
- **No accounts and no syncing.** There's no backend, so nothing is backed up anywhere else.
- **The storage limit is about 5 MB**, depending on the browser. That's thousands of sets, but it isn't unlimited.
- **The charts need the CDN.** If jsDelivr can't be reached, the logging and history still work, but the charts won't show.
- **Only pounds are supported.** There's no kg option.
- **"All Assignments" volume is mixed.** Total volume adds up every assignment for a day, which is more meaningful when you filter to one assignment.
- **Sets can't be edited.** To change one, delete it and log it again.

## Future Enhancements

- An option to switch between lbs and kg
- Editing existing sets
- Export and import of data as JSON or CSV for backup
- Estimated one-rep max (1RM) charts
- Personal record (PR) badges and notifications
- Date-range filters (last 30 days, 90 days, all time)
- Optional cloud sync with user accounts
- Dark mode
- Saving the app to a phone home screen as a progressive web app (PWA)