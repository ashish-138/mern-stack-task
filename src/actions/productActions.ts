//@ts-nocheck
"use server";

import { sql } from "kysely";
import { DEFAULT_PAGE_SIZE } from "../../constant";
import { db } from "../../db";
import { InsertProducts, UpdateProducts } from "@/types";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/utils/authOptions";
import { cache } from "react";
type ProductQueryOptions = {
  sortBy?: string;
  brandIds?: number[];
  categoryIds?: number[];
  priceRangeTo?: number;
  gender?: string;
  occasions?: string[];
  discountRange?: [number, number];
};

type ProductMutationPayload = {
  name: string;
  description: string;
  oldPrice: number;
  discount: number;
  colors: string;
  gender: string;
  rating: number;
  brandIds: number[];
  categoryIds: number[];
  occasions: string[];
  imageUrl?: string | null | undefined;
};

function sanitizeIds(ids: number[] = []) {
  const unique = new Set<number>();
  ids.forEach((id) => {
    const numeric = Number(id);
    if (Number.isFinite(numeric)) {
      unique.add(numeric);
    }
  });
  return Array.from(unique);
}

function sanitizeOccasions(occasions: string[] = []) {
  const unique = new Set<string>();
  occasions.forEach((occasion) => {
    const trimmed = (occasion ?? "").trim();
    if (trimmed.length > 0) {
      unique.add(trimmed);
    }
  });
  return Array.from(unique);
}

function normalizePricing(oldPrice: number, discount: number) {
  const numericOldPrice = Number(oldPrice);
  const safeOldPrice = Number.isFinite(numericOldPrice) ? numericOldPrice : 0;

  const numericDiscount = Number(discount);
  const safeDiscount = Number.isFinite(numericDiscount)
    ? Math.min(Math.max(numericDiscount, 0), 100)
    : 0;

  const discountedPrice =
    safeOldPrice - (safeOldPrice * safeDiscount) / 100;

  return {
    oldPrice: Number(safeOldPrice.toFixed(2)),
    discount: Number(safeDiscount.toFixed(2)),
    price: Number(discountedPrice.toFixed(2)),
  };
}

function normalizeRating(value: number) {
  const numericRating = Number(value);
  if (!Number.isFinite(numericRating)) {
    return 0;
  }
  return Number(Math.min(Math.max(numericRating, 0), 5).toFixed(1));
}

function prepareProductData(payload: ProductMutationPayload) {
  const name = payload.name?.trim() ?? "";
  const description = payload.description?.trim() ?? "";
  const brandIds = sanitizeIds(payload.brandIds);
  const categoryIds = sanitizeIds(payload.categoryIds);
  const occasions = sanitizeOccasions(payload.occasions);
  const { oldPrice, discount, price } = normalizePricing(
    payload.oldPrice,
    payload.discount
  );
  const rating = normalizeRating(payload.rating);

  let imageUrl: string | null | undefined = payload.imageUrl;
  if (typeof imageUrl === "string") {
    const trimmed = imageUrl.trim();
    imageUrl = trimmed.length ? trimmed : undefined;
  }

  return {
    ...payload,
    name,
    description,
    brandIds,
    categoryIds,
    occasions,
    oldPrice,
    discount,
    price,
    rating,
    imageUrl,
  };
}

function buildInsertRecord(data: ReturnType<typeof prepareProductData>) {
  return {
    name: data.name,
    description: data.description,
    old_price: data.oldPrice,
    discount: data.discount,
    colors: data.colors,
    gender: data.gender,
    brands: JSON.stringify(data.brandIds),
    occasion: data.occasions.join(","),
    rating: data.rating,
    price: data.price,
    image_url: data.imageUrl ?? null,
  } as InsertProducts;
}

function buildUpdateRecord(data: ReturnType<typeof prepareProductData>) {
  const record: UpdateProducts = {
    name: data.name,
    description: data.description,
    old_price: data.oldPrice,
    discount: data.discount,
    colors: data.colors,
    gender: data.gender,
    brands: JSON.stringify(data.brandIds),
    occasion: data.occasions.join(","),
    rating: data.rating,
    price: data.price,
  };

  if (data.imageUrl === null) {
    record.image_url = null;
  } else if (typeof data.imageUrl === "string") {
    record.image_url = data.imageUrl;
  }

  return record;
}

export async function getProducts(
  pageNo = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  filters: ProductQueryOptions = {}
) {
  try {
    const sanitizedPageSize = Math.min(
      Math.max(Number(pageSize) || DEFAULT_PAGE_SIZE, 1),
      100
    );
    const requestedPage = Math.max(Number(pageNo) || 1, 1);

    let baseQuery = db.selectFrom("products");

    if (filters.categoryIds?.length) {
      baseQuery = baseQuery
        .innerJoin(
          "product_categories",
          "product_categories.product_id",
          "products.id"
        )
        .where("product_categories.category_id", "in", filters.categoryIds);
    }

    if (filters.brandIds?.length) {
      const brandJson = JSON.stringify(filters.brandIds);
      baseQuery = baseQuery.where(
        sql<boolean>`JSON_OVERLAPS(products.brands, CAST(${brandJson} AS JSON))`
      );
    }

    if (filters.gender) {
      baseQuery = baseQuery.where("products.gender", "=", filters.gender);
    }

    if (filters.priceRangeTo) {
      baseQuery = baseQuery.where(
        "products.price",
        "<=",
        filters.priceRangeTo
      );
    }

    if (filters.occasions?.length) {
      baseQuery = baseQuery.where(({ eb }) =>
        eb.or(
          ...filters.occasions.map((occasion) =>
            eb(sql`FIND_IN_SET(${occasion}, products.occasion)`, ">", 0)
          )
        )
      );
    }

    if (filters.discountRange) {
      const [minDiscount, maxDiscount] = filters.discountRange;
      baseQuery = baseQuery.where(({ eb }) =>
        eb.and([
          eb("products.discount", ">=", minDiscount),
          eb("products.discount", "<=", maxDiscount),
        ])
      );
    }

    const countResult = await baseQuery
      .select(({ fn }) => fn.count<number>("products.id").distinct().as("count"))
      .executeTakeFirst();

    const total = Number(countResult?.count ?? 0);
    const lastPage = total === 0 ? 1 : Math.ceil(total / sanitizedPageSize);
    const safePage = Math.min(requestedPage, lastPage);

    let orderedQuery = baseQuery.selectAll("products").distinct();

    switch (filters.sortBy) {
      case "price-asc":
        orderedQuery = orderedQuery.orderBy("products.price", "asc");
        break;
      case "price-desc":
        orderedQuery = orderedQuery.orderBy("products.price", "desc");
        break;
      case "created_at-asc":
        orderedQuery = orderedQuery.orderBy("products.created_at", "asc");
        break;
      case "created_at-desc":
        orderedQuery = orderedQuery.orderBy("products.created_at", "desc");
        break;
      case "rating-asc":
        orderedQuery = orderedQuery.orderBy("products.rating", "asc");
        break;
      case "rating-desc":
        orderedQuery = orderedQuery.orderBy("products.rating", "desc");
        break;
      default:
        orderedQuery = orderedQuery.orderBy("products.created_at", "desc");
        break;
    }

    const products = await orderedQuery
      .offset((safePage - 1) * sanitizedPageSize)
      .limit(sanitizedPageSize)
      .execute();

    const numOfResultsOnCurPage = products.length;

    return {
      products,
      count: total,
      lastPage,
      numOfResultsOnCurPage,
      currentPage: safePage,
      pageSize: sanitizedPageSize,
    };
  } catch (error) {
    throw error;
  }
}

export const getProduct = cache(async function getProduct(productId: number) {
  try {
    const product = await db
      .selectFrom("products")
      .selectAll()
      .where("id", "=", productId)
      .execute();

    return product;
  } catch (error) {
    return { error: "Could not find the product" };
  }
});

async function enableForeignKeyChecks() {
  await sql`SET foreign_key_checks = 1`.execute(db);
}

async function disableForeignKeyChecks() {
  await sql`SET foreign_key_checks = 0`.execute(db);
}

export async function deleteProduct(productId: number) {
  try {
    await disableForeignKeyChecks();
    await db
      .deleteFrom("product_categories")
      .where("product_categories.product_id", "=", productId)
      .execute();
    await db
      .deleteFrom("reviews")
      .where("reviews.product_id", "=", productId)
      .execute();

    await db
      .deleteFrom("comments")
      .where("comments.product_id", "=", productId)
      .execute();

    await db.deleteFrom("products").where("id", "=", productId).execute();

    await enableForeignKeyChecks();
    revalidatePath("/products");
    revalidatePath(`/products/${productId}`);
    return { message: "success" };
  } catch (error) {
    return { error: "Something went wrong, Cannot delete the product" };
  }
}

export async function createProduct(payload: ProductMutationPayload) {
  try {
    const prepared = prepareProductData(payload);

    if (!prepared.name) {
      return { error: "Product name is required" };
    }

    if (!prepared.description) {
      return { error: "Product description is required" };
    }

    if (!prepared.brandIds.length) {
      return { error: "Select at least one brand" };
    }

    if (!prepared.categoryIds.length) {
      return { error: "Select at least one category" };
    }

    if (!prepared.occasions.length) {
      return { error: "Select at least one occasion" };
    }

    const insertRecord = buildInsertRecord(prepared);

    const productId = await db.transaction().execute(async (trx) => {
      const result = await trx
        .insertInto("products")
        .values(insertRecord)
        .executeTakeFirstOrThrow();

      const newProductId = Number(result.insertId);
      if (!Number.isFinite(newProductId) || newProductId <= 0) {
        throw new Error("Could not create product");
      }

      if (prepared.categoryIds.length) {
        await trx
          .insertInto("product_categories")
          .values(
            prepared.categoryIds.map((categoryId) => ({
              product_id: newProductId,
              category_id: categoryId,
            }))
          )
          .execute();
      }

      return newProductId;
    });

    revalidatePath("/products");
    revalidatePath(`/products/${productId}`);

    return { message: "success", productId };
  } catch (error: any) {
    return { error: error.message || "Unable to create product" };
  }
}

export async function updateProduct(
  productId: number,
  payload: ProductMutationPayload
) {
  try {
    const numericId = Number(productId);
    if (!Number.isFinite(numericId) || numericId <= 0) {
      return { error: "Invalid product" };
    }

    const prepared = prepareProductData(payload);

    if (!prepared.name) {
      return { error: "Product name is required" };
    }

    if (!prepared.description) {
      return { error: "Product description is required" };
    }

    if (!prepared.brandIds.length) {
      return { error: "Select at least one brand" };
    }

    if (!prepared.categoryIds.length) {
      return { error: "Select at least one category" };
    }

    if (!prepared.occasions.length) {
      return { error: "Select at least one occasion" };
    }

    const updateRecord = buildUpdateRecord(prepared);

    await db.transaction().execute(async (trx) => {
      await trx
        .updateTable("products")
        .set(updateRecord)
        .where("products.id", "=", numericId)
        .execute();

      await trx
        .deleteFrom("product_categories")
        .where("product_categories.product_id", "=", numericId)
        .execute();

      if (prepared.categoryIds.length) {
        await trx
          .insertInto("product_categories")
          .values(
            prepared.categoryIds.map((categoryId) => ({
              product_id: numericId,
              category_id: categoryId,
            }))
          )
          .execute();
      }
    });

    revalidatePath("/products");
    revalidatePath(`/products/${numericId}`);

    return { message: "success" };
  } catch (error: any) {
    return { error: error.message || "Unable to update product" };
  }
}

export async function MapBrandIdsToName(brandsId) {
  const brandsMap = new Map();
  try {
    for (let i = 0; i < brandsId.length; i++) {
      const brandId = brandsId.at(i);
      const brand = await db
        .selectFrom("brands")
        .select("name")
        .where("id", "=", +brandId)
        .executeTakeFirst();
      brandsMap.set(brandId, brand?.name);
    }
    return brandsMap;
  } catch (error) {
    throw error;
  }
}

export async function getAllProductCategories(products: any) {
  try {
    const productsId = products.map((product) => product.id);
    const categoriesMap = new Map();

    for (let i = 0; i < productsId.length; i++) {
      const productId = productsId.at(i);
      const categories = await db
        .selectFrom("product_categories")
        .innerJoin(
          "categories",
          "categories.id",
          "product_categories.category_id"
        )
        .select("categories.name")
        .where("product_categories.product_id", "=", productId)
        .execute();
      categoriesMap.set(productId, categories);
    }
    return categoriesMap;
  } catch (error) {
    throw error;
  }
}

export async function getProductCategories(productId: number) {
  try {
    const categories = await db
      .selectFrom("product_categories")
      .innerJoin(
        "categories",
        "categories.id",
        "product_categories.category_id"
      )
      .select(["categories.id", "categories.name"])
      .where("product_categories.product_id", "=", productId)
      .execute();

    return categories;
  } catch (error) {
    throw error;
  }
}

