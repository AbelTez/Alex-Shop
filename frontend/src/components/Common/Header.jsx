import NavBar from "../Layout/NavBar";
import MarketplaceBar from "../Layout/MarketplaceBar";

export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 shadow-2xs backdrop-blur-md">
      {/* Tier 1: Brand, Location, Inline Search & Account/Cart utilities */}
      <NavBar />
      {/* Tier 2: Unified categories strip, comparison & regional toggles */}
      <MarketplaceBar showLocation={false} />
    </header>
  );
}
