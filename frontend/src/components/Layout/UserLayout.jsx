import { Outlet } from "react-router-dom";
import { useMarketplace } from "../../context/marketplaceContext";
import DemoRoleSwitcher from "../Common/DemoRoleSwitcher";
import Footer from "../Common/Footer";
import Header from "../Common/Header";

export default function UserLayout() {
  const { t } = useMarketplace();
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-black focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        {t("a11y.skipToMain")}
      </a>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <DemoRoleSwitcher />
    </>
  );
}
