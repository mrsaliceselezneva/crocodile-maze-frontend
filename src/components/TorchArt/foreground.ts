type Context = CanvasRenderingContext2D;
type Tongue = [x: number, radius: number, height: number, lean: number];

// Языки пламени заданы в координатах исходных рисунков, от дальних к ближним.
const fire: Tongue[] = [[448, 79, 263, 29], [713, 84, 353, -10], [595, 128, 469, 11]];
const torch: Tongue[] = [[122, 43, 134, 14], [240, 41, 118, 20], [173, 74, 222, 82]];
const colors = ["#7c2104", "#d34200", "#f86e05", "#ff9807", "#ffb517", "#ffdc3c", "#fff482", "#ffffeb"];

function drawFlames(ctx: Context, t: number, merchant: boolean) {
    const tongues = merchant ? torch : fire;
    const base = merchant ? 226 : 506;
    const size = merchant ? 0.48 : 1;
    const wind = 0.32 * Math.sin(t * 2.4) + 0.16 * Math.sin(t * 5.2);
    ctx.lineJoin = "round";

    // Поднимающиеся вихри уводят кончики по ветру. Основание остаётся на месте.
    for (const [i, [x, radius, height, lean]] of tongues.entries()) {
        const phase = t * 5.6 + i * 2.3;
        const rise = height * (1 + 0.095 * Math.sin(phase) + 0.04 * Math.sin(t * 9.5 + i));
        const bend = lean + radius * wind;
        // Вихрь проходит по всему языку. Тонкие штрихи повторяют линии гравюры.
        for (let j = 0; j < colors.length; j++) {
            const length = 1 - j * (0.065 + 0.015 * Math.sin(phase * 1.6));
            const width = radius * (1 - j * 0.125);
            ctx.beginPath();
            for (let step = -24; step <= 24; step++) {
                const u = 1 - Math.abs(step) / 24;
                const h = u * length;
                const wave = phase - 8 * h;
                const curl = 0.47 * Math.sin(wave) + 0.11 * Math.sin(1.7 * wave + i);
                const centre = x + bend * h + radius * (curl * h + 0.026 * j * Math.sin(wave + 2));
                const edge = width * Math.pow(1 - u, 0.7) * (1 + 0.18 * Math.sin(wave - j * 0.3));
                ctx.lineTo(centre + Math.sign(step) * edge, base - h * rise);
            }
            ctx.fillStyle = colors[j];
            ctx.globalAlpha = j ? 0.81 : 0.94;
            ctx.fill();
            ctx.strokeStyle = j % 2 ? "#71210077" : "#ffda6577";
            ctx.lineWidth = size * 2.8;
            ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;

    // Искры отделяются от огня в разное время и гаснут на подъёме.
    for (let i = 0; i < (merchant ? 3 : 8); i++) {
        const age = (t * (0.7 + 0.07 * (i % 5)) + i * 0.38197) % 1;
        const x = (merchant ? 184 : 603) + size * (232 * Math.sin(3.83 * i + 1)
            + 56 * Math.sin(3 * age + i) + 100 * wind * age + (merchant ? 125 * age : 0));
        const y = base - size * (88 + 472 * age - 80 * age * age);
        const r = size * Math.sin(age * Math.PI) * (5 + i % 4);
        ctx.beginPath();
        ctx.ellipse(x, y, r * 0.68, r * 1.8, wind + Math.cos(i + age) * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = age > 0.6 ? "#ff8512" : "#ffd44d";
        ctx.fill();
    }
}

export function prepareForeground(ctx: Context, image: HTMLImageElement, merchant: boolean) {
    // Половины исходного разрешения достаточно даже для двойной плотности экрана.
    // Сверху оставляем прозрачное пространство для искр и движения капюшона.
    const side = 1254, margin = 96;
    const layer = document.createElement("canvas");
    layer.width = layer.height = ctx.canvas.width = side / 2;
    ctx.canvas.height = (side + margin) / 2;
    const art = layer.getContext("2d")!;
    art.scale(0.5, 0.5);
    art.drawImage(image, 0, 0, side, side);

    // Убираем неподвижные верхушки, сохраняя гравировку у поленьев и чаши.
    const seam = merchant ? 188 : 488;
    const fade = art.createLinearGradient(0, seam * 0.72, 0, seam);
    fade.addColorStop(0, "black");
    fade.addColorStop(1, "transparent");
    art.globalCompositeOperation = "destination-out";
    art.fillStyle = fade;
    art.fillRect(0, 0, merchant ? 358 : side, seam);

    // Контур прилавка проходит над монетами и кинжалом. Они остаются неподвижны.
    const counter = new Path2D("M0 1128 H240 L320 1096 H451 L510 1128 H732 L886 1100 L1100 1080 "
        + "L1163 1091 L1172 1128 H1254 V1254 H0 Z");
    const figure = new Path2D(counter);
    figure.rect(0, -margin, side, side + margin);
    const glowX = merchant ? 178 : 603, glowY = merchant ? 153 : 454;
    const glow = ctx.createRadialGradient(glowX, glowY, 1, glowX, glowY, merchant ? 204 : 445);
    glow.addColorStop(0, "#ffb630");
    glow.addColorStop(0.55, "#ff79122b");
    glow.addColorStop(1, "#ff4e0000");

    const draw = (t: number) => {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.save();
        ctx.scale(0.5, 0.5);
        ctx.translate(0, margin);
        ctx.save();
        if (merchant) {
            ctx.clip(figure, "evenodd");
            // Небольшой перенос веса с опорой на пояс и приподнимание плеч на вдохе.
            const breath = Math.sin(t * 1.95);
            const angle = 0.017 * Math.sin(t * 1.32) + 0.004 * Math.sin(t * 2.4);
            ctx.translate(627, 1080 - breath * 6);
            ctx.rotate(angle);
            ctx.translate(-627, -1080);
        }
        drawFlames(ctx, t + (merchant ? 1.9 : 0), merchant);
        ctx.drawImage(layer, 0, 0, side, side);
        ctx.globalAlpha = 0.24 + 0.1 * Math.sin(t * 6.7) + 0.055 * Math.sin(t * 10.3);
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = glow;
        ctx.fillRect(0, -margin, side, side);
        ctx.restore();
        if (merchant) {
            ctx.clip(counter);
            ctx.drawImage(layer, 0, 0, side, side);
        }
        ctx.restore();
    };
    draw(0);
    return draw;
}
