const formatter = new Intl.RelativeTimeFormat("tr", { numeric: "auto" });

// "az önce", "5 dakika önce", "dün" gibi göreli zaman metni
export function relativeTime(date: string): string {
    const diffSeconds = (new Date(date).getTime() - Date.now()) / 1000;
    const abs = Math.abs(diffSeconds);

    if (abs < 45) return "az önce";
    if (abs < 3600) return formatter.format(Math.round(diffSeconds / 60), "minute");
    if (abs < 86400) return formatter.format(Math.round(diffSeconds / 3600), "hour");
    if (abs < 86400 * 30) return formatter.format(Math.round(diffSeconds / 86400), "day");

    return new Date(date).toLocaleDateString("tr-TR", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

// Fare ile üzerine gelince gösterilecek tam tarih
export function fullDateTime(date: string): string {
    return new Date(date).toLocaleString("tr-TR", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}
