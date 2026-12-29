import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route } from "react-router-dom";
import { Console } from "./Console";
import Sources from "./pages/Sources";
import Library from "./pages/Library";
import Schedule from "./pages/Schedule";
import Downloads from "./pages/Downloads";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import { AppI18nProvider } from "./i18n/web";
import { ThemeProvider } from "./components/theme-provider";
import { DesktopProvider } from "./store/desktop-store";
import { AppShell } from "./components/app-shell";

const queryClient = new QueryClient();

const App = () => (
  <AppI18nProvider>
    <ThemeProvider>
      <DesktopProvider>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider delayDuration={200}>
            <Toaster />
            <Sonner />
            <HashRouter>
              <Routes>
                <Route element={<AppShell />}>
                  <Route path="/" element={<Console />} />
                  <Route path="/sources" element={<Sources />} />
                  <Route path="/library" element={<Library />} />
                  <Route path="/schedule" element={<Schedule />} />
                  <Route path="/downloads" element={<Downloads />} />
                  <Route path="/settings" element={<Settings />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </HashRouter>
          </TooltipProvider>
        </QueryClientProvider>
      </DesktopProvider>
    </ThemeProvider>
  </AppI18nProvider>
);

export default App;
