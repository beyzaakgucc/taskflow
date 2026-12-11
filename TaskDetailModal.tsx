import { useEffect, useState } from "react";
import type { SyntheticEvent } from "react";
import { fullDateTime, relativeTime } from "../utils/relativeTime";
import type { ToastType } from "./Toast";
import "./TaskDetailModal.css";

const API_URL = "http://localhost:8080/api/tasks";

type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface DetailTask {
    id: number;
    title: string;
    description: string;
    category: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
    checklistItems: { text: string; done: boolean }[];
    assignedUserName: string | null;
    assignedUserRole: string | null;
    takenByUserName: string | null;
    createdAt?: string;
    updatedAt?: string;
}

interface Activity {
    id: number;
    message: string;
    userName: string;
    createdAt: string;
}

interface Comment {
    id: number;
    content: string;
    authorId: number;
    authorName: string;
    createdAt: string;
    canDelete: boolean;
}

const statusText: Record<TaskStatus, string> = {
    TODO: "Yapılacak",
    IN_PROGRESS: "Devam Ediyor",
    IN_REVIEW: "Devam Ediyor",
    DONE: "Tamamlandı",
};

const priorityText: Record<TaskPriority, string> = {
    LOW: "Düşük",
    MEDIUM: "Orta",
    HIGH: "Yüksek",
    CRITICAL: "Kritik",
};

interface Props {
    task: DetailTask;
    token: string;
    canModify: boolean;
    isAdmin: boolean;
    onClose: () => void;
    onEdit: () => void;
    onToggleChecklist: (index: number) => void;
    onToast: (message: string, type?: ToastType) => void;
}

function TaskDetailModal({
    task,
    token,
    canModify,
    isAdmin,
    onClose,
    onEdit,
    onToggleChecklist,
    onToast,
}: Props) {
    const [tab, setTab] = useState<"comments" | "activity">("comments");

    const [comments, setComments] = useState<Comment[]>([]);
    const [activities, setActivities] = useState<Activity[]>([]);
    const [loadingComments, setLoadingComments] = useState(true);
    const [loadingActivities, setLoadingActivities] = useState(true);

    const [newComment, setNewComment] = useState("");
    const [sending, setSending] = useState(false);

    const authHeader = { Authorization: `Bearer ${token}` };

    // Görev her değiştiğinde (durum, alt görev, düzenleme) geçmişi yenile
    const changeKey = `${task.updatedAt}|${task.status}|${task.checklistItems
        .map((item) => (item.done ? 1 : 0))
        .join("")}`;

    useEffect(() => {
        let cancelled = false;

        fetch(`${API_URL}/${task.id}/activities`, { headers: authHeader })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json() as Promise<Activity[]>;
            })
            .then((data) => {
                if (!cancelled) setActivities(data);
            })
            .catch(() => {
                if (!cancelled) onToast("Görev geçmişi alınamadı.", "error");
            })
            .finally(() => {
                if (!cancelled) setLoadingActivities(false);
            });

        // Pencere kapanırsa geç gelen cevabı yok say
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [task.id, changeKey]);

    useEffect(() => {
        let cancelled = false;

        fetch(`${API_URL}/${task.id}/comments`, { headers: authHeader })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json() as Promise<Comment[]>;
            })
            .then((data) => {
                if (!cancelled) setComments(data);
            })
            .catch(() => {
                if (!cancelled) onToast("Yorumlar alınamadı.", "error");
            })
            .finally(() => {
                if (!cancelled) setLoadingComments(false);
            });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [task.id]);

    const sendComment = async (event?: SyntheticEvent) => {
        event?.preventDefault();

        const content = newComment.trim();
        if (!content || sending) return;

        setSending(true);

        try {
            const response = await fetch(`${API_URL}/${task.id}/comments`, {
                method: "POST",
                headers: {
                    ...authHeader,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ content }),
            });

            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? "Yorum gönderilemedi.");
            }

            const saved: Comment = await response.json();
            setComments((current) => [...current, saved]);
            setNewComment("");
            onToast("Yorum eklendi.");
        } catch (err) {
            onToast(
                err instanceof Error ? err.message : "Yorum gönderilemedi.",
                "error",
            );
        } finally {
            setSending(false);
        }
    };

    const deleteComment = async (commentId: number) => {
        if (!window.confirm("Bu yorumu silmek istediğine emin misin?")) return;

        try {
            const response = await fetch(
                `${API_URL}/${task.id}/comments/${commentId}`,
                { method: "DELETE", headers: authHeader },
            );

            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? "Yorum silinemedi.");
            }

            setComments((current) => current.filter((c) => c.id !== commentId));
            onToast("Yorum silindi.");
        } catch (err) {
            onToast(
                err instanceof Error ? err.message : "Yorum silinemedi.",
                "error",
            );
        }
    };

    const doneCount = task.checklistItems.filter((item) => item.done).length;
    const isShared = task.assignedUserRole === "ADMIN";

    return (
        <div
            className="modal-overlay"
            // Pencerenin dışına tıklayınca kapat
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                className="modal detail-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="detail-title"
            >
                <div className="modal-header">
                    <div>
                        <span className="modal-eyebrow">GÖREV #{task.id}</span>
                        <h2 id="detail-title">{task.title}</h2>
                    </div>

                    <button
                        type="button"
                        className="close-button"
                        onClick={onClose}
                        aria-label="Kapat"
                    >
                        ×
                    </button>
                </div>

                <div className="detail-meta">
                    <span className={`priority ${task.priority.toLowerCase()}`}>
                        {priorityText[task.priority]}
                    </span>
                    <span className={`detail-status ${task.status.toLowerCase()}`}>
                        {statusText[task.status]}
                    </span>
                    {task.category && (
                        <span className="detail-chip">{task.category}</span>
                    )}
                    {task.dueDate && (
                        <span className="detail-chip">
                            📅{" "}
                            {new Date(task.dueDate).toLocaleDateString("tr-TR", {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                            })}
                        </span>
                    )}
                </div>

                <dl className="detail-facts">
                    <div>
                        <dt>{isShared ? "Üstlenen" : "Sahibi"}</dt>
                        <dd>
                            {isShared
                                ? task.takenByUserName ?? "Henüz kimse almadı"
                                : task.assignedUserName ?? "Atanmamış"}
                        </dd>
                    </div>
                    {task.createdAt && (
                        <div>
                            <dt>Oluşturuldu</dt>
                            <dd title={fullDateTime(task.createdAt)}>
                                {relativeTime(task.createdAt)}
                            </dd>
                        </div>
                    )}
                    {task.updatedAt && (
                        <div>
                            <dt>Son güncelleme</dt>
                            <dd title={fullDateTime(task.updatedAt)}>
                                {relativeTime(task.updatedAt)}
                            </dd>
                        </div>
                    )}
                </dl>

                <section className="detail-section">
                    <h3>Açıklama</h3>
                    <p className={task.description ? "" : "detail-muted"}>
                        {task.description || "Açıklama eklenmemiş."}
                    </p>
                </section>

                {task.checklistItems.length > 0 && (
                    <section className="detail-section">
                        <h3>
                            Alt görevler{" "}
                            <span className="detail-count">
                                {doneCount}/{task.checklistItems.length}
                            </span>
                        </h3>

                        <div className="detail-progress">
                            <div
                                style={{
                                    width: `${(doneCount / task.checklistItems.length) * 100}%`,
                                }}
                            />
                        </div>

                        <ul className="detail-checklist">
                            {task.checklistItems.map((item, index) => (
                                <li key={index} className={item.done ? "done" : ""}>
                                    <label>
                                        <input
                                            type="checkbox"
                                            checked={item.done}
                                            disabled={!canModify}
                                            onChange={() => onToggleChecklist(index)}
                                        />
                                        <span>{item.text}</span>
                                    </label>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <div className="detail-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "comments"}
                        className={tab === "comments" ? "active" : ""}
                        onClick={() => setTab("comments")}
                    >
                        Yorumlar <span className="detail-count">{comments.length}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "activity"}
                        className={tab === "activity" ? "active" : ""}
                        onClick={() => setTab("activity")}
                    >
                        Geçmiş <span className="detail-count">{activities.length}</span>
                    </button>
                </div>

                {tab === "comments" ? (
                    <section className="detail-comments">
                        {loadingComments ? (
                            <p className="detail-muted">Yorumlar yükleniyor...</p>
                        ) : comments.length === 0 ? (
                            <p className="detail-muted">
                                Henüz yorum yok. İlk yorumu sen yaz.
                            </p>
                        ) : (
                            <ul className="comment-list">
                                {comments.map((comment) => (
                                    <li key={comment.id} className="comment">
                                        <span className="user-avatar">
                                            {comment.authorName.charAt(0).toUpperCase()}
                                        </span>
                                        <div className="comment-body">
                                            <div className="comment-head">
                                                <strong>{comment.authorName}</strong>
                                                <span title={fullDateTime(comment.createdAt)}>
                                                    {relativeTime(comment.createdAt)}
                                                </span>
                                                {comment.canDelete && (
                                                    <button
                                                        type="button"
                                                        className="comment-delete"
                                                        onClick={() => void deleteComment(comment.id)}
                                                    >
                                                        Sil
                                                    </button>
                                                )}
                                            </div>
                                            <p>{comment.content}</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}

                        <form className="comment-form" onSubmit={sendComment}>
                            <textarea
                                rows={2}
                                maxLength={1000}
                                value={newComment}
                                placeholder="Yorum yaz... (Ctrl + Enter ile gönder)"
                                onChange={(event) => setNewComment(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                                        void sendComment(event);
                                    }
                                }}
                            />
                            <button
                                className="save-button"
                                disabled={sending || !newComment.trim()}
                            >
                                {sending ? "Gönderiliyor..." : "Gönder"}
                            </button>
                        </form>
                    </section>
                ) : (
                    <section>
                        {loadingActivities ? (
                            <p className="detail-muted">Geçmiş yükleniyor...</p>
                        ) : activities.length === 0 ? (
                            <p className="detail-muted">
                                Bu görev için henüz kayıt yok.
                            </p>
                        ) : (
                            <ol className="activity-list">
                                {activities.map((activity) => (
                                    <li key={activity.id}>
                                        <span className="activity-dot" />
                                        <div>
                                            <p>
                                                <strong>{activity.userName}</strong>{" "}
                                                {activity.message.charAt(0).toLocaleLowerCase("tr") +
                                                    activity.message.slice(1)}
                                            </p>
                                            <span title={fullDateTime(activity.createdAt)}>
                                                {relativeTime(activity.createdAt)}
                                            </span>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </section>
                )}

                {isAdmin && (
                    <div className="form-actions">
                        <button type="button" className="cancel-button" onClick={onClose}>
                            Kapat
                        </button>
                        <button type="button" className="save-button" onClick={onEdit}>
                            Düzenle
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default TaskDetailModal;
