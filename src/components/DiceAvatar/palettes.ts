import type { Avatar } from "@/api/avatar";

type Palette = [string, string, string, string, string, string, string, string, string, string, string];

export const palettes: Record<Avatar["color"], Palette> = {
    moss: [
        "#B6CC84", "#9FB977", "#88AA68", "#80A760", "#789955", "#617952",
        "#53784C", "#466247", "#395A42", "#354F3A", "#2B4030",
    ],
    blue: [
        "#A0C8D6", "#92B5CA", "#769EBB", "#6F98B5", "#6285A4", "#58738B",
        "#486880", "#3B5974", "#304B63", "#293F53", "#213649",
    ],
    purple: [
        "#CBB5D9", "#B59BC9", "#A084B5", "#987CB0", "#886BA0", "#765F8D",
        "#685283", "#574570", "#4C3B61", "#403353", "#352940",
    ],
    red: [
        "#ECA685", "#D98A72", "#C66C56", "#BD624B", "#AA584C", "#974E46",
        "#864036", "#753835", "#653132", "#582D2C", "#452725",
    ],
    gold: [
        "#E9D499", "#E0BB74", "#D1A65C", "#C9994F", "#B98B42", "#A77540",
        "#946537", "#80552B", "#724B2A", "#623F24", "#4C351F",
    ],
    silver: [
        "#DFE4DD", "#C5CFCE", "#B0BCBE", "#A6B4B6", "#96A3A6", "#818E96",
        "#6F7F85", "#5F6F76", "#50606A", "#44535E", "#35434B",
    ],
};
