import { theme, type ThemeConfig } from "antd";

const styles = getComputedStyle(document.documentElement);
const color = (name: string) => styles.getPropertyValue(`--color-${name}`).trim();

export const appTheme: ThemeConfig = {
    algorithm: theme.darkAlgorithm,
    token: {
        colorPrimary: color("primary"),
        colorPrimaryHover: color("primary-hover"),
        colorPrimaryActive: color("primary-active"),
        colorErrorText: color("primary"),
        colorError: color("primary"),
        colorText: color("text"),
        colorTextSecondary: color("text-muted"),
        colorBgContainer: color("surface"),
        colorBorder: color("border"),
        colorLink: color("accent-text"),
        colorLinkHover: color("accent"),
        fontFamily: styles.getPropertyValue("--sans"),
        borderRadius: 10,
        controlHeightLG: 48,
    },
    components: {
        Input: {
            activeBorderColor: color("accent-text"),
            hoverBorderColor: color("accent"),
            activeShadow: `0 0 0 3px ${color("accent-soft")}`,
        },
        Button: {
            colorPrimary: color("primary"),
            primaryColor: color("on-primary"),
            fontWeight: 650,
        },
    },
};
