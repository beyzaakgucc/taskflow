import { useEffect, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import ThemeToggle from "../theme/ThemeToggle";
import { ToastContainer, useToast } from "../components/Toast";
import TaskDetailModal from "../components/TaskDetailModal";
import DeadlineBadges from "../utils/DeadlineBadges";
import { filterMyTasks, isMyTask } from "../utils/taskScope";
import { getCategoryColorClass } from "../utils/categoryColor";
import "./BoardPage.css";

type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

interface ChecklistItem {
    text: string;
    done: boolean;
}

interface Task {
    id: number;
    title: string;
    description: string;
    category: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
    checklistItems: ChecklistItem[];
    assignedUserId: number | null;
    assignedUserName: string | null;
    assignedUserRole: string | null;
    takenByUserId: number | null;
    takenByUserName: string | null;
    createdAt?: string;
    updatedAt?: string;
}

type SortOption = "default" | "dueDate" | "priority" | "newest";

// Sıralama için öncelik ağırlıkları (büyük olan önce)
const priorityWeight: Record<TaskPriority, number> = {
    CRITICAL: 4,
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1,
};

// Yazı yazılan bir alandayken klavye kısayolları çalışmasın
function isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
    );
}

interface TaskForm {
    title: string;
    description: string;
    category: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string;
    checklistItems: ChecklistItem[];
}

interface CurrentUser {
    id: number;
    name: string;
    username: string;
    email: string;
    role?: string;
}

const API_URL = "http://localhost:8080/api/tasks";

const columns = [
    {
        status: "TODO" as TaskStatus,
        title: "Yapılacak",
    },
    {
        status: "IN_PROGRESS" as TaskStatus,
        title: "Devam Ediyor",
    },
    {
        status: "DONE" as TaskStatus,
        title: "Tamamlandı",
    },
];

// Silinen görevi geri almak için verilen süre
const UNDO_DELAY_MS = 5000;

const initialForm: TaskForm = {
    title: "",
    description: "",
    category: "",
    status: "TODO",
    priority: "MEDIUM",
    dueDate: "",
    checklistItems: [],
};

function BoardPage() {
    const navigate = useNavigate();

    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    // Görevler hiç yüklenemezse sayfada kalıcı mesaj; diğer hatalar toast
    const [loadError, setLoadError] = useState("");

    const { toasts, showToast, dismissToast } = useToast();
    const showError = (message: string) => showToast(message, "error");

    const [searchTerm, setSearchTerm] = useState("");
    const searchInputRef = useRef<HTMLInputElement>(null);

    const [priorityFilter, setPriorityFilter] =
        useState<TaskPriority | "ALL">("ALL");
    const [sortBy, setSortBy] = useState<SortOption>("default");

    // Detay penceresinde açık olan görev
    const [selectedTaskId, setSelectedTaskId] =
        useState<number | null>(null);

    const [showShortcuts, setShowShortcuts] = useState(false);

    // Silinmeyi bekleyen görevler: görev id → zamanlayıcı
    const pendingDeletes = useRef(new Map<number, number>());

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState<TaskForm>(initialForm);

    const [editingTaskId, setEditingTaskId] =
        useState<number | null>(null);

    const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
    const [newChecklistText, setNewChecklistText] = useState("");

    // Sürükle-bırak: sürüklenen kart ve üzerinde gezinilen sütun
    const [draggedTaskId, setDraggedTaskId] =
        useState<number | null>(null);
    const [dragOverStatus, setDragOverStatus] =
        useState<TaskStatus | null>(null);

    const token = sessionStorage.getItem("token");
    const storedUser = sessionStorage.getItem("currentUser");

    let currentUser: CurrentUser | null = null;

    try {
        if (storedUser) {
            currentUser = JSON.parse(storedUser);
        }
    } catch {
        currentUser = null;
    }

    const isAdmin =
        (currentUser?.role ?? sessionStorage.getItem("currentUserRole")) ===
        "ADMIN";

    const authHeaders = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
    };

    const logout = () => {
        [
            "currentUser",
            "token",
            "currentUserId",
            "currentUserName",
            "currentUsername",
            "currentUserEmail",
            "currentUserRole",
        ].forEach((key) => sessionStorage.removeItem(key));

        navigate("/login");
    };

    useEffect(() => {
        if (!token) {
            navigate("/login");
            return;
        }

        const fetchTasks = async () => {
            try {
                const response = await fetch(API_URL, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                });

                if (response.status === 401) {
                    logout();
                    return;
                }

                if (!response.ok) {
                    throw new Error(
                        "Görevler alınamadı.",
                    );
                }

                const data: Task[] = await response.json();

                setTasks(data);
            } catch {
                // fetch, sunucu kapalıyken TypeError fırlatır
                setLoadError(
                    "Görevler alınamadı. Sunucunun çalıştığından emin ol.",
                );
            } finally {
                setLoading(false);
            }
        };

        void fetchTasks();
    }, []);

    // Geri alma süresi dolmadan sayfadan çıkılırsa (başka sayfaya geçiş
    // ya da sekmeyi kapatma) bekleyen silmeleri hemen gönder; yoksa
    // görev ekrandan kalkmış ama sunucuda silinmemiş olurdu.
    useEffect(() => {
        const pending = pendingDeletes.current;

        const flushPendingDeletes = () => {
            pending.forEach((timer, taskId) => {
                window.clearTimeout(timer);
                void sendDeleteRequest(taskId, true);
            });
            pending.clear();
        };

        window.addEventListener("pagehide", flushPendingDeletes);

        return () => {
            window.removeEventListener("pagehide", flushPendingDeletes);
            flushPendingDeletes();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const openCreateForm = () => {
        setEditingTaskId(null);
        setForm(initialForm);
        setIsFormOpen(true);
    };

    const openEditForm = (task: Task) => {
        setEditingTaskId(task.id);

        setForm({
            title: task.title,
            description: task.description ?? "",
            category: task.category ?? "",
            status: task.status,
            priority: task.priority,
            dueDate: task.dueDate
                ? task.dueDate.slice(0, 10)
                : "",
            checklistItems: task.checklistItems ?? [],
        });

        setIsFormOpen(true);
    };

    const closeForm = () => {
        setIsFormOpen(false);
        setEditingTaskId(null);
        setForm(initialForm);
        setNewChecklistText("");
    };

    const addChecklistItem = () => {
        const text = newChecklistText.trim();

        if (!text) return;

        setForm({
            ...form,
            checklistItems: [
                ...form.checklistItems,
                { text, done: false },
            ],
        });

        setNewChecklistText("");
    };

    const toggleFormChecklistItem = (index: number) => {
        setForm({
            ...form,
            checklistItems: form.checklistItems.map((item, i) =>
                i === index ? { ...item, done: !item.done } : item,
            ),
        });
    };

    const removeFormChecklistItem = (index: number) => {
        setForm({
            ...form,
            checklistItems: form.checklistItems.filter(
                (_, i) => i !== index,
            ),
        });
    };

    const saveTask = async (
        event: SyntheticEvent<HTMLFormElement>,
    ) => {
        event.preventDefault();

        if (!token) return;

        setSaving(true);

        try {
            const url = editingTaskId
                ? `${API_URL}/${editingTaskId}`
                : API_URL;

            const response = await fetch(url, {
                method: editingTaskId
                    ? "PUT"
                    : "POST",

                headers: authHeaders,

                body: JSON.stringify({
                    title: form.title,
                    description: form.description,
                    category: form.category.trim() || null,
                    status: form.status,
                    priority: form.priority,
                    dueDate: form.dueDate
                        ? `${form.dueDate}T18:00:00`
                        : null,
                    checklistItems: form.checklistItems,
                }),
            });

            if (!response.ok) {
                // Sunucunun mesajını göster (ör. "Görev başlığı boş olamaz.")
                const body = await response.json().catch(() => null);
                throw new Error(
                    body?.message ??
                    (editingTaskId
                        ? "Görev güncellenemedi."
                        : "Görev oluşturulamadı."),
                );
            }

            const saved: Task =
                await response.json();

            setTasks((oldTasks) => {
                if (editingTaskId) {
                    return oldTasks.map((task) =>
                        task.id === saved.id
                            ? saved
                            : task,
                    );
                }

                return [...oldTasks, saved];
            });

            showToast(
                editingTaskId
                    ? `"${saved.title}" güncellendi.`
                    : `"${saved.title}" oluşturuldu.`,
            );

            closeForm();
        } catch (err) {
            showError(
                err instanceof Error
                    ? err.message
                    : "İşlem başarısız.",
            );
        } finally {
            setSaving(false);
        }
    };

    // Silinen görev geri alınabilsin diye istek hemen gönderilmez:
    // görev ekrandan kalkar, UNDO_DELAY_MS sonra sunucudan silinir.
    // Bu sürede "Geri al"a basılırsa görev eski yerine döner.
    const restoreTask = (task: Task, index: number) => {
        setTasks((oldTasks) => {
            if (oldTasks.some((t) => t.id === task.id)) return oldTasks;
            const copy = [...oldTasks];
            copy.splice(Math.min(index, copy.length), 0, task);
            return copy;
        });
    };

    const sendDeleteRequest = (taskId: number, keepalive = false) =>
        fetch(`${API_URL}/${taskId}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`,
            },
            // Sayfa kapanırken bile isteğin tamamlanmasını sağlar
            keepalive,
        });

    const deleteTask = (taskId: number) => {
        if (!token) return;

        const index = tasks.findIndex((task) => task.id === taskId);
        if (index === -1) return;
        const task = tasks[index];

        // Ekrandan hemen kaldır (iyimser güncelleme)
        setTasks((oldTasks) => oldTasks.filter((t) => t.id !== taskId));

        if (selectedTaskId === taskId) {
            setSelectedTaskId(null);
        }

        const timer = window.setTimeout(async () => {
            pendingDeletes.current.delete(taskId);

            try {
                const response = await sendDeleteRequest(taskId);

                if (!response.ok) {
                    const body = await response.json().catch(() => null);
                    throw new Error(body?.message ?? "Görev silinemedi.");
                }
            } catch (err) {
                // Sunucu silemediyse görevi geri getir
                restoreTask(task, index);
                showError(
                    err instanceof Error
                        ? `${err.message} Görev geri yüklendi.`
                        : "Görev silinemedi.",
                );
            }
        }, UNDO_DELAY_MS);

        pendingDeletes.current.set(taskId, timer);

        showToast(`"${task.title}" silindi.`, "info", {
            durationMs: UNDO_DELAY_MS,
            action: {
                label: "Geri al",
                onClick: () => {
                    const pending = pendingDeletes.current.get(taskId);
                    if (pending === undefined) return; // zaten silindi
                    window.clearTimeout(pending);
                    pendingDeletes.current.delete(taskId);
                    restoreTask(task, index);
                    showToast(`"${task.title}" geri yüklendi.`);
                },
            },
        });
    };

    const updateStatus = async (
        taskId: number,
        status: TaskStatus,
    ) => {
        if (!token) return;

        try {

            const response = await fetch(
                `${API_URL}/${taskId}/status?status=${status}`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                },
            );

            if (!response.ok) {
                // Örn. görevi bu arada başka biri aldıysa sunucu
                // "Bu görevi X aldı." mesajını döner.
                const body = await response
                    .json()
                    .catch(() => null);

                throw new Error(
                    body?.message ??
                    "Görev durumu değiştirilemedi.",
                );
            }

            const updated: Task =
                await response.json();

            setTasks((oldTasks) =>
                oldTasks.map((task) =>
                    task.id === updated.id
                        ? updated
                        : task,
                ),
            );

            showToast(
                status === "TODO"
                    ? `"${updated.title}" Yapılacak'a taşındı.`
                    : status === "DONE"
                        ? `"${updated.title}" tamamlandı. 🎉`
                        : `"${updated.title}" başlatıldı.`,
            );
        } catch (err) {
            showError(
                err instanceof Error
                    ? err.message
                    : "Durum değiştirilemedi.",
            );
        }
    };

    // Kart bir sütuna bırakıldığında durumunu değiştir.
    // Yetki kontrolü yine backend'de; burada sadece gereksiz istekleri eler.
    const handleDrop = (targetStatus: TaskStatus) => {
        const task = tasks.find((t) => t.id === draggedTaskId);

        setDraggedTaskId(null);
        setDragOverStatus(null);

        if (!task) return;

        // Aynı sütuna bırakıldıysa bir şey yapma
        // ("İncelemede" görevleri "Devam Ediyor" sütununda duruyor)
        const currentColumn =
            task.status === "IN_REVIEW" ? "IN_PROGRESS" : task.status;
        if (currentColumn === targetStatus) return;

        // Üstlenilen ortak görevi "Yapılacak"a geri bırakmak onu
        // serbest bırakır; "Bırak" butonundaki gibi onay iste.
        const takenByMe =
            task.takenByUserId != null &&
            task.takenByUserId === currentUser?.id;
        if (
            targetStatus === "TODO" &&
            takenByMe &&
            !window.confirm(
                `"${task.title}" görevini bırakmak istiyor musun? Görev "Yapılacak" sütununa döner ve başkası alabilir.`,
            )
        ) {
            return;
        }

        void updateStatus(task.id, targetStatus);
    };

    const toggleCardChecklistItem = async (
        task: Task,
        index: number,
    ) => {
        if (!token) return;

        try {
            // Sadece ilgili alt görevi işaretler; kullanıcılar da
            // kullanabilir (tam düzenleme/PUT sadece admin'de).
            const response = await fetch(
                `${API_URL}/${task.id}/checklist/${index}`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                },
            );

            if (!response.ok) {
                throw new Error("Alt görev güncellenemedi.");
            }

            const updated: Task = await response.json();

            setTasks((oldTasks) =>
                oldTasks.map((t) =>
                    t.id === updated.id ? updated : t,
                ),
            );
        } catch (err) {
            showError(
                err instanceof Error
                    ? err.message
                    : "Alt görev güncellenemedi.",
            );
        }
    };

    const getNextAction = (task: Task) => {
        if (task.status === "TODO") {
            return {
                text: "Başlat",
                status: "IN_PROGRESS" as TaskStatus,
            };
        }

        if (task.status === "IN_PROGRESS" || task.status === "IN_REVIEW") {
            return {
                text: "Tamamla",
                status: "DONE" as TaskStatus,
            };
        }

        return null;
    };

    const priorityText: Record<
        TaskPriority,
        string
    > = {
        LOW: "Düşük",
        MEDIUM: "Orta",
        HIGH: "Yüksek",
        CRITICAL: "Kritik",
    };

    const formatDate = (
        date: string | null,
    ) => {
        if (!date) return null;

        const parsedDate = new Date(date);

        return parsedDate.toLocaleDateString(
            "tr-TR",
            {
                day: "numeric",
                month: "short",
            },
        );
    };

    // Admin için: görevi alan (ya da görevi kendisine ait olan) her kişi
    // ve o kişinin görevleri. Admin kendisi görev almaz.
    const people = (() => {
        const map = new Map<
            number,
            { id: number; name: string; tasks: Task[] }
        >();

        tasks.forEach((task) => {
            const isShared = task.assignedUserRole === "ADMIN";
            const personId = isShared
                ? task.takenByUserId
                : task.assignedUserId;
            const personName = isShared
                ? task.takenByUserName
                : task.assignedUserName;

            if (personId == null || !personName) return;

            const entry = map.get(personId) ?? {
                id: personId,
                name: personName,
                tasks: [],
            };
            entry.tasks.push(task);
            map.set(personId, entry);
        });

        return Array.from(map.values()).sort((a, b) =>
            a.name.localeCompare(b.name, "tr"),
        );
    })();

    const statusText: Record<TaskStatus, string> = {
        TODO: "Yapılacak",
        IN_PROGRESS: "Devam Ediyor",
        IN_REVIEW: "Devam Ediyor",
        DONE: "Tamamlandı",
    };

    const categories = Array.from(
        new Set(
            tasks
                .map((task) => task.category)
                .filter((category): category is string => Boolean(category)),
        ),
    );

    const filteredTasks = tasks.filter(
        (task) => {
            if (categoryFilter && task.category !== categoryFilter) {
                return false;
            }

            if (priorityFilter !== "ALL" && task.priority !== priorityFilter) {
                return false;
            }

            const search =
                searchTerm
                    .trim()
                    .toLowerCase();

            if (!search) {
                return true;
            }

            return (
                task.title
                    .toLowerCase()
                    .includes(search) ||
                (task.description ?? "")
                    .toLowerCase()
                    .includes(search)
            );
        },
    );


    // Sütun içindeki kartların sırası. "Varsayılan": sunucudan gelen sıra.
    const sortTasks = (list: Task[]): Task[] => {
        if (sortBy === "default") return list;

        return [...list].sort((a, b) => {
            if (sortBy === "priority") {
                return priorityWeight[b.priority] - priorityWeight[a.priority];
            }

            if (sortBy === "dueDate") {
                // Tarihi olmayanlar en sona
                if (!a.dueDate) return b.dueDate ? 1 : 0;
                if (!b.dueDate) return -1;
                return a.dueDate.localeCompare(b.dueDate);
            }

            // En yeni: id büyük olan daha yeni oluşturulmuş
            return b.id - a.id;
        });
    };

    const hasActiveFilters =
        searchTerm.trim() !== "" ||
        categoryFilter !== null ||
        priorityFilter !== "ALL";

    const clearFilters = () => {
        setSearchTerm("");
        setCategoryFilter(null);
        setPriorityFilter("ALL");
    };

    const selectedTask =
        tasks.find((task) => task.id === selectedTaskId) ?? null;

    // Klavye kısayolları: N yeni görev, / arama, ? yardım, Esc kapat
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                if (showShortcuts) setShowShortcuts(false);
                else if (isFormOpen) closeForm();
                else if (selectedTaskId != null) setSelectedTaskId(null);
                return;
            }

            if (
                isTypingTarget(event.target) ||
                event.ctrlKey ||
                event.metaKey ||
                event.altKey ||
                isFormOpen ||
                selectedTaskId != null
            ) {
                return;
            }

            if (event.key === "/") {
                event.preventDefault();
                searchInputRef.current?.focus();
            } else if (event.key.toLowerCase() === "n" && isAdmin) {
                event.preventDefault();
                openCreateForm();
            } else if (event.key === "?") {
                setShowShortcuts((open) => !open);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isFormOpen, selectedTaskId, showShortcuts, isAdmin]);

    const completedCount =
        filteredTasks.filter(
            (task) =>
                task.status === "DONE",
        ).length;

    const inProgressCount =
        filteredTasks.filter(
            (task) =>
                task.status ===
                "IN_PROGRESS",
        ).length;

    // Admin için: henüz kimsenin üstlenmediği ortak görevler.
    const unclaimedCount =
        filteredTasks.filter(
            (task) =>
                task.assignedUserRole === "ADMIN" &&
                task.takenByUserId == null &&
                task.status !== "DONE",
        ).length;

    const progress =
        filteredTasks.length === 0
            ? 0
            : Math.round(
                (completedCount /
                    filteredTasks.length) *
                100,
            );

    return (
        <div className="app">

            <nav className="navbar">

                <Link
                    to="/"
                    className="logo"
                >
                    TaskFlow
                </Link>

                <div className="navbar-links">

                    <Link to="/board" className="nav-link-with-badge">
                        {isAdmin ? "Görev Yönetimi" : "Görevlerim"}
                        <DeadlineBadges tasks={filterMyTasks(tasks)} />
                    </Link>

                    <Link to="/calendar">
                        Takvim
                    </Link>

                    <Link to="/stats">
                        İstatistik
                    </Link>

                    {currentUser && (
                        <Link to="/profile">
                            Profil
                        </Link>
                    )}

                    <ThemeToggle />

                    {currentUser && (
                        <div className="current-user">

                            <span className="user-avatar">
                                {currentUser.name
                                    ?.charAt(0)
                                    .toUpperCase()}
                            </span>

                            <span>
                                {currentUser.name}
                            </span>

                        </div>
                    )}

                    <button
                        className="logout-link"
                        onClick={logout}
                    >
                        Çıkış
                    </button>

                </div>

            </nav>


            <header className="header">

                <div>

                    <span className="page-eyebrow">
                        {isAdmin
                            ? "YÖNETİCİ PANELİ"
                            : "KİŞİSEL ÇALIŞMA ALANI"}
                    </span>

                    <h1>
                        {isAdmin ? "Görev Yönetimi" : "Görevlerim"}
                    </h1>

                    <p>
                        {isAdmin
                            ? "Görev oluştur, düzenle ve hangi görevi kimin aldığını takip et."
                            : "Yapacaklarını planla, önceliklerini belirle ve ilerlemeni takip et."}
                    </p>

                </div>

                {/* Görev ekleme sadece admin'e açık */}
                {isAdmin && (
                    <button
                        className="new-task-button"
                        onClick={openCreateForm}
                    >
                        + Yeni Görev <kbd className="kbd-hint">N</kbd>
                    </button>
                )}

            </header>


            {loadError && (
                <p className="error-message">
                    {loadError}
                </p>
            )}


            {loading ? (

                // Veri gelene kadar panonun iskeleti (skeleton) görünür
                <main
                    className="board"
                    aria-busy="true"
                    aria-label="Görevler yükleniyor"
                >
                    {columns.map((column) => (
                        <section className="column" key={column.status}>
                            <div className="column-header">
                                <div className="skeleton skeleton-title" />
                            </div>
                            <div className="column-content">
                                {[0, 1, 2].map((i) => (
                                    <div className="task-card skeleton-card" key={i}>
                                        <div className="skeleton skeleton-pill" />
                                        <div className="skeleton skeleton-line" />
                                        <div className="skeleton skeleton-line short" />
                                    </div>
                                ))}
                            </div>
                        </section>
                    ))}
                </main>

            ) : (

                <>

                    <section className={`board-summary${isAdmin ? " admin-summary" : ""}`}>

                        <div className="summary-card">

                            <span className="summary-label">
                                Toplam Görev
                            </span>

                            <strong>
                                {filteredTasks.length}
                            </strong>

                        </div>


                        {isAdmin && (
                            <div className="summary-card">

                                <span className="summary-label">
                                    Alınmamış
                                </span>

                                <strong>
                                    {unclaimedCount}
                                </strong>

                            </div>
                        )}


                        <div className="summary-card">

                            <span className="summary-label">
                                Devam Eden
                            </span>

                            <strong>
                                {inProgressCount}
                            </strong>

                        </div>


                        <div className="summary-card accent-card">

                            <span className="summary-label">
                                Tamamlanan
                            </span>

                            <strong>
                                {completedCount}
                            </strong>

                        </div>


                        <div className="summary-card progress-card">

                            <div className="progress-card-top">

                                <span className="summary-label">
                                    İlerleme
                                </span>

                                <strong>
                                    %{progress}
                                </strong>

                            </div>

                            <div className="progress-bar">

                                <div
                                    className="progress-value"
                                    style={{
                                        width: `${progress}%`,
                                    }}
                                />

                            </div>

                        </div>

                    </section>


                    <section className="board-toolbar">

                        <div className="task-search">

                            <span className="search-icon">
                                ⌕
                            </span>

                            <input
                                ref={searchInputRef}
                                placeholder={isAdmin ? "Görevlerde ara..." : "Görevlerinde ara..."}
                                value={searchTerm}
                                onChange={(event) =>
                                    setSearchTerm(
                                        event.target.value,
                                    )
                                }
                                onKeyDown={(event) => {
                                    // Esc: aramayı temizle ve kutudan çık
                                    if (event.key === "Escape") {
                                        setSearchTerm("");
                                        event.currentTarget.blur();
                                    }
                                }}
                            />

                            <kbd className="kbd-hint">/</kbd>

                        </div>

                        <div className="toolbar-controls">

                            <label className="toolbar-select">
                                <span>Öncelik</span>
                                <select
                                    value={priorityFilter}
                                    onChange={(event) =>
                                        setPriorityFilter(
                                            event.target.value as TaskPriority | "ALL",
                                        )
                                    }
                                >
                                    <option value="ALL">Tümü</option>
                                    <option value="CRITICAL">Kritik</option>
                                    <option value="HIGH">Yüksek</option>
                                    <option value="MEDIUM">Orta</option>
                                    <option value="LOW">Düşük</option>
                                </select>
                            </label>

                            <label className="toolbar-select">
                                <span>Sırala</span>
                                <select
                                    value={sortBy}
                                    onChange={(event) =>
                                        setSortBy(event.target.value as SortOption)
                                    }
                                >
                                    <option value="default">Varsayılan</option>
                                    <option value="dueDate">Bitiş tarihi</option>
                                    <option value="priority">Öncelik</option>
                                    <option value="newest">En yeni</option>
                                </select>
                            </label>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    className="clear-filters-button"
                                    onClick={clearFilters}
                                >
                                    Filtreleri temizle
                                </button>
                            )}

                            <button
                                type="button"
                                className="shortcuts-button"
                                onClick={() => setShowShortcuts(true)}
                                title="Klavye kısayolları (?)"
                                aria-label="Klavye kısayolları"
                            >
                                ⌨
                            </button>

                        </div>

                    </section>


                    {isAdmin && (
                        <section className="people-section">

                            <div className="people-section-header">
                                <h2>Görev Alan Kişiler</h2>
                                <span>
                                    {people.length} kişi
                                </span>
                            </div>

                            {people.length === 0 ? (
                                <p className="people-empty">
                                    Henüz kimse görev almadı.
                                </p>
                            ) : (
                                <div className="people-grid">
                                    {people.map((person) => {
                                        const done = person.tasks.filter(
                                            (t) => t.status === "DONE",
                                        ).length;

                                        return (
                                            <div
                                                className="person-card"
                                                key={person.id}
                                            >
                                                <div className="person-card-top">
                                                    <span className="user-avatar">
                                                        {person.name
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </span>

                                                    <div>
                                                        <strong>
                                                            {person.name}
                                                        </strong>
                                                        <span className="person-meta">
                                                            {person.tasks.length} görev · {done} tamamlandı
                                                        </span>
                                                    </div>
                                                </div>

                                                <ul className="person-task-list">
                                                    {person.tasks.map((t) => (
                                                        <li key={t.id}>
                                                            <span className="person-task-title">
                                                                {t.title}
                                                            </span>
                                                            <span
                                                                className={`person-task-status ${t.status.toLowerCase()}`}
                                                            >
                                                                {statusText[t.status]}
                                                            </span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                        </section>
                    )}


                    {categories.length > 0 && (
                        <div className="category-filter-row">

                            <button
                                type="button"
                                className={`category-chip ${categoryFilter === null ? "active-chip" : ""}`}
                                onClick={() => setCategoryFilter(null)}
                            >
                                Tümü
                            </button>

                            {categories.map((category) => (
                                <button
                                    type="button"
                                    key={category}
                                    className={`category-chip ${categoryFilter === category ? "active-chip" : ""}`}
                                    onClick={() =>
                                        setCategoryFilter(
                                            categoryFilter === category
                                                ? null
                                                : category,
                                        )
                                    }
                                >
                                    {category}
                                </button>
                            ))}

                        </div>
                    )}


                    <main className="board">

                        {columns.map((column) => {

                            const columnTasks = sortTasks(
                                filteredTasks.filter(
                                    (task) =>
                                        task.status ===
                                        column.status ||
                                        // "İncelemede" görevleri
                                        // "Devam Ediyor" sütununda göster
                                        (column.status === "IN_PROGRESS" &&
                                            task.status === "IN_REVIEW"),
                                ),
                            );

                            return (

                                <section
                                    className={`column${
                                        dragOverStatus === column.status
                                            ? " drag-over"
                                            : ""
                                    }`}
                                    key={column.status}
                                    onDragOver={(event) => {
                                        if (draggedTaskId == null) return;
                                        // preventDefault olmadan tarayıcı bırakmaya izin vermez
                                        event.preventDefault();
                                        event.dataTransfer.dropEffect = "move";
                                        if (dragOverStatus !== column.status) {
                                            setDragOverStatus(column.status);
                                        }
                                    }}
                                    onDragLeave={(event) => {
                                        // Sütunun içindeki bir karta geçerken vurgu kaybolmasın
                                        const next = event.relatedTarget as Node | null;
                                        if (!next || !event.currentTarget.contains(next)) {
                                            setDragOverStatus(null);
                                        }
                                    }}
                                    onDrop={(event) => {
                                        event.preventDefault();
                                        handleDrop(column.status);
                                    }}
                                >

                                    <div className="column-header">

                                        <div className="column-title">

                                            <span
                                                className={`column-dot ${column.status.toLowerCase()}`}
                                            />

                                            <h2>
                                                {column.title}
                                            </h2>

                                        </div>

                                        <span className="column-count">
                                            {columnTasks.length}
                                        </span>

                                    </div>


                                    <div className="column-content">

                                        {columnTasks.length === 0 ? (

                                            <div className="empty-state">

                                                <span>
                                                    ✓
                                                </span>

                                                <p>
                                                    {hasActiveFilters
                                                        ? "Filtreye uyan görev yok."
                                                        : "Bu alanda görev yok."}
                                                </p>

                                            </div>

                                        ) : (

                                            columnTasks.map(
                                                (task) => {

                                                    // Düzenleme/silme sadece admin'de. Durum ve
                                                    // checklist: kendi görevin + ortak görevler.
                                                    // Başkasının görevi sadece izlenir.
                                                    const isOwnTask =
                                                        task.assignedUserId ===
                                                        currentUser?.id;

                                                    // Admin görev üstlenmez; sadece yönetir.
                                                    const canModify =
                                                        !isAdmin && isMyTask(task);

                                                    const isSharedTask =
                                                        task.assignedUserRole ===
                                                        "ADMIN";

                                                    const takenByMe =
                                                        task.takenByUserId != null &&
                                                        task.takenByUserId ===
                                                        currentUser?.id;

                                                    const action =
                                                        getNextAction(task);

                                                    return (

                                                        <div
                                                            className={`task-card${
                                                                canModify ? " draggable" : ""
                                                            }${
                                                                draggedTaskId === task.id
                                                                    ? " dragging"
                                                                    : ""
                                                            }`}
                                                            key={task.id}
                                                            // Sadece değiştirme yetkisi olan kartlar sürüklenebilir
                                                            draggable={canModify}
                                                            title={
                                                                canModify
                                                                    ? "Başka bir sütuna sürükleyebilirsin"
                                                                    : undefined
                                                            }
                                                            onDragStart={(event) => {
                                                                event.dataTransfer.effectAllowed = "move";
                                                                // Firefox, veri olmadan sürüklemeyi başlatmaz
                                                                event.dataTransfer.setData(
                                                                    "text/plain",
                                                                    String(task.id),
                                                                );
                                                                setDraggedTaskId(task.id);
                                                            }}
                                                            onDragEnd={() => {
                                                                setDraggedTaskId(null);
                                                                setDragOverStatus(null);
                                                            }}
                                                            // Karta tıklayınca detay penceresi açılır
                                                            // (butonlara ve checkbox'lara tıklamak hariç)
                                                            onClick={(event) => {
                                                                const target = event.target as HTMLElement;
                                                                if (target.closest("button, input, label, a")) return;
                                                                setSelectedTaskId(task.id);
                                                            }}
                                                        >

                                                            <div className="task-card-top">

                                                                <span
                                                                    className={`priority ${task.priority.toLowerCase()}`}
                                                                >
                                                                    {
                                                                        priorityText[
                                                                            task.priority
                                                                            ]
                                                                    }
                                                                </span>

                                                                {task.dueDate && (

                                                                    <span className="due-date">
                                                                        {
                                                                            formatDate(
                                                                                task.dueDate,
                                                                            )
                                                                        }
                                                                    </span>

                                                                )}

                                                            </div>


                                                            {task.category && (

                                                                <span
                                                                    className={`category-tag ${getCategoryColorClass(task.category)}`}
                                                                >
                                                                    {task.category}
                                                                </span>

                                                            )}


                                                            {/* Admin: görevi kimin aldığı (ortak görev) ya da
                                                                kime ait olduğu (kullanıcı görevi) görünür. */}
                                                            {isAdmin && (
                                                                <span
                                                                    className={`assignee-tag${
                                                                        isSharedTask && !task.takenByUserName
                                                                            ? " unclaimed"
                                                                            : ""
                                                                    }`}
                                                                >
                                                                    {isSharedTask
                                                                        ? task.takenByUserName
                                                                            ? `🙋 ${task.takenByUserName} aldı`
                                                                            : "⏳ Henüz kimse almadı"
                                                                        : `👤 ${task.assignedUserName ?? "Atanmamış"}`}
                                                                </span>
                                                            )}

                                                            {!isAdmin && task.assignedUserName && !isSharedTask && (
                                                                <span
                                                                    className={`shared-task-tag${canModify ? "" : " other-user"}`}
                                                                    title={canModify ? undefined : "Başka bir kullanıcının görevi (sadece görüntüleme)"}
                                                                >
                                                                    👤 {isOwnTask ? "Sen" : task.assignedUserName}
                                                                </span>
                                                            )}

                                                            {!isAdmin && task.takenByUserName && (
                                                                <span
                                                                    className={`taken-by-tag${takenByMe ? " mine" : ""}`}
                                                                    title="Bu ortak görevi üstlenen kişi"
                                                                >
                                                                    🙋 {takenByMe ? "Sen aldın" : `${task.takenByUserName} aldı`}
                                                                </span>
                                                            )}

                                                            <h3>
                                                                {/* Klavyeyle de açılabilsin diye başlık bir buton */}
                                                                <button
                                                                    type="button"
                                                                    className="task-title-button"
                                                                    onClick={() => setSelectedTaskId(task.id)}
                                                                >
                                                                    {task.title}
                                                                </button>
                                                            </h3>


                                                            {task.description && (

                                                                <p>
                                                                    {
                                                                        task.description
                                                                    }
                                                                </p>

                                                            )}


                                                            {task.checklistItems.length > 0 && (

                                                                <div className="card-checklist">

                                                                    {task.checklistItems
                                                                        .slice(0, 3)
                                                                        .map((item, index) => (

                                                                            <label
                                                                                className="card-checklist-item"
                                                                                key={index}
                                                                            >
                                                                                <input
                                                                                    type="checkbox"
                                                                                    checked={item.done}
                                                                                    disabled={!canModify}
                                                                                    onChange={() =>
                                                                                        void toggleCardChecklistItem(
                                                                                            task,
                                                                                            index,
                                                                                        )
                                                                                    }
                                                                                />

                                                                                <span
                                                                                    className={item.done ? "item-done" : ""}
                                                                                >
                                                                                    {item.text}
                                                                                </span>
                                                                            </label>

                                                                        ))}

                                                                    {task.checklistItems.length > 3 && (
                                                                        <span className="card-checklist-more">
                                                                            +{task.checklistItems.length - 3} tane daha
                                                                        </span>
                                                                    )}

                                                                </div>

                                                            )}


                                                            {isAdmin && (
                                                            <div className="admin-task-actions">

                                                                <button
                                                                    className="edit-task-button"
                                                                    onClick={() =>
                                                                        openEditForm(
                                                                            task,
                                                                        )
                                                                    }
                                                                >
                                                                    Düzenle
                                                                </button>

                                                                <button
                                                                    className="delete-task-button"
                                                                    onClick={() =>
                                                                        deleteTask(
                                                                            task.id,
                                                                        )
                                                                    }
                                                                >
                                                                    Sil
                                                                </button>

                                                            </div>
                                                            )}


                                                            {action && canModify && (

                                                                <button
                                                                    className="status-action-button"
                                                                    onClick={() =>
                                                                        void updateStatus(
                                                                            task.id,
                                                                            action.status,
                                                                        )
                                                                    }
                                                                >
                                                                    {action.text}
                                                                </button>

                                                            )}


                                                            {/* Üstlendiğin ortak görevi bırak:
                                                                "Yapılacak"a döner, tekrar herkes alabilir. */}
                                                            {!isAdmin && takenByMe && task.status !== "DONE" && (

                                                                <button
                                                                    className="release-task-button"
                                                                    onClick={() => {
                                                                        if (
                                                                            window.confirm(
                                                                                `"${task.title}" görevini bırakmak istiyor musun? Görev "Yapılacak" sütununa döner ve başkası alabilir.`,
                                                                            )
                                                                        ) {
                                                                            void updateStatus(
                                                                                task.id,
                                                                                "TODO",
                                                                            );
                                                                        }
                                                                    }}
                                                                >
                                                                    Bırak
                                                                </button>

                                                            )}

                                                        </div>

                                                    );
                                                },
                                            )

                                        )}

                                    </div>

                                </section>

                            );
                        })}

                    </main>

                </>

            )}


            {selectedTask && token && (
                <TaskDetailModal
                    task={selectedTask}
                    token={token}
                    isAdmin={isAdmin}
                    canModify={!isAdmin && isMyTask(selectedTask)}
                    onClose={() => setSelectedTaskId(null)}
                    onEdit={() => {
                        setSelectedTaskId(null);
                        openEditForm(selectedTask);
                    }}
                    onToggleChecklist={(index) =>
                        void toggleCardChecklistItem(selectedTask, index)
                    }
                    onToast={showToast}
                />
            )}


            {showShortcuts && (
                <div
                    className="modal-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setShowShortcuts(false);
                        }
                    }}
                >
                    <div
                        className="modal shortcuts-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="shortcuts-title"
                    >
                        <div className="modal-header">
                            <div>
                                <span className="modal-eyebrow">YARDIM</span>
                                <h2 id="shortcuts-title">Klavye Kısayolları</h2>
                            </div>
                            <button
                                type="button"
                                className="close-button"
                                onClick={() => setShowShortcuts(false)}
                                aria-label="Kapat"
                            >
                                ×
                            </button>
                        </div>

                        <ul className="shortcut-list">
                            {isAdmin && (
                                <li><kbd>N</kbd><span>Yeni görev oluştur</span></li>
                            )}
                            <li><kbd>/</kbd><span>Görevlerde ara</span></li>
                            <li><kbd>Esc</kbd><span>Açık pencereyi kapat / aramayı temizle</span></li>
                            <li><kbd>?</kbd><span>Bu listeyi aç / kapat</span></li>
                            <li><kbd>Ctrl</kbd> + <kbd>Enter</kbd><span>Yorumu gönder</span></li>
                        </ul>
                    </div>
                </div>
            )}


            <ToastContainer toasts={toasts} onDismiss={dismissToast} />


            {isFormOpen && (

                <div className="modal-overlay">

                    <div className="modal">

                        <div className="modal-header">

                            <div>

                                <span className="modal-eyebrow">
                                    GÖREV
                                </span>

                                <h2>
                                    {editingTaskId
                                        ? "Görevi Düzenle"
                                        : "Yeni Görev"}
                                </h2>

                            </div>

                            <button
                                type="button"
                                className="close-button"
                                onClick={closeForm}
                            >
                                ×
                            </button>

                        </div>


                        <form onSubmit={saveTask}>

                            <label>

                                Görev başlığı

                                <input
                                    value={form.title}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            title:
                                            event
                                                .target
                                                .value,
                                        })
                                    }
                                    placeholder="Örn. Staj raporunu tamamla"
                                    required
                                />

                            </label>


                            <label>

                                Açıklama

                                <textarea
                                    rows={4}
                                    value={form.description}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            description:
                                            event
                                                .target
                                                .value,
                                        })
                                    }
                                    placeholder="Görevle ilgili kısa bir açıklama..."
                                />

                            </label>


                            <label>

                                Kategori
                                    <input
                                        list="category-suggestions"
                                        value={form.category}
                                        onChange={(event) =>
                                            setForm({
                                                ...form,
                                                category:
                                                event
                                                    .target
                                                    .value,
                                            })
                                        }
                                        placeholder="Örn. Okul, İş, Kişisel"
                                    />
                                    <datalist id="category-suggestions">
                                        {categories.map((category) => (
                                            <option
                                                value={category}
                                                key={category}
                                            />
                                        ))}
                                    </datalist>

                            </label>


                            <div className="form-grid">

                                <label>

                                    Durum

                                    <select
                                        value={form.status}
                                        onChange={(event) =>
                                            setForm({
                                                ...form,
                                                status:
                                                    event
                                                        .target
                                                        .value as TaskStatus,
                                            })
                                        }
                                    >

                                        <option value="TODO">
                                            Yapılacak
                                        </option>

                                        <option value="IN_PROGRESS">
                                            Devam Ediyor
                                        </option>

                                        <option value="DONE">
                                            Tamamlandı
                                        </option>

                                    </select>

                                </label>


                                <label>

                                    Öncelik

                                    <select
                                        value={form.priority}
                                        onChange={(event) =>
                                            setForm({
                                                ...form,
                                                priority:
                                                    event
                                                        .target
                                                        .value as TaskPriority,
                                            })
                                        }
                                    >

                                        <option value="LOW">
                                            Düşük
                                        </option>

                                        <option value="MEDIUM">
                                            Orta
                                        </option>

                                        <option value="HIGH">
                                            Yüksek
                                        </option>

                                        <option value="CRITICAL">
                                            Kritik
                                        </option>

                                    </select>

                                </label>

                            </div>


                            <label>

                                Bitiş tarihi

                                <input
                                    type="date"
                                    value={form.dueDate}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            dueDate:
                                            event
                                                .target
                                                .value,
                                        })
                                    }
                                />

                            </label>


                            <label>

                                Alt görevler (checklist)

                                <div className="checklist-section">

                                    <div className="checklist-add-row">

                                        <input
                                            value={newChecklistText}
                                            onChange={(event) =>
                                                setNewChecklistText(
                                                    event.target.value,
                                                )
                                            }
                                            onKeyDown={(event) => {
                                                if (event.key === "Enter") {
                                                    event.preventDefault();
                                                    addChecklistItem();
                                                }
                                            }}
                                            placeholder="Örn. Kaynakları topla"
                                        />

                                        <button
                                            type="button"
                                            className="checklist-add-button"
                                            onClick={addChecklistItem}
                                        >
                                            Ekle
                                        </button>

                                    </div>

                                    {form.checklistItems.length > 0 && (

                                        <div className="checklist-items">

                                            {form.checklistItems.map(
                                                (item, index) => (

                                                    <div
                                                        className="checklist-item-row"
                                                        key={index}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={item.done}
                                                            onChange={() =>
                                                                toggleFormChecklistItem(
                                                                    index,
                                                                )
                                                            }
                                                        />

                                                        <span
                                                            className={item.done ? "item-done" : ""}
                                                        >
                                                            {item.text}
                                                        </span>

                                                        <button
                                                            type="button"
                                                            className="checklist-item-remove"
                                                            onClick={() =>
                                                                removeFormChecklistItem(
                                                                    index,
                                                                )
                                                            }
                                                            aria-label="Alt görevi sil"
                                                        >
                                                            ×
                                                        </button>
                                                    </div>

                                                ),
                                            )}

                                        </div>

                                    )}

                                </div>

                            </label>


                            <div className="form-actions">

                                <button
                                    type="button"
                                    className="cancel-button"
                                    onClick={closeForm}
                                >
                                    İptal
                                </button>

                                <button
                                    className="save-button"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Kaydediliyor..."
                                        : editingTaskId
                                            ? "Değişiklikleri Kaydet"
                                            : "Görevi Kaydet"}
                                </button>

                            </div>

                        </form>

                    </div>

                </div>

            )}

        </div>
    );
}

export default BoardPage;