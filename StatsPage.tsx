import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ThemeToggle from "../theme/ThemeToggle";
import DeadlineBadges from "../utils/DeadlineBadges";
import { boardLinkLabel, filterMyTasks } from "../utils/taskScope";
import "./BoardPage.css";
import "./StatsPage.css";

type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

interface Task {
    id: number;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
    updatedAt: string;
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

const priorityOrder: TaskPriority[] = [
    "CRITICAL",
    "HIGH",
    "MEDIUM",
    "LOW",
];

const weekdayShort = [
    "Paz",
    "Pzt",
    "Sal",
    "Çar",
    "Per",
    "Cum",
    "Cmt",
];

function toDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function StatsPage() {
    const navigate = useNavigate();

    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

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

                // İstatistikler kişisel: başkalarının görevleri sayılmaz.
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

    const total = tasks.length;

    const todoCount = tasks.filter((t) => t.status === "TODO").length;
    const inProgressCount = tasks.filter(
        (t) => t.status === "IN_PROGRESS" || t.status === "IN_REVIEW",
    ).length;
    const doneCount = tasks.filter((t) => t.status === "DONE").length;

    const completionRate =
        total === 0 ? 0 : Math.round((doneCount / total) * 100);

    const overdueCount = tasks.filter((task) => {
        if (!task.dueDate || task.status === "DONE") return false;

        return new Date(task.dueDate) < new Date();
    }).length;

    const priorityCounts = useMemo(() => {
        const counts: Record<TaskPriority, number> = {
            LOW: 0,
            MEDIUM: 0,
            HIGH: 0,
            CRITICAL: 0,
        };

        tasks.forEach((task) => {
            counts[task.priority] += 1;
        });

        return counts;
    }, [tasks]);


    const weeklyCompletion = useMemo(() => {
        const days = Array.from({ length: 7 }, (_, index) => {
            const date = new Date();
            date.setDate(date.getDate() - (6 - index));

            return {
                date,
                key: toDateKey(date),
                count: 0,
            };
        });

        tasks
            .filter((task) => task.status === "DONE" && task.updatedAt)
            .forEach((task) => {
                const key = toDateKey(new Date(task.updatedAt));
                const day = days.find((d) => d.key === key);

                if (day) day.count += 1;
            });

        return days;
    }, [tasks]);

    const maxWeeklyCount = Math.max(
        1,
        ...weeklyCompletion.map((d) => d.count),
    );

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

                    <Link to="/calendar">
                        Takvim
                    </Link>

                    <Link to="/stats" className="active-nav-link">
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
                        İSTATİSTİK
                    </span>

                    <h1>
                        Görev Özeti
                    </h1>

                    <p>
                        Görevlerinin genel durumuna hızlıca göz at.
                    </p>
                </div>
            </header>

            {error && <p className="error-message">{error}</p>}

            {loading ? (
                <p className="loading-text">İstatistikler yükleniyor...</p>
            ) : total === 0 ? (
                <div className="empty-state stats-empty-state">
                    <span>✓</span>
                    <p>Henüz görev oluşturmadın, istatistik gösterecek bir şey yok.</p>
                </div>
            ) : (
                <main className="stats-layout">

                    <section className="stats-summary">

                        <div className="summary-card">
                            <span className="summary-label">Toplam Görev</span>
                            <strong>{total}</strong>
                        </div>

                        <div className="summary-card">
                            <span className="summary-label">Yapılacak</span>
                            <strong>{todoCount}</strong>
                        </div>

                        <div className="summary-card">
                            <span className="summary-label">Devam Eden</span>
                            <strong>{inProgressCount}</strong>
                        </div>

                        <div className="summary-card accent-card">
                            <span className="summary-label">Tamamlanan</span>
                            <strong>{doneCount}</strong>
                        </div>

                        <div className="summary-card overdue-card">
                            <span className="summary-label">Geciken</span>
                            <strong>{overdueCount}</strong>
                        </div>

                    </section>

                    <section className="stats-grid">

                        <div className="stats-card">

                            <h2>Tamamlanma Oranı</h2>

                            <div className="completion-ring-wrap">
                                <div
                                    className="completion-ring"
                                    style={{
                                        background: `conic-gradient(var(--accent) ${completionRate * 3.6}deg, var(--surface-subtle) 0deg)`,
                                    }}
                                >
                                    <div className="completion-ring-inner">
                                        <strong>%{completionRate}</strong>
                                        <span>tamamlandı</span>
                                    </div>
                                </div>

                                <p className="completion-caption">
                                    {doneCount} / {total} görev tamamlandı
                                </p>
                            </div>

                        </div>

                        <div className="stats-card">

                            <h2>Önceliğe Göre Dağılım</h2>

                            <div className="priority-bars">
                                {priorityOrder.map((priority) => {
                                    const count = priorityCounts[priority];
                                    const percent =
                                        total === 0
                                            ? 0
                                            : Math.round(
                                                (count / total) * 100,
                                            );

                                    return (
                                        <div
                                            className="priority-bar-row"
                                            key={priority}
                                        >
                                            <span
                                                className={`priority ${priority.toLowerCase()}`}
                                            >
                                                {priorityText[priority]}
                                            </span>

                                            <div className="priority-bar-track">
                                                <div
                                                    className={`priority-bar-fill fill-${priority.toLowerCase()}`}
                                                    style={{
                                                        width: `${percent}%`,
                                                    }}
                                                />
                                            </div>

                                            <span className="priority-bar-count">
                                                {count}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>

                        </div>

                        <div className="stats-card stats-card-wide">

                            <h2>Son 7 Günde Tamamlanan Görevler</h2>

                            <div className="weekly-chart">
                                {weeklyCompletion.map((day) => (
                                    <div
                                        className="weekly-bar-col"
                                        key={day.key}
                                    >
                                        <span className="weekly-bar-count">
                                            {day.count > 0 ? day.count : ""}
                                        </span>

                                        <div className="weekly-bar-track">
                                            <div
                                                className="weekly-bar-fill"
                                                style={{
                                                    height: `${(day.count / maxWeeklyCount) * 100}%`,
                                                }}
                                            />
                                        </div>

                                        <span className="weekly-bar-label">
                                            {weekdayShort[day.date.getDay()]}
                                        </span>
                                    </div>
                                ))}
                            </div>

                        </div>

                    </section>

                </main>
            )}

        </div>
    );
}

export default StatsPage;
