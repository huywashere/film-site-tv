import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/800.css";
import "@fontsource/oswald/700.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/player.css";
import "./styles/web-parity.css";
import "./styles/cinema-showcase.css";
import "./styles/web-match.css";
import "./styles/legacy-tv.css";
import { tvStorage } from "./data/tv-storage";
import { installTvPlatform } from "./platform/tv-platform";

// Samsung / LG remote keys and app exit; nothing changes on Android TV.
installTvPlatform();

// Apply persisted Lite Mode on startup (before first paint)
const { liteMode } = tvStorage.getSettings();
if (liteMode) document.body.classList.add('tv-lite-mode');

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
