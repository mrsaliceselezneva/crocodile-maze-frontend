function distanceSquared(data: Uint8ClampedArray, offset: number, color: number) {
    const r = data[offset] - data[color];
    const g = data[offset + 1] - data[color + 1];
    const b = data[offset + 2] - data[color + 2];
    return r * r + g * g + b * b;
}

function perimeter(width: number, height: number) {
    const offsets = new Uint32Array(2 * (width + height));
    let n = 0;
    for (let x = 0; x < width; x++) {
        offsets[n++] = x * 4;
        if (height > 1) offsets[n++] = ((height - 1) * width + x) * 4;
    }
    for (let y = 1; y < height - 1; y++) {
        offsets[n++] = y * width * 4;
        if (width > 1) offsets[n++] = (y * width + width - 1) * 4;
    }
    return offsets.subarray(0, n);
}

function backgroundColor(data: Uint8ClampedArray, edge: Uint32Array, tolerance: number, automatic: boolean) {
    // Сравниваем с периметром до 64 образцов. Берём реальный цвет из самой
    // плотной группы, даже если на углы попали части рисунка.
    const radius = (automatic ? Math.min(tolerance, 24) : tolerance) ** 2;
    const samples = Math.min(edge.length, 64);
    let best = -1, matches = 0, error = Infinity;
    for (let i = 0; i < samples; i++) {
        // Меняем точку внутри каждого отрезка, чтобы повторяющийся узор
        // по краю не давал одну и ту же полосу во всех образцах.
        const fraction = ((i * 37) % 64 + 0.5) / 64;
        const color = edge[Math.floor((i + fraction) * edge.length / samples)];
        let count = 0, sum = 0;
        for (const offset of edge) {
            const d = distanceSquared(data, offset, color);
            if (d <= radius) {
                count++;
                sum += d;
            }
        }
        if (count > matches || (count === matches && sum < error)) {
            best = color;
            matches = count;
            error = sum;
            if (matches === edge.length && !error) break;
        }
    }
    return matches >= edge.length * (automatic ? 0.75 : 0.25) ? best : -1;
}

function markConnected(mask: Uint8Array, stride: number, edge: Uint32Array) {
    // 0 — преграда, 1 — похожий на фон пиксель. При обходе сохраняем в
    // самой маске обратный шаг (2 — корень, 3..6 — стороны). Один байт
    // на пиксель без рекурсии и без очереди размером со всё изображение.
    const back = [0, 0, 0, -1, 1, -stride, stride];
    for (const offset of edge) {
        const pixel = offset / 4;
        let p = pixel + 2 * Math.floor(pixel / (stride - 2)) + stride + 1;
        if (mask[p] !== 1) continue;
        mask[p] = 2;
        while (true) {
            if (mask[p + 1] === 1) mask[++p] = 3;
            else if (mask[p - 1] === 1) mask[--p] = 4;
            else if (mask[p + stride] === 1) mask[p += stride] = 5;
            else if (mask[p - stride] === 1) mask[p -= stride] = 6;
            else {
                const step = back[mask[p]];
                mask[p] = 255;
                if (!step) break;
                p += step;
            }
        }
    }
}

export function removeBackground(
    data: Uint8ClampedArray, width: number, height: number, tolerance: number, automatic: boolean,
): "removed" | "transparent" | "complex" | "empty" {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
        || width > 4096 || height > 4096 || data.length !== width * height * 4) return "empty";
    for (let i = 3; i < data.length; i += 4) {
        if (data[i] !== 255) return "transparent";
    }

    tolerance = Number.isFinite(tolerance) ? Math.max(1, Math.min(100, tolerance)) : 32;
    const edge = perimeter(width, height);
    const color = backgroundColor(data, edge, tolerance, automatic);
    if (color < 0) return "complex";

    // Рамка из нулей исключает переходы с конца строки на следующую.
    const stride = width + 2;
    const mask = new Uint8Array(stride * (height + 2));
    const limit = tolerance * tolerance;
    for (let y = 0, i = 0; y < height; y++) {
        let p = (y + 1) * stride + 1;
        for (let x = 0; x < width; x++, i += 4, p++) {
            if (distanceSquared(data, i, color) <= limit) mask[p] = 1;
        }
    }
    markConnected(mask, stride, edge);

    // В маске 255 означает удалённый фон. Смягчаем один слой по контуру
    // и проверяем оставшуюся площадь с учётом полупрозрачности.
    const feather = Math.max(8, tolerance / 2);
    const softLimit = (tolerance + feather) ** 2;
    let coverage = 0;
    for (let y = 0, i = 0; y < height; y++) {
        let p = (y + 1) * stride + 1;
        for (let x = 0; x < width; x++, i += 4, p++) {
            if (mask[p] === 255) continue;
            mask[p] = 0;
            if (mask[p - 1] === 255 || mask[p + 1] === 255 || mask[p - stride] === 255 || mask[p + stride] === 255) {
                const d = distanceSquared(data, i, color);
                if (d < softLimit) {
                    const alpha = (Math.sqrt(d) - tolerance) / feather;
                    mask[p] = 255 - Math.max(1, Math.round(255 * alpha));
                }
            }
            coverage += 255 - mask[p];
        }
    }
    if (coverage < 255 * width * height * 0.005) return "empty";

    // Только теперь меняем исходные байты. Вычитаем цвет фона из
    // полупрозрачной кромки, чтобы не было ореола.
    for (let y = 0, i = 0; y < height; y++) {
        let p = (y + 1) * stride + 1;
        for (let x = 0; x < width; x++, i += 4, p++) {
            if (!mask[p]) continue;
            data[i + 3] = 255 - mask[p];
            if (mask[p] === 255) continue;
            const alpha = data[i + 3] / 255;
            for (let c = 0; c < 3; c++) {
                const background = data[color + c];
                data[i + c] = background + (data[i + c] - background) / alpha;
            }
        }
    }
    return "removed";
}
