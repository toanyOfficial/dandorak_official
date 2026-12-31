function toWebMenu(menu, imageIds, filters) {
  const applied = menu.filters;
  if (applied.sort !== filters.sort || applied.minPrice !== filters.minPrice ||
      applied.maxPrice !== filters.maxPrice ||
      JSON.stringify(applied.categories) !== JSON.stringify(filters.categories)) {
    throw new Error("Unexpected menu filters");
  }

  const categories = menu.categories.map(({ id, name, remark, minPrice, maxPrice }) => {
    if (!Number.isInteger(id) || typeof name !== "string" ||
        !(remark === null || typeof remark === "string") ||
        !((minPrice === null && maxPrice === null) ||
          (Number.isInteger(minPrice) && Number.isInteger(maxPrice)))) {
      throw new Error("Invalid menu category");
    }
    return { id, name, remark, min_price: minPrice, max_price: maxPrice };
  });
  const byId = new Map(categories.map(category => [category.id, category]));
  const visible = new Set(imageIds);
  const items = menu.items.map(item => {
    const category = byId.get(item.categoryId);
    if (!category || !visible.has(item.id) || !Number.isInteger(item.price) ||
        ![item.shortName, item.longName, item.mainDish].every(value => typeof value === "string")) {
      throw new Error("Invalid menu item");
    }
    return {
      id: item.id,
      category_id: category.id,
      category_name: category.name,
      category_remark: category.remark,
      short_name: item.shortName,
      long_name: item.longName,
      main_dish: item.mainDish,
      price: item.price,
      item_price: item.price,
      category_min_price: category.min_price,
      included_items: item.includedItems.map(({ id, name }) => {
        if (!Number.isInteger(id) || typeof name !== "string" || !name) {
          throw new Error("Invalid included item");
        }
        return { id, name };
      }),
    };
  });
  return { filters, categories, items };
}

export async function getPublicMenu(imageIds, filters) {
  const url = new URL("/v1/menu/query", process.env.TEN_API_URL);
  const token = process.env.TEN_API_TOKEN?.trim();
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !token) {
    throw new Error("Invalid tenAPI configuration");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ imageIds, ...filters }),
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status !== 200) {
    await response.body?.cancel();
    throw new Error("tenAPI menu request failed");
  }
  return toWebMenu(await response.json(), imageIds, filters);
}
