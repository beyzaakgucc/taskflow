type ScopedTask = {
    assignedUserId?: number | null;
    assignedUserRole?: string | null;
    takenByUserId?: number | null;
};

type StoredUser = {
    id?: number;
    role?: string;
};

function readCurrentUser(): StoredUser | null {
    try {
        const raw = sessionStorage.getItem("currentUser");
        return raw ? (JSON.parse(raw) as StoredUser) : null;
    } catch {
        return null;
    }
}

// Kullanıcının sorumlu olduğu (ve değiştirebileceği) görev mi?
// Admin her görevi değiştirebilir. Kullanıcı kendi görevlerini, kimsenin
// almadığı ortak görevleri ve kendi aldığı ortak görevleri değiştirebilir.
// Backend'deki kuralla aynı.
export function isMyTask(task: ScopedTask): boolean {
    const user = readCurrentUser();
    const role = user?.role ?? sessionStorage.getItem("currentUserRole");

    if (role === "ADMIN") return true;

    if (task.assignedUserId === user?.id) return true;

    return (
        task.assignedUserRole === "ADMIN" &&
        (task.takenByUserId == null || task.takenByUserId === user?.id)
    );
}

// Kişisel sayılar (rozetler, takvim, istatistik) için: başkalarının
// görevlerini dışarıda bırakır.
export function filterMyTasks<T extends ScopedTask>(tasks: T[]): T[] {
    return tasks.filter(isMyTask);
}

export function isAdminUser(): boolean {
    const user = readCurrentUser();
    return (user?.role ?? sessionStorage.getItem("currentUserRole")) === "ADMIN";
}

// Navbar'daki görev sayfası bağlantısının adı: admin görev üstlenmez,
// görevleri yönetir.
export function boardLinkLabel(): string {
    return isAdminUser() ? "Görev Yönetimi" : "Görevlerim";
}
