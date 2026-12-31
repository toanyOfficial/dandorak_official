import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app, readImageIds } from "../server.js";
import { getPublicMenu } from "../lib/menu.js";

const defaults = { categories: [], minPrice: 9000, maxPrice: 50000, sort: "category" };

async function listen(t, server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  return "http://127.0.0.1:" + server.address().port;
}

async function setup(t, respond) {
  const requests = [];
  const api = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const data = JSON.parse(body);
    requests.push({ url: req.url, method: req.method, headers: req.headers, data });
    res.setHeader("Content-Type", "application/json");
    respond(res, data);
  });
  const url = await listen(t, api);
  for (const [key, value] of Object.entries({ TEN_API_URL: url, TEN_API_TOKEN: "test-menu-token" })) {
    const original = process.env[key];
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
    process.env[key] = value;
  }
  const web = await listen(t, createServer(app));
  return { requests, web };
}

test("browser filters and server images go to tenAPI; response retains web fields and duplicates", async t => {
  const imageIds = readImageIds("public/assets/images/goods");
  const id = imageIds[0];
  const filters = { categories: [7, 1], minPrice: 9000, maxPrice: 100000, sort: "price_desc" };
  const item = { id, categoryId: 7, shortName: "불고기", longName: "불고기 도시락",
    mainDish: "소불고기", price: 15000, includedItems: [{ id: 201, name: "계란말이" }] };
  const { web, requests } = await setup(t, res => res.end(JSON.stringify({
    filters, items: [item, item],
    categories: [
      { id: 1, name: "기본", remark: null, minPrice: null, maxPrice: null },
      { id: 7, name: "특선", remark: "추천", minPrice: 10000, maxPrice: 15000 },
    ],
  })));
  const response = await fetch(web + "/api/menu?imageIds=999999&categories=7,7,1,10&minPrice=110000&maxPrice=8999&sort=price_desc");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(requests.length, 1);
  const [request] = requests;
  assert.equal(request.method, "POST");
  assert.equal(request.url, "/v1/menu/query");
  assert.equal(request.headers.authorization, "Bearer test-menu-token");
  assert.equal(request.headers["content-type"], "application/json");
  assert.deepEqual(request.data, { imageIds, ...filters });
  const expected = { id, category_id: 7, category_name: "특선", category_remark: "추천",
    short_name: "불고기", long_name: "불고기 도시락", main_dish: "소불고기", price: 15000,
    item_price: 15000, category_min_price: 10000, included_items: item.includedItems };
  assert.deepEqual(await response.json(), {
    ok: true, filters, items: [expected, expected],
    categories: [
      { id: 1, name: "기본", remark: null, min_price: null, max_price: null },
      { id: 7, name: "특선", remark: "추천", min_price: 10000, max_price: 15000 },
    ],
  });
});

test("repeated categories, defaults and retired health endpoint", async t => {
  const { web, requests } = await setup(t, (res, { imageIds, ...filters }) =>
    res.end(JSON.stringify({ filters, categories: [], items: [] })));
  const response = await fetch(web + "/api/menu?categories=1&categories=1&categories=9&minPrice=x&sort=x");
  assert.deepEqual(await response.json(), {
    ok: true, filters: { ...defaults, categories: [1, 9] }, categories: [], items: [],
  });
  assert.equal((await fetch(web + "/api/db-health")).status, 404);
  assert.equal((await fetch(web + "/api/health")).status, 200);
  assert.equal(requests.length, 1);
});

test("image scan deduplicates numeric IDs and sends an empty list on failure", async t => {
  const dir = mkdtempSync(join(tmpdir(), "menu-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const empty = readImageIds(dir);
  for (const name of ["01.png", "1.JPG", "0.png", "3.WebP", "x.jpeg", "4.svg", "2147483647.jpeg", "2147483648.jpg"]) {
    writeFileSync(join(dir, name), "");
  }
  assert.deepEqual(readImageIds(dir), [1, 3, 2147483647]);
  assert.deepEqual(empty, []);
  const warn = t.mock.method(console, "warn", () => {});
  const missing = readImageIds(join(dir, "missing"));
  assert.equal(warn.mock.callCount(), 1);
  const { requests } = await setup(t, res =>
    res.end(JSON.stringify({ filters: defaults, categories: [], items: [] })));
  await getPublicMenu(missing, defaults);
  assert.deepEqual(requests[0].data, { imageIds: [], ...defaults });
});

test("upstream errors, invalid payloads and missing credentials fail without leaking details", async t => {
  const replies = [[401, "secret"], [503, "internal"], [200, "bad JSON"], [200, "{}"]];
  const { web, requests } = await setup(t, res => {
    const [status, body] = replies.shift();
    res.writeHead(status);
    res.end(body);
  });
  async function expectFailure() {
    const response = await fetch(web + "/api/menu");
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { ok: false, message: "Menu query failed" });
  }
  for (let i = 0; i < 4; i++) await expectFailure();
  delete process.env.TEN_API_TOKEN;
  await expectFailure();
  assert.equal(requests.length, 4);
});
