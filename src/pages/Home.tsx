import CartographicHero from "../components/CartographicHero";
import HomeIntro from "../components/HomeIntro";
import { usePageTitle } from "../hooks/usePageTitle";

const Home = () => {
  usePageTitle();
  return (
    <div style={{ background: "var(--bg-primary)" }}>
      <CartographicHero />
      <HomeIntro />
    </div>
  );
};

export default Home;
