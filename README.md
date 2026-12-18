# Job Board — Saved Jobs

A lightweight job board that allows students to discover internships, search opportunities and save jobs for later. All job listings and companies are fictional.

Built by extending the provided insiderOne starter application.

## Features

- Search jobs by title, company or location.
- Save jobs directly from the available jobs list.
- View saved jobs in a dedicated section on the same page.
- Remove jobs from the saved list.
- Prevent duplicate saved jobs.
- Persist saved jobs across page reloads and server restarts.
- Handle invalid job IDs and malformed requests.
- Responsive interface with status messages and empty states.

## Technology Stack

- Node.js 20+
- Native Node.js HTTP server
- HTML, CSS and vanilla JavaScript
- JSON file storage
- Node.js built-in test runner

No external dependencies or database are required.

## Getting Started

Ensure Node.js 20 or newer is installed.

Start the application:

```bash
npm start
```

Open http://localhost:3000 in a browser.

## Running Tests

```bash
npm test
```

The project contains 18 automated tests: 3 original tests and 15 additional integration tests.

All 18 tests passed during local verification.

The tests cover saving, listing, removing, duplicate prevention, invalid inputs, concurrent requests, file persistence, server restarts and existing search functionality.

Tests use isolated temporary directories and dynamically assigned ports to avoid modifying application data.

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/jobs?q=keyword` | Search available jobs |
| GET | `/api/saved` | Retrieve saved jobs |
| POST | `/api/saved` | Save a job |
| DELETE | `/api/saved/:jobId` | Remove a saved job |

Example POST request body:

```json
{
  "jobId": "j1"
}
```

Valid save and remove requests return HTTP 200. Invalid request bodies return HTTP 400, and unknown job IDs return HTTP 404.

Saving an already saved job does not create another copy. Removing a valid but unsaved job is harmless.

## Project Structure

```text
job-board-starter/
├── lib/
│   ├── jobs.js
│   └── saved.js
├── public/
│   ├── app.js
│   └── index.html
├── test/
│   ├── jobs.test.js
│   └── saved.test.js
├── jobs.json
├── server.js
├── package.json
├── .gitignore
└── README.md
```

The `saved.json` file is generated automatically when saved jobs are modified.

## Design Decision

Saved jobs are stored as job IDs rather than complete job objects. This avoids duplicating job information and ensures that saved listings reflect the original job data.

Storage operations are separated from HTTP routing to keep the code maintainable and independently testable.

Write operations are serialized within a store instance, and temporary-file replacement reduces the risk of incomplete JSON writes.

## Assumptions and Limitations

- The application is intended for a single shared saved jobs list.
- Authentication and individual user accounts are outside the current scope.
- JSON storage is suitable for this small application running as a single server process.
- No real personal information is collected.

## What I Would Do Next

- Add authentication and individual saved job lists.
- Introduce database storage if the application needs to scale.
- Add automated browser tests for frontend interactions.
- Improve keyboard focus management and error recovery.

## AI Assistance Disclosure

ChatGPT assisted with generating the saved jobs storage module, API implementation and documentation.

I integrated these changes into the supplied starter project, resolved local file permission issues, manually verified the API endpoints and ran the automated test suite.

The original job dataset and job-search module were retained. All 18 automated tests passed during local verification.