import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { FullscreenGame } from "./screens/FullscreenGame";
import { Dragon } from "./screens/Dragon";

createRoot(document.getElementById("app") as HTMLElement).render(
  <StrictMode>
    <BrowserRouter basename="/_Games/crash_dragon_tower" future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/" element={<FullscreenGame />} />
        <Route path="/play" element={<Dragon />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
