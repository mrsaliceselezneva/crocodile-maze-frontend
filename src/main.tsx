import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { common, language } from "@/i18n";
import "./index.css";
import App from "./App";

const queryClient = new QueryClient();
// Редактор блокирует уход со страницы с несохранёнными изменениями через useBlocker.
const router = createBrowserRouter([{ path: "*", element: <App /> }]);

document.documentElement.lang = language;
document.title = common.appName;

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
        </QueryClientProvider>
    </StrictMode>,
);
