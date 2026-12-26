import { lazy, Suspense, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import Cover from "./Cover";
import Quotes from "./Quotes";
import Work from "./Work";
import Writings from "./Writings";

const Essay = lazy(() => import("./Essay"));

const queryClient = new QueryClient();

/** The page this one stands in for on the main site. */
const mainPath = (pathname: string) =>
  pathname.replace(/^\/bebop/, "").replace(/^\/work/, "/projects").replace(/\/$/, "") || "/";

const Layout = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar">
        <Link to="/bebop" className="bar__name">Nicolás Cerrato Antón</Link>
        <nav aria-label="Bebop edition">
          <NavLink to="/bebop/work">Work</NavLink>
          <NavLink to="/bebop/writings">Writings</NavLink>
        </nav>
        <a href={mainPath(pathname)} className="bar__main">
          <span aria-hidden="true">←</span> Main site
        </a>
      </header>
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<div className="blank" />}>
          <div key={pathname} className="enter">
            <Outlet />
          </div>
        </Suspense>
      </main>
      <Quotes />
    </>
  );
};

/** Shared components link to main-site pages, which live in the other HTML page: load it. */
const Leave = () => {
  const { pathname } = useLocation();
  const inside = /^\/bebop(\/|$)/.test(pathname);
  useEffect(() => {
    if (!inside) window.location.reload();
  }, [inside]);
  return inside ? <Navigate to="/bebop" replace /> : null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <Routes>
        <Route path="/bebop" element={<Layout />}>
          <Route index element={<Cover />} />
          <Route path="work" element={<Work />} />
          <Route path="writings" element={<Writings />} />
          <Route path="writings/:slug" element={<Essay />} />
        </Route>
        <Route path="*" element={<Leave />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
