import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { getMenuSample, getPublicMenu } from "../lib/menu.js";

// Exercise joins, bindings and ordering on positive integer prices without a live MySQL server.
function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE dandorak_category (id INTEGER, name TEXT, remark TEXT);
    CREATE TABLE dandorak_item_position (category_id INTEGER, item_id INTEGER);
    CREATE TABLE dandorak_item (id INTEGER, name TEXT, price TEXT, included_item_set TEXT,
                                long_name TEXT, main_dish TEXT);
    INSERT INTO dandorak_category VALUES (1,'A',NULL),(7,'B',NULL),(9,'C',NULL),(10,'D',NULL);
    INSERT INTO dandorak_item_position VALUES (1,11),(1,12),(7,13),(9,14),(10,15),(1,16);
    INSERT INTO dandorak_item (id,name,price,included_item_set) VALUES
      (11,'a','9,000','bad'), (12,'b','20,000','[21,{"id":22},21,999]'),
      (13,'c','50,000','[22]'), (14,'hidden','15,000',NULL), (15,'outside','10,000',NULL),
      (16,'d','12,000',NULL), (21,'rice',NULL,NULL), (22,'soup',NULL,NULL);
  `);
  return {
    calls: 0,
    async query(sql, params) {
      this.calls++;
      return [db.prepare(sql).all(...params)];
    },
  };
}

const filters = { categories: [], minPrice: 9000, maxPrice: 50000, sort: "category" };
const images = [11, 12, 13, 15, 16];

test("public ranges ignore filters and included items use one unfiltered lookup", async (t) => {
  const db = fixture(t);
  const { categories, items } = await getPublicMenu(images, {
    ...filters, categories: [1], minPrice: 20000,
  }, db);
  assert.deepEqual(categories.map(c => [c.id, c.min_price, c.max_price]),
    [[1, 9000, 20000], [7, 50000, 50000], [9, null, null]]);
  assert.deepEqual(items.map(i => [i.id, i.category_min_price]), [[12, 9000]]);
  assert.deepEqual(items[0].included_items, [{ id: 21, name: "rice" }, { id: 22, name: "soup" }]);
  assert.equal("included_item_set" in items[0], false);
  assert.equal(db.calls, 3);
});

test("category priority and price sorts retain category groups", async (t) => {
  const db = fixture(t);
  for (const [sort, expected] of [
    ["category", [13, 11, 12, 16]],
    ["price_asc", [11, 16, 12, 13]],
    ["price_desc", [13, 12, 16, 11]],
  ]) {
    const { items } = await getPublicMenu(images, { ...filters, sort }, db);
    assert.deepEqual(items.map(i => i.id), expected);
    assert.deepEqual(items.find(i => i.id === 11).included_items, []);
  }
});

test("no images retains categories and skips included item query", async (t) => {
  const db = fixture(t);
  const { items, categories } = await getPublicMenu([], filters, db);
  assert.deepEqual(items, []);
  assert.equal(categories.length, 3);
  assert.ok(categories.every(c => c.min_price === null && c.max_price === null));
  assert.equal(db.calls, 2);
});

test("diagnostic sample includes hidden items and preserves its six columns", async (t) => {
  const rows = await getMenuSample(fixture(t));
  assert.deepEqual(rows.map(row => row.short_name), ["a", "b", "d", "c", "hidden"]);
  assert.deepEqual(Object.keys(rows[0]),
    ["category_id", "category_name", "short_name", "long_name", "main_dish", "price"]);
});
