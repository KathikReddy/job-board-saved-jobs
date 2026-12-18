import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createApp } from "../server.js";

async function setup(t) {
  const directory = await mkdtemp(
    join(tmpdir(), "job-board-test-")
  );

  const savedFile = join(directory, "saved.json");
  const servers = [];

  t.after(async () => {
    for (const server of servers) {
      if (server.listening) {
        await new Promise((resolve) => {
          server.close(resolve);
          server.closeAllConnections();
        });
      }
    }

    await rm(directory, {
      recursive: true,
      force: true
    });
  });

  async function start() {
    const server = createApp({ savedFile });

    servers.push(server);
    server.listen(0, "127.0.0.1");

    await once(server, "listening");

    const baseUrl =
      `http://127.0.0.1:${server.address().port}`;

    async function request(path, options = {}) {
      const response = await fetch(
        `${baseUrl}${path}`,
        options
      );

      return {
        status: response.status,
        body: await response.json()
      };
    }

    function save(jobId) {
      return request("/api/saved", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ jobId })
      });
    }

    async function stop() {
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
    }

    return { request, save, stop };
  }

  return {
    ...(await start()),
    start,
    savedFile
  };
}

test("saved jobs are initially empty", async (t) => {
  const { request } = await setup(t);

  const result = await request("/api/saved");

  assert.equal(result.status, 200);
  assert.deepEqual(result.body, []);
});

test("saves a valid job", async (t) => {
  const { save, request } = await setup(t);

  const result = await save("j1");

  assert.equal(result.status, 200);
  assert.equal(result.body.id, "j1");

  const saved = await request("/api/saved");

  assert.equal(saved.body.length, 1);
  assert.equal(saved.body[0].id, "j1");
  assert.equal(
    saved.body[0].title,
    "Data Analyst Intern"
  );
});

test("saving the same job twice keeps one copy", async (t) => {
  const { save, request } = await setup(t);

  await save("j1");
  await save("j1");

  const result = await request("/api/saved");

  assert.equal(result.body.length, 1);
  assert.equal(result.body[0].id, "j1");
});

test("saves multiple different jobs", async (t) => {
  const { save, request } = await setup(t);

  await save("j1");
  await save("j2");
  await save("j6");

  const result = await request("/api/saved");

  assert.deepEqual(
    result.body.map((job) => job.id),
    ["j1", "j2", "j6"]
  );
});

test("rejects an unknown job ID", async (t) => {
  const { save, request } = await setup(t);

  const result = await save("j999");

  assert.equal(result.status, 404);
  assert.equal(result.body.error, "Job not found");

  const saved = await request("/api/saved");

  assert.deepEqual(saved.body, []);
});

test("rejects a missing job ID", async (t) => {
  const { request } = await setup(t);

  const result = await request("/api/saved", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({})
  });

  assert.equal(result.status, 400);
  assert.equal(
    result.body.error,
    "A valid jobId is required"
  );
});

test("rejects invalid job ID types", async (t) => {
  const { save } = await setup(t);

  for (const value of [null, 123, {}, [], "", " "]) {
    const result = await save(value);

    assert.equal(result.status, 400);
  }
});

test("rejects malformed JSON", async (t) => {
  const { request } = await setup(t);

  const result = await request("/api/saved", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: "{invalid"
  });

  assert.equal(result.status, 400);
  assert.equal(result.body.error, "Invalid JSON body");
});

test("removes a saved job without removing others", async (t) => {
  const { save, request } = await setup(t);

  await save("j1");
  await save("j2");

  const result = await request("/api/saved/j1", {
    method: "DELETE"
  });

  assert.equal(result.status, 200);

  const saved = await request("/api/saved");

  assert.deepEqual(
    saved.body.map((job) => job.id),
    ["j2"]
  );
});

test("removing an unknown job returns 404", async (t) => {
  const { request } = await setup(t);

  const result = await request("/api/saved/j999", {
    method: "DELETE"
  });

  assert.equal(result.status, 404);
  assert.equal(result.body.error, "Job not found");
});

test("removing an unsaved valid job is harmless", async (t) => {
  const { request } = await setup(t);

  const result = await request("/api/saved/j1", {
    method: "DELETE"
  });

  assert.equal(result.status, 200);

  const saved = await request("/api/saved");

  assert.deepEqual(saved.body, []);
});

test("saved jobs are stored in a JSON file", async (t) => {
  const { save, savedFile } = await setup(t);

  await save("j1");
  await save("j6");

  const content = await readFile(savedFile, "utf8");

  assert.deepEqual(
    JSON.parse(content),
    ["j1", "j6"]
  );
});

test("saved jobs survive a server restart", async (t) => {
  const { save, stop, start } = await setup(t);

  await save("j6");
  await stop();

  const restarted = await start();
  const result = await restarted.request("/api/saved");

  assert.equal(result.status, 200);
  assert.equal(result.body.length, 1);
  assert.equal(result.body[0].id, "j6");
});

test("concurrent saves do not lose jobs", async (t) => {
  const { save, request } = await setup(t);

  const results = await Promise.all([
    save("j1"),
    save("j2"),
    save("j3"),
    save("j6"),
    save("j1")
  ]);

  for (const result of results) {
    assert.equal(result.status, 200);
  }

  const saved = await request("/api/saved");

  assert.deepEqual(
    saved.body.map((job) => job.id).sort(),
    ["j1", "j2", "j3", "j6"]
  );
});

test("existing job search continues to work", async (t) => {
  const { request } = await setup(t);

  const result = await request("/api/jobs?q=backend");

  assert.equal(result.status, 200);
  assert.equal(result.body.length, 1);
  assert.equal(result.body[0].id, "j6");
});