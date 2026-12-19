import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { ConfigProvider } from "antd";
import ruRU from "antd/locale/ru_RU";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import { appTheme } from "./styles/theme";
import App from "./App";

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <BrowserRouter>
            <QueryClientProvider client={queryClient}>
                <ConfigProvider locale={ruRU} theme={appTheme}>
                    <App />
                </ConfigProvider>
            </QueryClientProvider>
        </BrowserRouter>
    </StrictMode>,
);
