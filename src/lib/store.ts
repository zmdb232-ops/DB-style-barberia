import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { hashPassword } from "./auth";
import type { DB } from "./types";

/**
 * Almacenamiento en archivo JSON para desarrollo local.
 * Toda lectura/escritura pasa por una cola (`tx`/`read`), así dos peticiones
 * simultáneas nunca pisan los datos ni reservan el mismo turno.
 *
 * Para producción en Vercel (disco de solo lectura) reemplaza este archivo por
 * una implementación sobre Supabase con la misma interfaz (ver supabase/schema.sql).
 */

const FILE = process.env.DB_FILE ?? path.join(process.cwd(), "data", "db.json");

let chain: Promise<unknown> = Promise.resolve();

async function load(): Promise<DB> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as DB;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    const db: DB = {
      barbers: [
        {
          id: "david",
          username: process.env.BARBER_USER ?? "david",
          passwordHash: process.env.BARBER_PASSWORD ? hashPassword(process.env.BARBER_PASSWORD) : "",
          phone: process.env.BARBER_PHONE || undefined,
        },
      ],
      appointments: [],
      blocks: [],
      reminders: [],
      messageLog: [],
    };
    await save(db);
    return db;
  }
}

async function save(db: DB) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2));
  await fs.rename(tmp, FILE);
}

/** Lee y/o modifica la base de forma atómica. Se guarda al terminar `fn`. */
export function tx<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const db = await load();
    const result = await fn(db);
    await save(db);
    return result;
  });
  chain = run.catch(() => undefined);
  return run;
}

/** Solo lectura (sin escribir a disco). */
export function read<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = chain.then(async () => fn(await load()));
  chain = run.catch(() => undefined);
  return run;
}
