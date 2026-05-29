import { MongoClient } from "mongodb";
import { log, safeErr } from "./log.js";

let client = null;
let database = null;

export async function connectDb(uri) {
  if (!uri) {
    log.warn("mongodb disabled", { reason: "MONGODB_URI missing; using in-memory fallback" });
    return null;
  }

  if (database) return database;

  try {
    client = new MongoClient(uri, { ignoreUndefined: true });
    await client.connect();
    database = client.db();
    log.info("mongodb connected", { mongoUriSet: true });
    await ensureIndexes(database);
    return database;
  } catch (err) {
    log.error("mongodb connect failed", { err: safeErr(err) });
    database = null;
    return null;
  }
}

export function getDb() {
  return database;
}

export async function closeDb() {
  if (!client) return;
  try {
    await client.close();
  } catch (err) {
    log.warn("mongodb close failed", { err: safeErr(err) });
  } finally {
    client = null;
    database = null;
  }
}

async function safeCreateIndex(db, collectionName, key, options = {}) {
  if (JSON.stringify(key) === JSON.stringify({ _id: 1 })) return;
  try {
    await db.collection(collectionName).createIndex(key, options);
  } catch (err) {
    log.error("mongodb index failed", { collection: collectionName, operation: "createIndex", err: safeErr(err) });
  }
}

export async function ensureIndexes(db = database) {
  if (!db) return;

  await safeCreateIndex(db, "users", { telegramUserId: 1 }, { unique: true });
  await safeCreateIndex(db, "games", { gameId: 1 }, { unique: true });
  await safeCreateIndex(db, "games", { status: 1, updatedAt: -1 });
  await safeCreateIndex(db, "games", { whiteUserId: 1, status: 1, updatedAt: -1 });
  await safeCreateIndex(db, "games", { blackUserId: 1, status: 1, updatedAt: -1 });
  await safeCreateIndex(db, "moves", { gameId: 1, ply: 1 });
  await safeCreateIndex(db, "stats", { telegramUserId: 1 }, { unique: true });
}

export function mutableCopy(input = {}) {
  const copy = { ...input };
  delete copy._id;
  delete copy.createdAt;
  return copy;
}
