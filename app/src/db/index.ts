import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// On Vercel with Fluid compute, Neon recommends node-postgres with a pooled
// connection, and attachDatabasePool so idle clients close before suspension.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
attachDatabasePool(pool);

export const db = drizzle(pool, { schema });
export { schema };
