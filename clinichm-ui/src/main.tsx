import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { ThemeProvider } from "@material-tailwind/react";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { NotificationProvider } from "./components/common/NotificationProvider";

// El proveedor de notificaciones queda por encima del boundary: si un módulo
// lanza durante el render, el toast del error tiene que seguir montado.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <NotificationProvider>
      <ErrorBoundary>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </ErrorBoundary>
    </NotificationProvider>
  </StrictMode>
);
