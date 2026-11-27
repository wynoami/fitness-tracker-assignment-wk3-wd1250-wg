# Assignment: Fitness Tracker

## Introduction

A local fitness trainer needs a simple web application to help clients track their workout progress. The trainer wants clients to be able to log their Assignments and see their progress over time through visual charts. The application should store the data locally so clients can track their progress across browser sessions.

The trainer has tried using spreadsheets, but finds that clients are more motivated when they can see their progress visually. A web application with charts would make it easier for clients to understand their progression and stay motivated.

## Requirements

1. Create a form that allows users to log Assignments with:
   - Assignment name
   - Weight used (in pounds)
   - Number of repetitions performed

2. Implement data visualization using Chart.js to display:
   - A line chart showing maximum weight progression over time
   - A bar chart showing total volume (weight × reps) over time

3. Use `localStorage` to:
   - Save all workout data
   - Persist data across browser sessions
   - Group Assignments by date

4. Implement proper error handling for:
   - Form validation
   - Data storage errors
   - Chart updates

### Technical Requirements

1. Use only vanilla JavaScript (no frameworks)
2. Include Chart.js via CDN
3. Structure code in multiple files:
   - HTML for the page structure
   - CSS for styling
   - Separate JS files for:
     - Storage functionality
     - Chart functionality
     - Main application logic
4. Use ES6+ features where appropriate
5. Ensure the application works without a backend server

### Data Structure

The application should store workout data in the following format:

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

## Deliverables

Your submission should include:

1. HTML, CSS and JavaScript files
2. A README file containing:
   - Setup instructions
   - Any known limitations
   - Future enhancement possibilities