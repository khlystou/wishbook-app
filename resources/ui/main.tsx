import { createRoot } from "react-dom/client";
import Home from "./page";
import About from "./about/page";
import Reviews from "./reviews/page";
import FAQ from "./faq/page";
import "./globals.css";

const root = document.getElementById("app")!;
const Page = { about: About, reviews: Reviews, faq: FAQ }[root.dataset.page] ?? Home;
createRoot(root).render(<Page priceMinor={Number(root.dataset.priceMinor)} />);
