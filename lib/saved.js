import { readFile, writeFile, rename } from "node:fs/promises";

export function createSavedStore(
  file = new URL("../saved.json", import.meta.url)
) {
  let pending = Promise.resolve();

  async function read() {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
  }

  function update(change) {
    const operation = pending.then(async () => {
      const ids = await read();
      const updated = change(ids);

      const temporary = file instanceof URL
        ? new URL(`${file.href}.tmp`)
        : `${file}.tmp`;

      await writeFile(
        temporary,
        JSON.stringify(updated, null, 2),
        "utf8"
      );

      await rename(temporary, file);

      return updated;
    });

    pending = operation.catch(() => {});
    return operation;
  }

  return {
    async list() {
      await pending;
      return read();
    },

    save(jobId) {
      return update((ids) =>
        ids.includes(jobId) ? ids : [...ids, jobId]
      );
    },

    remove(jobId) {
      return update((ids) =>
        ids.filter((id) => id !== jobId)
      );
    }
  };
}