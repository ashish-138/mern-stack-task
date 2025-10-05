/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import type { MultiValue, SingleValue } from "react-select";
import { useRouter } from "next/navigation";
import { MultiSelect } from "react-multi-select-component";
import "rc-slider/assets/index.css";
import dynamic from "next/dynamic";
import { occasionOptions } from "../../constant";
import { useQueryParams } from "@/hooks/useQueryParams";

const Select = dynamic(() => import("react-select"), { ssr: false });

type NumberOption = {
  value: number;
  label: string;
};
type StringOption = {
  value: string;
  label: string;
};

const discountOptions: StringOption[] = [
  { value: "", label: "None" },
  { value: "0-5", label: "From 0% to 5%" },
  { value: "6-10", label: "From 6% to 10%" },
  { value: "11-15", label: "From 11 to 15%" },
];

function Filter({ categories, brands }) {
  const router = useRouter();
  const searchParams = useQueryParams();
  const paramsSnapshot = searchParams.toString();

  const brandParam = searchParams.get("brandId");
  const categoryParam = searchParams.get("categoryId");
  const genderParam = searchParams.get("gender") ?? "";
  const priceRangeParam = searchParams.get("priceRangeTo");
  const occasionParam = searchParams.get("occasions");
  const discountParam = searchParams.get("discount");

  const brandsOption: NumberOption[] = useMemo(() => {
    return brands.map((brand: any) => ({
      value: brand.id,
      label: brand.name,
    }));
  }, [brands]);

  const categoriesOption: NumberOption[] = useMemo(() => {
    return categories.map((category: any) => ({
      value: category.id,
      label: category.name,
    }));
  }, [categories]);

  const occasionOption: StringOption[] = useMemo(() => {
    return occasionOptions.map((item) => ({
      value: item,
      label: item,
    }));
  }, []);

  const initialBrandOptions = useMemo<NumberOption[]>(() => {
    if (!brandParam) {
      return [];
    }

    return brandParam
      .split(",")
      .map((brandId) => Number(brandId.trim()))
      .filter((brandId) => Number.isFinite(brandId))
      .map((brandId) => brandsOption.find((option) => option.value === brandId))
      .filter((option): option is NumberOption => Boolean(option));
  }, [brandParam, brandsOption]);

  const initialCategoryOptions = useMemo<NumberOption[]>(() => {
    if (!categoryParam) {
      return [];
    }

    return categoryParam
      .split(",")
      .map((categoryId) => Number(categoryId.trim()))
      .filter((categoryId) => Number.isFinite(categoryId))
      .map((categoryId) =>
        categoriesOption.find((option) => option.value === categoryId)
      )
      .filter((option): option is NumberOption => Boolean(option));
  }, [categoryParam, categoriesOption]);

  const initialOccasionOptions = useMemo<StringOption[]>(() => {
    if (!occasionParam) {
      return [];
    }

    return occasionParam
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) =>
        occasionOption.find((option) => option.value === value) ?? {
          value,
          label: value,
        }
      );
  }, [occasionParam, occasionOption]);

  const initialDiscountOption = useMemo<StringOption>(() => {
    if (!discountParam) {
      return discountOptions[0];
    }

    return (
      discountOptions.find((option) => option.value === discountParam) || {
        value: discountParam,
        label: discountParam,
      }
    );
  }, [discountParam]);

  const initialGender = useMemo(() => genderParam, [genderParam]);

  const initialSliderValue = useMemo(() => {
    if (!priceRangeParam) {
      return 2000;
    }

    const parsed = Number(priceRangeParam);
    if (!Number.isFinite(parsed)) {
      return 2000;
    }

    return Math.min(Math.max(parsed, 100), 2000);
  }, [priceRangeParam]);

  const [selectedBrands, setSelectedBrands] = useState<NumberOption[]>(
    initialBrandOptions
  );
  const [categoriesSelected, setCategoriesSelected] = useState<NumberOption[]>(
    initialCategoryOptions
  );
  const [selectedOccasions, setSelectedOccasions] = useState<StringOption[]>(
    initialOccasionOptions
  );
  const [selectedDiscount, setSelectedDiscount] = useState<StringOption>(
    initialDiscountOption
  );
  const [selectedGender, setSelectedGender] = useState(initialGender);
  const [sliderValue, setSliderValue] = useState(initialSliderValue);
  const [sliderChanged, setSliderChanged] = useState(false);

  useEffect(() => {
    setSelectedBrands(initialBrandOptions);
  }, [initialBrandOptions]);

  useEffect(() => {
    setCategoriesSelected(initialCategoryOptions);
  }, [initialCategoryOptions]);

  useEffect(() => {
    setSelectedOccasions(initialOccasionOptions);
  }, [initialOccasionOptions]);

  useEffect(() => {
    setSelectedDiscount(initialDiscountOption);
  }, [initialDiscountOption]);

  useEffect(() => {
    setSelectedGender(initialGender);
  }, [initialGender]);

  useEffect(() => {
    setSliderValue(initialSliderValue);
  }, [initialSliderValue]);

  const pushParams = useCallback(
    (params: URLSearchParams) => {
      router.push(`/products?${params.toString()}`, { scroll: false });
    },
    [router]
  );

  const updateParams = useCallback(
    (modifier: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(paramsSnapshot);
      modifier(params);
      pushParams(params);
    },
    [paramsSnapshot, pushParams]
  );

  useEffect(() => {
    if (!sliderChanged) {
      return undefined;
    }

    const handler = setTimeout(() => {
      updateParams((params) => {
        params.set("page", "1");

        if (sliderValue >= 2000) {
          params.delete("priceRangeTo");
        } else {
          params.set("priceRangeTo", String(sliderValue));
        }
      });
      setSliderChanged(false);
    }, 300);

    return () => clearTimeout(handler);
  }, [sliderChanged, sliderValue, updateParams]);

  function handleBrandsSelect(selected: MultiValue<NumberOption>) {
    const nextSelection = [...selected];
    setSelectedBrands(nextSelection);

    updateParams((params) => {
      params.set("page", "1");
      if (nextSelection.length === 0) {
        params.delete("brandId");
        return;
      }

      params.set(
        "brandId",
        nextSelection.map((option) => option.value).join(",")
      );
    });
  }

  function handleCategoriesSelected(selectedOptions: NumberOption[]) {
    setCategoriesSelected(selectedOptions);

    updateParams((params) => {
      params.set("page", "1");
      if (selectedOptions.length === 0) {
        params.delete("categoryId");
        return;
      }

      params.set(
        "categoryId",
        selectedOptions.map((option) => option.value).join(",")
      );
    });
  }

  function handleSlider(event: ChangeEvent<HTMLInputElement>) {
    setSliderValue(Number(event.target.value));
    setSliderChanged(true);
  }

  function handleGenderChange(event: ChangeEvent<HTMLInputElement>) {
    const { value } = event.target;
    setSelectedGender(value);

    updateParams((params) => {
      params.set("page", "1");
      if (!value) {
        params.delete("gender");
        return;
      }
      params.set("gender", value);
    });
  }

  function handleOccasions(selected: MultiValue<StringOption>) {
    const nextSelection = [...selected];
    setSelectedOccasions(nextSelection);

    updateParams((params) => {
      params.set("page", "1");
      if (nextSelection.length === 0) {
        params.delete("occasions");
        return;
      }

      params.set(
        "occasions",
        nextSelection.map((option) => option.value).join(",")
      );
    });
  }

  function handleDiscount(option: SingleValue<StringOption>) {
    const nextSelection = option ?? discountOptions[0];
    setSelectedDiscount(nextSelection);

    updateParams((params) => {
      params.set("page", "1");
      if (!nextSelection.value) {
        params.delete("discount");
        return;
      }

      params.set("discount", nextSelection.value);
    });
  }

  return (
    <div className="w-full">
      <div className="w-1/4 flex  items-center gap-4 mb-4">
        <span>Brands</span>
        <Select
          className="flex-1 text-black"
          options={brandsOption}
          isMulti
          name="brands"
          onChange={handleBrandsSelect}
          value={selectedBrands}
          isClearable
        />
      </div>
      <div className="w-1/3 flex items-center gap-4 mb-4">
        <span>Categories</span>
        <MultiSelect
          className="text-black flex-1"
          options={categoriesOption}
          value={categoriesSelected as []}
          labelledBy="categories select"
          hasSelectAll={false}
          onChange={handleCategoriesSelected}
        />
      </div>
      <div>
        <span>Select products from Range 1 to 2000</span>
        <br />
        <span>Current Value {sliderValue}</span> <br />
        <input
          type="range"
          step="50"
          min="100"
          max="2000"
          value={sliderValue}
          onChange={handleSlider}
        />
      </div>
      <div>
        Select Gender: <br />
        <input
          type="radio"
          id="none"
          name="gender"
          value=""
          checked={selectedGender === ""}
          onChange={handleGenderChange}
        />
        <label htmlFor="none">None</label> <br />
        <input
          type="radio"
          id="men"
          name="gender"
          value="men"
          checked={selectedGender === "men"}
          onChange={handleGenderChange}
        />
        <label htmlFor="men">Men</label>
        <br />
        <input
          type="radio"
          id="women"
          name="gender"
          value="women"
          checked={selectedGender === "women"}
          onChange={handleGenderChange}
        />
        <label htmlFor="women">Women</label>
        <br />
        <input
          type="radio"
          id="boy"
          name="gender"
          value="boy"
          checked={selectedGender === "boy"}
          onChange={handleGenderChange}
        />
        <label htmlFor="boy">Boy</label>
        <br />
        <input
          type="radio"
          id="girl"
          name="gender"
          value="girl"
          checked={selectedGender === "girl"}
          onChange={handleGenderChange}
        />
        <label htmlFor="girl">Girl</label>
      </div>
      <div className="w-1/4 flex  items-center gap-4 mb-4">
        <span>Occasion</span>
        <Select
          className="flex-1 text-black"
          options={occasionOption}
          isMulti
          name="occasion"
          onChange={handleOccasions}
          value={selectedOccasions}
          isClearable
        />
      </div>

      <div className="w-1/4 flex  items-center gap-4 mb-4">
        <span>Filter By discount</span>
        <Select
          className="flex-1 text-black"
          options={discountOptions}
          name="discount"
          value={selectedDiscount}
          onChange={handleDiscount}
          isClearable
        />
      </div>
    </div>
  );
}

export default Filter;
