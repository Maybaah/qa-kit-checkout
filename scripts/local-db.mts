import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

process.env.MONGOMS_DOWNLOAD_DIR ??= join(homedir(), ".cache", "mongodb-binaries");

const { MongoMemoryReplSet } = await import("mongodb-memory-server");

const dbPath = resolve(process.env.LOCAL_DB_PATH ?? join(process.cwd(), ".data", "db"));
mkdirSync(dbPath, { recursive: true });

const port = Number(process.env.LOCAL_DB_PORT ?? 27018);

const replSet = await MongoMemoryReplSet.create({
  replSet: { name: "rs0", count: 1, storageEngine: "wiredTiger" },
  instanceOpts: [{ port, dbPath }],
});

console.log(`MongoDB replica set rs0 on mongodb://127.0.0.1:${port}/?replicaSet=rs0`);
console.log(`Data in ${dbPath}. Ctrl+C to stop.`);

const stop = async () => {
  await replSet.stop({ doCleanup: false });
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
