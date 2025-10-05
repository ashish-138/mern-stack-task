"use client";

import type { ChangeEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function PaginationSection({
  lastPage,
  pageNo,
  pageSize,
}: {
  lastPage: number;
  pageNo: number;
  pageSize: number;
}) {
  const router = useRouter();
  const query = useSearchParams();

  function pushWithParams(params: URLSearchParams) {
    router.push(`/products?${params.toString()}`, { scroll: false });
  }

  function buildParams() {
    return new URLSearchParams(query.toString());
  }

  function handlePrev() {
    if (pageNo <= 1) {
      return;
    }

    const params = buildParams();
    params.set("page", String(pageNo - 1));
    pushWithParams(params);
  }

  function handleNext() {
    if (pageNo >= lastPage) {
      return;
    }

    const params = buildParams();
    params.set("page", String(pageNo + 1));
    pushWithParams(params);
  }

  function handlePageSizeChange(event: ChangeEvent<HTMLSelectElement>) {
    const { value } = event.target;
    const params = buildParams();
    params.set("pageSize", value);
    params.set("page", "1");
    pushWithParams(params);
  }

  return (
    <div className="mt-12 p-4 bg-gray-800 flex justify-center gap-4 items-center mb-8">
      <select
        value={String(pageSize)}
        name="page-size"
        className="text-black"
        onChange={handlePageSizeChange}
      >
        {["10", "25", "50"].map((val) => {
          return (
            <option key={val} value={val}>
              {val}
            </option>
          );
        })}
      </select>
      <button
        className="p-3 bg-slate-300 text-black disabled:cursor-not-allowed"
        disabled={pageNo === 1}
        onClick={handlePrev}
      >
        &larr;Prev
      </button>
      <p>
        Page {pageNo} of {lastPage}{" "}
      </p>
      <button
        className="p-3 bg-slate-300 text-black disabled:cursor-not-allowed"
        disabled={pageNo === lastPage}
        onClick={handleNext}
      >
        Next&rarr;
      </button>
    </div>
  );
}

export default PaginationSection;
