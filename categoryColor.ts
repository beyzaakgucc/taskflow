const COLOR_CLASSES = ["c0", "c1", "c2", "c3", "c4"];

export function getCategoryColorClass(category: string) {
    let hash = 0;

    for (let i = 0; i < category.length; i++) {
        hash = (hash * 31 + category.charCodeAt(i)) % COLOR_CLASSES.length;
    }

    return COLOR_CLASSES[Math.abs(hash) % COLOR_CLASSES.length];
}
