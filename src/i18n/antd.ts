import ruRU from "antd/locale/ru_RU";
import { language, type Language } from "./index";

const locales: Record<Language, typeof ruRU> = { ru: ruRU };
export const uiLocale = locales[language];
