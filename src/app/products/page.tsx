import { getProducts } from "@/actions/productActions";
import { DEFAULT_PAGE_SIZE } from "../../../constant";
import PaginationSection from "@/components/PaginationSection";
import SortBy from "@/components/SortBy";
import Filter from "@/components/Filter";
import ProductTable from "@/components/ProductTable";
import { Suspense } from "react";
import { getCategories } from "@/actions/categoryActions";
import { getBrands } from "@/actions/brandActions";

function toSingleValue(value?: string | string[]) {
  if (!value) {
    return undefined;
  }

  const normalized = Array.isArray(value) ? value[0] : value;
  const trimmed = normalized.trim();

  return trimmed.length > 0 ? trimmed : undefined;
}

function parseNumberParam(value?: string | string[]) {
  const normalized = toSingleValue(value);
  if (!normalized) {
    return undefined;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseIdList(value?: string | string[]) {
  const normalized = toSingleValue(value);
  if (!normalized) {
    return undefined;
  }

  const ids = normalized
    .split(",")
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isFinite(item));

  return ids.length ? ids : undefined;
}

function parseStringList(value?: string | string[]) {
  const normalized = toSingleValue(value);
  if (!normalized) {
    return undefined;
  }

  const list = normalized
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return list.length ? list : undefined;
}

function parseDiscountRange(value?: string | string[]) {
  const normalized = toSingleValue(value);
  if (!normalized) {
    return undefined;
  }

  const [from, to] = normalized.split("-").map((item) => Number(item.trim()));

  if (!Number.isFinite(from) || !Number.isFinite(to)) {
    return undefined;
  }

  return [from, to] as [number, number];
}

export default async function Products({
  searchParams,
}: {
  searchParams?: { [key: string]: string | string[] | undefined };
}) {
  const params = searchParams ?? {};

  const rawPage = parseNumberParam(params.page);
  const rawPageSize = parseNumberParam(params.pageSize);

  const page = rawPage && rawPage > 0 ? rawPage : 1;
  const pageSize = rawPageSize && rawPageSize > 0 ? rawPageSize : DEFAULT_PAGE_SIZE;

  const productFilters = {
    sortBy: toSingleValue(params.sortBy),
    brandIds: parseIdList(params.brandId),
    categoryIds: parseIdList(params.categoryId),
    priceRangeTo: parseNumberParam(params.priceRangeTo),
    gender: toSingleValue(params.gender),
    occasions: parseStringList(params.occasions),
    discountRange: parseDiscountRange(params.discount),
  };

  const [productData, brands, categories] = await Promise.all([
    getProducts(page, pageSize, productFilters),
    getBrands(),
    getCategories(),
  ]);

  const {
    products,
    lastPage,
    numOfResultsOnCurPage,
    currentPage,
    pageSize: resolvedPageSize,
  } = productData;

  const shouldShowPagination = products.length > 0;

  return (
    <div className="pb-20 pt-8">
      <h1 className="text-4xl mb-8">Product List</h1>
      <div className="mb-8">
        <SortBy />
        <div className="mt-4">
          <Filter categories={categories} brands={brands} />
        </div>
      </div>

      <h1 className="text-lg font-bold mb-4">Products</h1>
      <Suspense
        fallback={<p className="text-gray-300 text-2xl">Loading Products...</p>}
      >
        <ProductTable
          products={products}
          numOfResultsOnCurPage={numOfResultsOnCurPage}
        />
      </Suspense>
      {shouldShowPagination && (
        <PaginationSection
          lastPage={lastPage}
          pageNo={currentPage}
          pageSize={resolvedPageSize}
        />
      )}
    </div>
  );
}
