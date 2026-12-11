import TopBar from "../Layout/Topbar";
import NavBar from "../Layout/NavBar";
import MarketplaceBar from "../Layout/MarketplaceBar";

export default function Header() {
  return (
    <header className="border-b border-gray-200">
      {/* Topbar */}
      <TopBar />
      {/* navbar */}
      <NavBar />
      {/* Location, currency & quick verticals bar */}
      <MarketplaceBar />
    </header>
  );
}
