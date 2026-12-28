import { lazy, Suspense, useEffect } from "react";

import { useRoute, type Page } from "./lib/router";
import HomePage from "./pages/HomePage";

const PlaygroundPage = lazy(() => import("./pages/PlaygroundPage"));
const DigitsPage = lazy(() => import("./pages/DigitsPage"));
const CoursesPage = lazy(() => import("./pages/CoursesPage"));

const TITLES: Record<Page, string> = {
  home: "Neura, build and understand neural networks",
  playground: "Playground, Neura",
  digits: "Handwritten digits, Neura",
  courses: "Courses, Neura",
};

export default function App() {
  const { page } = useRoute();

  useEffect(() => {
    document.title = TITLES[page];
  }, [page]);

  return (
    <Suspense fallback={<div className="h-dvh bg-paper" />}>
      {page === "playground" ? <PlaygroundPage /> : page === "digits" ? <DigitsPage /> : page === "courses" ? <CoursesPage /> : <HomePage />}
    </Suspense>
  );
}
