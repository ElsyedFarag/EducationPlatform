import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/features/auth/AuthContext";
import { ConfirmHost } from "@/components/Confirm";
import { RealtimeProvider } from "@/realtime/RealtimeProvider";
import { App } from "@/app/App";
import { InstallPrompt } from "@/pwa/InstallPrompt";
import { captureInstallPrompt } from "@/pwa/install";
import { registerServiceWorker } from "@/pwa/register";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

registerServiceWorker();
captureInstallPrompt();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <RealtimeProvider>
            <App />
            <ConfirmHost />
            <InstallPrompt />
          </RealtimeProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
