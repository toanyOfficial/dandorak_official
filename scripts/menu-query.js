import "dotenv/config";
import { MissingDatabaseEnvironmentError } from "../lib/db.js";
import { getMenuSample } from "../lib/menu.js";

try {
  const rows = await getMenuSample();
  console.log(JSON.stringify({ ok: true, count: rows.length, sample: rows }, null, 2));
  process.exit(0);
} catch (error) {
  if (error instanceof MissingDatabaseEnvironmentError) {
    console.error(JSON.stringify({ ok: false, message: "DB environment variables are missing" }, null, 2));
  } else {
    console.error(JSON.stringify({
      ok: false,
      message: "Menu query failed",
      error: {
        code: error.code,
        errno: error.errno,
        sqlState: error.sqlState,
        sqlMessage: error.sqlMessage || error.message,
      },
    }, null, 2));
  }

  process.exit(1);
}
