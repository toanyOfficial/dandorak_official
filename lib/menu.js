import { getPool } from "./db.js";

const placeholders = (ids) => ids.map(() => "?").join(", ");
const numericPrice = (alias) => `CAST(REPLACE(${alias}.price, ',', '') AS UNSIGNED)`;
const menuColumns = `ip.category_id,
         c.name AS category_name,
         i.name AS short_name,
         i.long_name,
         i.main_dish,
         i.price`;
const menuTables = `FROM dandorak_item_position ip
       JOIN dandorak_category c ON c.id = ip.category_id
       JOIN dandorak_item i ON i.id = ip.item_id`;
const menuFilter = `ip.category_id BETWEEN 1 AND 9
         AND ${numericPrice("i")} BETWEEN ? AND ?`;

// The diagnostic sample includes items without public images.
export async function getMenuSample(db = getPool()) {
  const [rows] = await db.query(
    `SELECT ${menuColumns}
       ${menuTables}
       WHERE ${menuFilter}
       ORDER BY ip.category_id, i.id ASC
       LIMIT 20`,
    [9000, 50000],
  );
  return rows;
}

const parseIncludedItemIds = (includedItemSet) => {
  if (includedItemSet == null || includedItemSet === "") return [];

  let parsed = includedItemSet;
  if (typeof includedItemSet === "string") {
    try {
      parsed = JSON.parse(includedItemSet);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(parsed)) return [];

  return [...new Set(parsed
    .map((value) => Number(value?.id ?? value))
    .filter((id) => Number.isInteger(id) && id > 0))];
};

export async function getPublicMenu(imageIds, filters, db = getPool()) {
  const { categories: categoryIds, minPrice, maxPrice, sort } = filters;
  const imageCondition = (alias) => imageIds.length
    ? `${alias}.id IN (${placeholders(imageIds)})`
    : "1 = 0";
  const direction = sort === "price_desc" ? "DESC" : "ASC";
  const orderClause = sort === "category"
    ? `CASE
         WHEN ip.category_id = 7 THEN 0
         WHEN ip.category_id = 9 THEN 2
         ELSE 1
       END,
       category_price.category_min_price ASC,
       ip.category_id,
       i.id ASC`
    : `category_price.category_min_price ${direction},
       ip.category_id,
       item_price ${direction},
       i.id ASC`;

  const categoryCondition = categoryIds.length
    ? `AND ip.category_id IN (${placeholders(categoryIds)})`
    : "";

  const [categories] = await db.query(
    `SELECT
       c.id,
       c.name,
       c.remark,
       MIN(${numericPrice("i")}) AS min_price,
       MAX(${numericPrice("i")}) AS max_price
     FROM dandorak_category c
     LEFT JOIN dandorak_item_position ip
       ON ip.category_id = c.id
     LEFT JOIN dandorak_item i
       ON i.id = ip.item_id
      AND ${imageCondition("i")}
     WHERE c.id BETWEEN 1 AND 9
     GROUP BY c.id, c.name, c.remark
     ORDER BY c.id`,
    imageIds,
  );

  const [items] = await db.query(
    `SELECT
       i.id,
       ${menuColumns},
       c.remark AS category_remark,
       i.included_item_set,
       ${numericPrice("i")} AS item_price,
       category_price.category_min_price
     ${menuTables}
     JOIN (
       SELECT
         ip_inner.category_id,
         MIN(${numericPrice("i_inner")}) AS category_min_price
       FROM dandorak_item_position ip_inner
       JOIN dandorak_item i_inner
         ON i_inner.id = ip_inner.item_id
       WHERE ip_inner.category_id BETWEEN 1 AND 9
         AND ${imageCondition("i_inner")}
       GROUP BY ip_inner.category_id
     ) category_price
       ON category_price.category_id = ip.category_id
     WHERE ${menuFilter}
       AND ${imageCondition("i")}
       ${categoryCondition}
     ORDER BY
       ${orderClause}`,
    [...imageIds, minPrice, maxPrice, ...imageIds, ...categoryIds],
  );

  const idsByItem = items.map((item) => parseIncludedItemIds(item.included_item_set));
  const ids = [...new Set(idsByItem.flat())];
  const names = new Map();
  if (ids.length) {
    const [includedItems] = await db.query(
      `SELECT id, name FROM dandorak_item WHERE id IN (${placeholders(ids)})`,
      ids,
    );
    includedItems.forEach((item) => names.set(Number(item.id), item.name));
  }

  return {
    categories,
    items: items.map(({ included_item_set, ...item }, index) => ({
      ...item,
      included_items: idsByItem[index]
        .map((id) => ({ id, name: names.get(id) }))
        .filter((included) => included.name),
    })),
  };
}
