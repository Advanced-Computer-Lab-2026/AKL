import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

import "./index.css";
import App from "./App.tsx";
import { AuthProvider } from "@/components/AuthProvider.tsx";
import { Toaster } from "@/components/ui/sonner.tsx";
import { PaletteProvider } from "@/components/palette-provider.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PaletteProvider>
      <BrowserRouter>
        <AuthProvider>
          <App />
          <Toaster />
        </AuthProvider>
      </BrowserRouter>
    </PaletteProvider>
  </StrictMode>,
);
