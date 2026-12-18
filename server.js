import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { loadJobs, searchJobs, findJob } from "./lib/jobs.js";
import { createSavedStore } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let body = "";

  for await (const chunk of req) {
    body += chunk;

    if (Buffer.byteLength(body) > 16384) {
      const error = new Error("Request body is too large");
      error.status = 413;
      throw error;
    }
  }

  try {
    return JSON.parse(body);
  } catch {
    const error = new Error("Invalid JSON body");
    error.status = 400;
    throw error;
  }
}

export function createApp({ savedFile } = {}) {
  const store = createSavedStore(savedFile);

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");

      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(
          res,
          200,
          searchJobs(jobs, url.searchParams.get("q"))
        );
      }

      if (req.method === "GET" && url.pathname === "/api/saved") {
        const jobs = await loadJobs();
        const ids = await store.list();

        const savedJobs = ids
          .map((id) => findJob(jobs, id))
          .filter(Boolean);

        return sendJson(res, 200, savedJobs);
      }

      if (req.method === "POST" && url.pathname === "/api/saved") {
        const body = await readJson(req);

        if (
          typeof body?.jobId !== "string" ||
          !body.jobId.trim()
        ) {
          return sendJson(res, 400, {
            error: "A valid jobId is required"
          });
        }

        const jobs = await loadJobs();
        const job = findJob(jobs, body.jobId);

        if (!job) {
          return sendJson(res, 404, {
            error: "Job not found"
          });
        }

        await store.save(job.id);

        return sendJson(res, 200, job);
      }

      if (
        req.method === "DELETE" &&
        url.pathname.startsWith("/api/saved/")
      ) {
        const jobId = url.pathname.slice("/api/saved/".length);
        const jobs = await loadJobs();

        if (!findJob(jobs, jobId)) {
          return sendJson(res, 404, {
            error: "Job not found"
          });
        }

        await store.remove(jobId);

        return sendJson(res, 200, {
          message: "Job removed successfully",
          jobId
        });
      }

      if (
        req.method === "GET" &&
        (url.pathname === "/" || url.pathname === "/app.js")
      ) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html")
          ? "text/html"
          : "text/javascript";

        const body = await readFile(
          new URL(`./public/${file}`, import.meta.url)
        );

        res.writeHead(200, {
          "content-type": `${type}; charset=utf-8`
        });

        return res.end(body);
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (error) {
      if (error.status) {
        return sendJson(res, error.status, {
          error: error.message
        });
      }

      console.error(error);
      sendJson(res, 500, {
        error: "Something went wrong"
      });
    }
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  createApp().listen(PORT, () =>
    console.log(`Job board on http://localhost:${PORT}`)
  );
}