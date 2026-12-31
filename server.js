import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getPublicMenu } from "./lib/menu.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "public");
const goodsImageDir = path.join(publicDir, "assets", "images", "goods");
const goodsImageExtensions = new Set([".png", ".jpg", ".jpeg", ".webp"]);

export function readImageIds(goodsImageDir) {
  try {
    const ids = new Set(
      fs.readdirSync(goodsImageDir, { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.parse(entry.name))
        .filter(({ name, ext }) => /^\d+$/.test(name) && goodsImageExtensions.has(ext.toLowerCase()))
        .map(({ name }) => Number(name))
        .filter((id) => id > 0 && id <= 2147483647),
    );
    return [...ids].sort((a, b) => a - b);
  } catch (error) {
    console.warn(`Goods image directory scan failed: ${error.message}`);
    return [];
  }
}

const app = express();
const publicMenuImageIds = readImageIds(goodsImageDir);
const port = process.env.PORT || 3000;

app.use(express.static("public"));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "dandorak_official",
  });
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

app.get("/api/menu", async (req, res) => {
  res.set("Cache-Control", "no-store");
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
    res.json({ ok: true, ...menu });
  } catch {
    res.status(500).json({ ok: false, message: "Menu query failed" });
  }
});

app.get("/menu", (_req, res) => {
  res.sendFile(path.join(publicDir, "menu.html"));
});

app.get(/^\/(?!api(?:\/|$)).*/, (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

export { app };

if (import.meta.main) {
  app.listen(port, () => {
    console.log(`dandorak_official server listening on port ${port}`);
  });
}
