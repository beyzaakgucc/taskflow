import { useState } from "react";
import type { SyntheticEvent } from "react";
import {
    Link,
    Navigate,
    useNavigate,
} from "react-router-dom";

import ThemeToggle from "../theme/ThemeToggle";
import { boardLinkLabel } from "../utils/taskScope";
import "./ProfilePage.css";

type CurrentUser = {
    id: number;
    name: string;
    username: string;
    email: string;
    role?: string;
};

const API_URL = "http://localhost:8080/api/users/me";

const SESSION_KEYS = [
    "currentUser",
    "token",
    "currentUserId",
    "currentUserName",
    "currentUsername",
    "currentUserEmail",
    "currentUserRole",
];

function readStoredUser(): CurrentUser | null {
    const storedUser =
        sessionStorage.getItem("currentUser");

    if (!storedUser) return null;

    try {
        return JSON.parse(storedUser) as CurrentUser;
    } catch {
        return null;
    }
}

const emptyForm = {
    name: "",
    username: "",
    email: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
};

function ProfilePage() {
    const navigate = useNavigate();

    const [currentUser, setCurrentUser] =
        useState<CurrentUser | null>(readStoredUser);

    const [isEditing, setIsEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [form, setForm] = useState(emptyForm);

    if (!currentUser) {
        return (
            <Navigate
                to="/login"
                replace
            />
        );
    }

    const initials = currentUser.name
        .split(" ")
        .filter(Boolean)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    function handleLogout() {
        SESSION_KEYS.forEach((key) =>
            sessionStorage.removeItem(key),
        );

        navigate("/login");
    }

    const startEditing = () => {
        setForm({
            ...emptyForm,
            name: currentUser.name,
            username: currentUser.username,
            email: currentUser.email,
        });
        setError("");
        setSuccess("");
        setIsEditing(true);
    };

    const cancelEditing = () => {
        setIsEditing(false);
        setError("");
        setForm(emptyForm);
    };

    const saveProfile = async (
        event: SyntheticEvent<HTMLFormElement>,
    ) => {
        event.preventDefault();

        const token = sessionStorage.getItem("token");

        if (!token) {
            navigate("/login");
            return;
        }

        if (form.newPassword && form.newPassword !== form.confirmPassword) {
            setError("Yeni şifreler eşleşmiyor.");
            return;
        }

        if (form.newPassword && !form.currentPassword) {
            setError("Şifreyi değiştirmek için mevcut şifreni gir.");
            return;
        }

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const response = await fetch(API_URL, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    name: form.name.trim(),
                    username: form.username.trim(),
                    email: form.email.trim(),
                    currentPassword: form.currentPassword || null,
                    newPassword: form.newPassword || null,
                }),
            });

            if (response.status === 401) {
                handleLogout();
                return;
            }

            const body = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(
                    body?.message ?? "Profil güncellenemedi.",
                );
            }

            // Kullanıcı adı değişmiş olabilir: sunucunun verdiği yeni
            // token'ı ve güncel bilgileri oturuma yaz.
            sessionStorage.setItem("currentUser", JSON.stringify(body));
            sessionStorage.setItem("token", body.token);
            sessionStorage.setItem("currentUserId", String(body.id));
            sessionStorage.setItem("currentUserName", body.name);
            sessionStorage.setItem("currentUsername", body.username);
            sessionStorage.setItem("currentUserEmail", body.email);
            sessionStorage.setItem("currentUserRole", body.role);

            setCurrentUser(body as CurrentUser);
            setIsEditing(false);
            setForm(emptyForm);
            setSuccess("Profil bilgilerin güncellendi.");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Profil güncellenemedi.",
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="profile-page">

            <nav className="profile-navbar">

                <Link
                    to="/"
                    className="profile-logo"
                >
                    TaskFlow
                </Link>

                <div className="profile-nav-links">

                    <Link to="/board">
                        {boardLinkLabel()}
                    </Link>

                    <Link to="/calendar">
                        Takvim
                    </Link>

                    <Link to="/stats">
                        İstatistik
                    </Link>

                    <Link
                        to="/profile"
                        className="active-profile-link"
                    >
                        Profil
                    </Link>

                    <ThemeToggle />

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="profile-logout"
                    >
                        Çıkış
                    </button>

                </div>

            </nav>


            <main className="profile-container">

                <div className="profile-heading">
                    <span>
                        HESABIM
                    </span>

                    <h1>
                        Profil
                    </h1>

                    <p>
                        Hesap bilgilerini buradan
                        görüntüleyebilir ve düzenleyebilirsin.
                    </p>
                </div>


                <section className="profile-card">

                    <div className="profile-avatar">
                        {initials}
                    </div>

                    <div className="profile-main-info">

                        <span className="profile-label">
                            {currentUser.role === "ADMIN"
                                ? "TaskFlow yönetici hesabı"
                                : "TaskFlow hesabı"}
                        </span>

                        <h2>
                            {currentUser.name}
                        </h2>

                        <p>
                            @{currentUser.username}
                        </p>

                    </div>

                </section>


                <section className="profile-details">

                    <div className="profile-section-header">

                        <div>
                            <span>
                                KİŞİSEL BİLGİLER
                            </span>

                            <h2>
                                Hesap Bilgileri
                            </h2>
                        </div>

                        {!isEditing && (
                            <button
                                type="button"
                                className="profile-edit-button"
                                onClick={startEditing}
                            >
                                Profili Düzenle
                            </button>
                        )}

                    </div>

                    {success && (
                        <p className="profile-success">
                            {success}
                        </p>
                    )}

                    {isEditing ? (

                        <form
                            className="profile-edit-form"
                            onSubmit={saveProfile}
                        >

                            {error && (
                                <p className="profile-error">
                                    {error}
                                </p>
                            )}

                            <div className="profile-form-grid">

                                <label>
                                    Ad Soyad
                                    <input
                                        value={form.name}
                                        onChange={(e) =>
                                            setForm({ ...form, name: e.target.value })
                                        }
                                        required
                                    />
                                </label>

                                <label>
                                    Kullanıcı Adı
                                    <input
                                        value={form.username}
                                        onChange={(e) =>
                                            setForm({ ...form, username: e.target.value })
                                        }
                                        required
                                    />
                                </label>

                                <label className="profile-form-wide">
                                    E-posta
                                    <input
                                        type="email"
                                        value={form.email}
                                        onChange={(e) =>
                                            setForm({ ...form, email: e.target.value })
                                        }
                                        required
                                    />
                                </label>

                            </div>

                            <div className="profile-password-block">

                                <span className="detail-label">
                                    Şifre değiştir (isteğe bağlı)
                                </span>

                                <div className="profile-form-grid">

                                    <label className="profile-form-wide">
                                        Mevcut şifre
                                        <input
                                            type="password"
                                            autoComplete="current-password"
                                            value={form.currentPassword}
                                            onChange={(e) =>
                                                setForm({ ...form, currentPassword: e.target.value })
                                            }
                                        />
                                    </label>

                                    <label>
                                        Yeni şifre
                                        <input
                                            type="password"
                                            autoComplete="new-password"
                                            minLength={4}
                                            value={form.newPassword}
                                            onChange={(e) =>
                                                setForm({ ...form, newPassword: e.target.value })
                                            }
                                        />
                                    </label>

                                    <label>
                                        Yeni şifre (tekrar)
                                        <input
                                            type="password"
                                            autoComplete="new-password"
                                            value={form.confirmPassword}
                                            onChange={(e) =>
                                                setForm({ ...form, confirmPassword: e.target.value })
                                            }
                                        />
                                    </label>

                                </div>

                            </div>

                            <div className="profile-form-actions">

                                <button
                                    type="button"
                                    className="profile-cancel-button"
                                    onClick={cancelEditing}
                                >
                                    İptal
                                </button>

                                <button
                                    type="submit"
                                    className="profile-save-button"
                                    disabled={saving}
                                >
                                    {saving ? "Kaydediliyor..." : "Kaydet"}
                                </button>

                            </div>

                        </form>

                    ) : (

                        <div className="profile-detail-grid">

                            <div className="profile-detail-card">

                                <span className="detail-label">
                                    Ad Soyad
                                </span>

                                <strong>
                                    {currentUser.name}
                                </strong>

                            </div>


                            <div className="profile-detail-card">

                                <span className="detail-label">
                                    Kullanıcı Adı
                                </span>

                                <strong>
                                    @{currentUser.username}
                                </strong>

                            </div>


                            <div className="profile-detail-card profile-email-card">

                                <span className="detail-label">
                                    E-posta
                                </span>

                                <strong>
                                    {currentUser.email}
                                </strong>

                            </div>

                        </div>

                    )}

                </section>


                <section className="profile-shortcuts">

                    <div className="shortcut-content">

                        <span>
                            GÖREV YÖNETİMİ
                        </span>

                        <h2>
                            Planına devam et
                        </h2>

                        <p>
                            {currentUser.role === "ADMIN"
                                ? "Yeni görev oluştur, görevleri düzenle ve kimin hangi görevi aldığını takip et."
                                : "Günlük görevlerini görüntüle ve ilerlemeni takip et."}
                        </p>

                    </div>

                    <Link
                        to="/board"
                        className="profile-board-button"
                    >
                        {currentUser.role === "ADMIN"
                            ? "Görev Yönetimine Git"
                            : "Görevlerime Git"}
                        <span>→</span>
                    </Link>
                    <Link
                        to="/calendar"
                        className="profile-board-button"
                    >
                        Takvime Git
                        <span>→</span>
                    </Link>

                </section>

            </main>

        </div>
    );
}

export default ProfilePage;
