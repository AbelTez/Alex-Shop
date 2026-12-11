import { useSearchParams } from "react-router-dom";

export default function SortOptions() {
  const [searchParams, setSearchParams] = useSearchParams();

  const handleSortChange = (event) => {
    const sortBy = event.target.value;
    const nextParams = new URLSearchParams(searchParams);
    if (sortBy) {
      nextParams.set("sortBy", sortBy);
    } else {
      nextParams.delete("sortBy");
    }
    nextParams.delete("page");
    setSearchParams(nextParams);
  };

  return (
    <div className="flex items-center justify-end">
      <label htmlFor="sort" className="sr-only">
        Sort products
      </label>
      <select
        id="sort"
        onChange={handleSortChange}
        value={searchParams.get("sortBy") || ""}
        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-black focus:outline-none"
      >
        <option value="">Sort By: Featured</option>
        <option value="priceAsc">Price: Low to High</option>
        <option value="priceDesc">Price: High to Low</option>
        <option value="popularity">Popularity</option>
        <option value="rating">Highest Rated</option>
        <option value="newest">Newest Arrivals</option>
      </select>
    </div>
  );
}
