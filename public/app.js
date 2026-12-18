const jobsList = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const jobsCount = document.getElementById("jobs-count");
const savedCount = document.getElementById("saved-count");
const status = document.getElementById("status");

let jobs = [];
let savedJobs = [];
let searchVersion = 0;
let searchTimer;
let busy = false;
let ready = false;

async function request(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

function notify(message, isError = false) {
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
}

function createJobCard(job, isSavedList = false) {
  const card = element("li", "job-card", "");

  const title = element("h3", "job-title", job.title);
  const company = element("p", "company", job.company);

  const details = element("div", "job-details", "");

  details.append(
    element("span", "tag", job.location),
    element(
      "span",
      "tag",
      `₹${job.stipend.toLocaleString("en-IN")}/month`
    )
  );

  const isSaved = savedJobs.some(
    (saved) => saved.id === job.id
  );

  const button = document.createElement("button");
  button.type = "button";

  if (isSavedList) {
    button.textContent = "Remove";
    button.className = "remove-button";
    button.disabled = busy || !ready;

    button.addEventListener("click", () =>
      removeJob(job.id)
    );
  } else if (isSaved) {
    button.textContent = "✓ Saved";
    button.className = "saved-button";
    button.disabled = true;
  } else {
    button.textContent = "Save job";
    button.className = "save-button";
    button.disabled = busy || !ready;

    button.addEventListener("click", () =>
      saveJob(job.id)
    );
  }

  button.setAttribute(
    "aria-label",
    `${button.textContent}: ${job.title}`
  );

  card.append(title, company, details, button);

  return card;
}

function render() {
  jobsList.replaceChildren();
  savedList.replaceChildren();

  jobsCount.textContent =
    `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"}`;

  savedCount.textContent = `${savedJobs.length} saved`;

  if (jobs.length === 0) {
    jobsList.append(
      element("li", "empty", "No matching jobs found.")
    );
  } else {
    for (const job of jobs) {
      jobsList.append(createJobCard(job));
    }
  }

  if (savedJobs.length === 0) {
    savedList.append(
      element(
        "li",
        "empty",
        "No saved jobs yet. Save a job to find it here later."
      )
    );
  } else {
    for (const job of savedJobs) {
      savedList.append(createJobCard(job, true));
    }
  }
}

async function loadJobs() {
  const version = ++searchVersion;

  try {
    const result = await request(
      `/api/jobs?q=${encodeURIComponent(search.value)}`
    );

    if (version !== searchVersion) return;

    jobs = result;
    render();
  } catch (error) {
    if (version === searchVersion) {
      notify(error.message, true);
    }
  }
}

async function saveJob(jobId) {
  if (busy || !ready) return;

  busy = true;
  render();

  try {
    await request("/api/saved", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ jobId })
    });

    savedJobs = await request("/api/saved");
    notify("Job saved successfully.");
  } catch (error) {
    notify(error.message, true);
  } finally {
    busy = false;
    render();
  }
}

async function removeJob(jobId) {
  if (busy || !ready) return;

  busy = true;
  render();

  try {
    await request(
      `/api/saved/${encodeURIComponent(jobId)}`,
      { method: "DELETE" }
    );

    savedJobs = await request("/api/saved");
    notify("Job removed from saved jobs.");
  } catch (error) {
    notify(error.message, true);
  } finally {
    busy = false;
    render();
  }
}

search.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchVersion++;
  searchTimer = setTimeout(loadJobs, 200);
});

async function initialize() {
  try {
    savedJobs = await request("/api/saved");
    ready = true;
    await loadJobs();
  } catch (error) {
    notify("Unable to load jobs. Please refresh the page.", true);
    jobsList.replaceChildren(
      element("li", "empty", "Unable to load jobs.")
    );
    savedList.replaceChildren(
      element("li", "empty", "Unable to load saved jobs.")
    );
  }
}

initialize();