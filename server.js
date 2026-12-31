import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MissingDatabaseEnvironmentError, checkDatabaseConnection } from "./lib/db.js";
import { getPublicMenu } from "./lib/menu.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "public");
const goodsImageDir = path.join(publicDir, "assets", "images", "goods");
const goodsImageExtensions = new Set([".png", ".jpg", ".jpeg", ".webp"]);

const buildGoodsImageIdSet = () => {
  try {
    return new Set(
      fs.readdirSync(goodsImageDir, { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.parse(entry.name))
        .filter(({ name, ext }) => /^\d+$/.test(name) && goodsImageExtensions.has(ext.toLowerCase()))
        .map(({ name }) => name),
    );
  } catch (error) {
    console.warn(`Goods image directory scan failed: ${error.message}`);
    return new Set();
  }
};

const publicMenuImageIdSet = buildGoodsImageIdSet();
const publicMenuImageIds = [...publicMenuImageIdSet].map(Number).sort((a, b) => a - b);

const app = express();
const port = process.env.PORT || 3000;

app.use(express.static("public"));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "dandorak_official",
  });
});

app.get("/api/db-health", async (_req, res) => {
  try {
    await checkDatabaseConnection();
    res.json({ ok: true });
  } catch (error) {
    if (error instanceof MissingDatabaseEnvironmentError) {
      res.status(500).json({
        ok: false,
        message: "DB environment variables are missing",
      });
      return;
    }

    console.error("DB connection failed", error.message);
    res.status(500).json({
      ok: false,
      message: "DB connection failed",
    });
  }
});

const parsePrice = (value, fallback) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(100000, Math.max(9000, Math.round(parsed)));
};

const parseCategoryIds = (value) => {
  const rawValues = Array.isArray(value) ? value : String(value || "").split(",");
  const ids = rawValues
    .map((rawValue) => Number(rawValue))
    .filter((id) => Number.isInteger(id) && id >= 1 && id <= 9);

  return [...new Set(ids)];
};

const shouldExposeDatabaseError = () => process.env.MENU_API_DEBUG === "true" || process.env.NODE_ENV !== "production";

const buildDatabaseErrorPayload = (message, error) => ({
  ok: false,
  message,
  ...(shouldExposeDatabaseError()
    ? {
        error: {
          code: error.code,
          errno: error.errno,
          sqlState: error.sqlState,
          sqlMessage: error.sqlMessage || error.message,
        },
      }
    : {}),
});

app.get("/api/menu", async (req, res) => {
  const selectedCategoryIds = parseCategoryIds(req.query.categories);
  const minPrice = parsePrice(req.query.minPrice, 9000);
  const maxPrice = parsePrice(req.query.maxPrice, 50000);
  const normalizedMinPrice = Math.min(minPrice, maxPrice);
  const normalizedMaxPrice = Math.max(minPrice, maxPrice);
  const requestedSort = ["category", "price_desc", "price_asc"].includes(req.query.sort) ? req.query.sort : "category";
  const filters = {
    categories: selectedCategoryIds,
    minPrice: normalizedMinPrice,
    maxPrice: normalizedMaxPrice,
    sort: requestedSort,
  };

  try {
    const menu = await getPublicMenu(publicMenuImageIds, filters);
    res.json({ ok: true, filters, ...menu });
  } catch (error) {
    if (error instanceof MissingDatabaseEnvironmentError) {
      res.status(500).json({ ok: false, message: "DB environment variables are missing" });
      return;
    }

    console.error("Menu query failed", {
      code: error.code,
      errno: error.errno,
      sqlState: error.sqlState,
      sqlMessage: error.sqlMessage,
      message: error.message,
    });
    res.status(500).json(buildDatabaseErrorPayload("Menu query failed", error));
  }
});

app.get("/menu", (_req, res) => {
  res.sendFile(path.join(publicDir, "menu.html"));
});

app.get(/^\/(?!api(?:\/|$)).*/, (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(port, () => {
  console.log(`dandorak_official server listening on port ${port}`);
});
