import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { ConfigProvider } from "antd";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { common, language } from "@/i18n";
import { uiLocale } from "@/i18n/antd";
import "./index.css";
import { appTheme } from "./styles/theme";
import App from "./App";

const queryClient = new QueryClient();

document.documentElement.lang = language;
document.title = common.appName;

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <BrowserRouter>
            <QueryClientProvider client={queryClient}>
                <ConfigProvider locale={uiLocale} theme={appTheme}>
                    <App />
                </ConfigProvider>
            </QueryClientProvider>
        </BrowserRouter>
    </StrictMode>,
);
