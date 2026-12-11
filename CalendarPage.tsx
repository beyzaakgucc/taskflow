import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ThemeToggle from "../theme/ThemeToggle";
import DeadlineBadges from "../utils/DeadlineBadges";
import { boardLinkLabel, filterMyTasks } from "../utils/taskScope";
import { getCategoryColorClass } from "../utils/categoryColor";
import "./BoardPage.css";
import "./CalendarPage.css";

type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

interface Task {
    id: number;
    title: string;
    description: string;
    category: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
    assignedUserId: number | null;
    assignedUserRole: string | null;
    takenByUserId: number | null;
    takenByUserName: string | null;
}

interface CurrentUser {
    id: number;
    name: string;
}

const API_URL = "http://localhost:8080/api/tasks";

const priorityText: Record<TaskPriority, string> = {
    LOW: "Düşük",
    MEDIUM: "Orta",
    HIGH: "Yüksek",
    CRITICAL: "Kritik",
};

const statusText: Record<TaskStatus, string> = {
    TODO: "Yapılacak",
    IN_PROGRESS: "Devam Ediyor",
    IN_REVIEW: "İncelemede",
    DONE: "Tamamlandı",
};

const weekdayLabels = [
    "Pzt",
    "Sal",
    "Çar",
    "Per",
    "Cum",
    "Cmt",
    "Paz",
];

const monthLabels = [
    "Ocak",
    "Şubat",
    "Mart",
    "Nisan",
    "Mayıs",
    "Haziran",
    "Temmuz",
    "Ağustos",
    "Eylül",
    "Ekim",
    "Kasım",
    "Aralık",
];

// Hücrede en fazla bu kadar görev başlığı görünür, fazlası "+N daha"
const MAX_TASKS_IN_CELL = 2;

const priorityWeight: Record<TaskPriority, number> = {
    CRITICAL: 4,
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1,
};

// Hücrede önce bitmemiş, sonra öncelikli görevler görünsün
function sortForCell(tasks: Task[]): Task[] {
    return [...tasks].sort((a, b) => {
        const aDone = a.status === "DONE" ? 1 : 0;
        const bDone = b.status === "DONE" ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return priorityWeight[b.priority] - priorityWeight[a.priority];
    });
}

function toDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function isSameDay(a: Date, b: Date) {
    return toDateKey(a) === toDateKey(b);
}

interface CalendarCell {
    date: Date;
    inCurrentMonth: boolean;
}

function buildMonthGrid(year: number, month: number): CalendarCell[] {
    const firstOfMonth = new Date(year, month, 1);
    const weekdayOfFirst = (firstOfMonth.getDay() + 6) % 7;

    const gridStart = new Date(year, month, 1 - weekdayOfFirst);

    return Array.from({ length: 42 }, (_, index) => {
        const date = new Date(
            gridStart.getFullYear(),
            gridStart.getMonth(),
            gridStart.getDate() + index,
        );

        return {
            date,
            inCurrentMonth: date.getMonth() === month,
        };
    });
}

function CalendarPage() {
    const navigate = useNavigate();

    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const today = useMemo(() => new Date(), []);

    const [viewDate, setViewDate] = useState(
        () => new Date(today.getFullYear(), today.getMonth(), 1),
    );

    const [selectedDay, setSelectedDay] = useState<Date>(today);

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
                    throw new Error("Görevler alınamadı.");
                }

                const data: Task[] = await response.json();

                // Takvim kişisel: başkalarının görevleri gösterilmez.
                setTasks(filterMyTasks(data));
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Görevler alınamadı.",
                );
            } finally {
                setLoading(false);
            }
        };

        void fetchTasks();
    }, []);

    const tasksByDay = useMemo(() => {
        const map = new Map<string, Task[]>();

        tasks.forEach((task) => {
            if (!task.dueDate) return;

            const key = toDateKey(new Date(task.dueDate));
            const existing = map.get(key) ?? [];

            existing.push(task);
            map.set(key, existing);
        });

        return map;
    }, [tasks]);


    const cells = useMemo(
        () => buildMonthGrid(viewDate.getFullYear(), viewDate.getMonth()),
        [viewDate],
    );

    const goToPreviousMonth = () => {
        setViewDate(
            (current) =>
                new Date(current.getFullYear(), current.getMonth() - 1, 1),
        );
    };

    const goToNextMonth = () => {
        setViewDate(
            (current) =>
                new Date(current.getFullYear(), current.getMonth() + 1, 1),
        );
    };

    const goToToday = () => {
        setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
        setSelectedDay(today);
    };

    const selectedDayTasks = tasksByDay.get(toDateKey(selectedDay)) ?? [];

    return (
        <div className="app">

            <nav className="navbar">

                <Link to="/" className="logo">
                    TaskFlow
                </Link>

                <div className="navbar-links">

                    <Link to="/board" className="nav-link-with-badge">
                        {boardLinkLabel()}
                        <DeadlineBadges tasks={tasks} />
                    </Link>

                    <Link to="/calendar" className="active-nav-link">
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

                    <button className="logout-link" onClick={logout}>
                        Çıkış
                    </button>

                </div>

            </nav>

            <header className="header">
                <div>
                    <span className="page-eyebrow">
                        TAKVİM
                    </span>

                    <h1>
                        Görev Takvimi
                    </h1>

                    <p>
                        Kırmızı günlerde son tarihi olan görevlerin var,
                        yeşil günler tamamen boş.
                    </p>
                </div>
            </header>

            {error && <p className="error-message">{error}</p>}

            {loading ? (
                <p className="loading-text">Takvim yükleniyor...</p>
            ) : (
                <main className="calendar-layout">

                    <section className="calendar-card">

                        <div className="calendar-toolbar">

                            <div className="calendar-month-nav">
                                <button
                                    type="button"
                                    onClick={goToPreviousMonth}
                                    aria-label="Önceki ay"
                                >
                                    ‹
                                </button>

                                <h2>
                                    {monthLabels[viewDate.getMonth()]}{" "}
                                    {viewDate.getFullYear()}
                                </h2>

                                <button
                                    type="button"
                                    onClick={goToNextMonth}
                                    aria-label="Sonraki ay"
                                >
                                    ›
                                </button>
                            </div>

                            <button
                                type="button"
                                className="today-button"
                                onClick={goToToday}
                            >
                                Bugün
                            </button>

                        </div>

                        <div className="calendar-legend">
                            <span>
                                <i className="legend-dot legend-busy" />
                                Dolu gün
                            </span>

                            <span>
                                <i className="legend-dot legend-empty" />
                                Boş gün
                            </span>
                        </div>

                        <div className="calendar-weekdays">
                            {weekdayLabels.map((label) => (
                                <span key={label}>{label}</span>
                            ))}
                        </div>

                        <div className="calendar-grid">
                            {cells.map(({ date, inCurrentMonth }) => {
                                const key = toDateKey(date);
                                const dayTasks = sortForCell(
                                    tasksByDay.get(key) ?? [],
                                );
                                const isBusy = dayTasks.length > 0;
                                const visibleTasks = dayTasks.slice(
                                    0,
                                    MAX_TASKS_IN_CELL,
                                );
                                const hiddenCount =
                                    dayTasks.length - visibleTasks.length;
                                const isToday = isSameDay(date, today);
                                const isSelected = isSameDay(
                                    date,
                                    selectedDay,
                                );

                                return (
                                    <button
                                        type="button"
                                        key={key}
                                        onClick={() => setSelectedDay(date)}
                                        className={[
                                            "calendar-day",
                                            inCurrentMonth
                                                ? isBusy
                                                    ? "day-busy"
                                                    : "day-empty"
                                                : "day-outside",
                                            isToday ? "day-today" : "",
                                            isSelected ? "day-selected" : "",
                                        ]
                                            .filter(Boolean)
                                            .join(" ")}
                                        // Fareyle üzerine gelince tüm görevler
                                        title={
                                            isBusy
                                                ? dayTasks
                                                    .map((task) => `• ${task.title}`)
                                                    .join("\n")
                                                : undefined
                                        }
                                    >
                                        <span className="day-head">
                                            <span className="day-number">
                                                {date.getDate()}
                                            </span>

                                            {isBusy && (
                                                <span className="day-count">
                                                    {dayTasks.length}
                                                </span>
                                            )}
                                        </span>

                                        {isBusy && (
                                            <span className="day-tasks">
                                                {visibleTasks.map((task) => (
                                                    <span
                                                        key={task.id}
                                                        className={`day-task-chip ${task.priority.toLowerCase()}${
                                                            task.status === "DONE"
                                                                ? " done"
                                                                : ""
                                                        }`}
                                                    >
                                                        {task.title}
                                                    </span>
                                                ))}

                                                {hiddenCount > 0 && (
                                                    <span className="day-more">
                                                        +{hiddenCount} daha
                                                    </span>
                                                )}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                    </section>

                    <section className="day-detail-card">

                        <span className="modal-eyebrow">
                            {selectedDay.toLocaleDateString("tr-TR", {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                            })}
                        </span>

                        <h2>
                            {selectedDayTasks.length === 0
                                ? "Bu gün boş"
                                : `${selectedDayTasks.length} görev`}
                        </h2>

                        {selectedDayTasks.length === 0 ? (
                            <div className="empty-state">
                                <span>✓</span>
                                <p>Bu tarihte planlanmış görev yok.</p>
                            </div>
                        ) : (
                            <div className="day-task-list">
                                {selectedDayTasks.map((task) => (
                                    <div
                                        className="day-task-item"
                                        key={task.id}
                                    >
                                        <div className="task-card-top">
                                            <span
                                                className={`priority ${task.priority.toLowerCase()}`}
                                            >
                                                {priorityText[task.priority]}
                                            </span>

                                            <span className="due-date">
                                                {statusText[task.status]}
                                            </span>
                                        </div>

                                        {task.category && (
                                            <span
                                                className={`category-tag ${getCategoryColorClass(task.category)}`}
                                            >
                                                {task.category}
                                            </span>
                                        )}

                                        <h3>{task.title}</h3>

                                        {task.description && (
                                            <p>{task.description}</p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}

                        <Link to="/board" className="calendar-cta-button">
                            Görevlere Git
                            <span>→</span>
                        </Link>

                    </section>

                </main>
            )}

        </div>
    );
}

export default CalendarPage;
