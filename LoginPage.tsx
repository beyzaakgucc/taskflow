import { useState } from "react";
import type { SyntheticEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./LoginPage.css";

type AuthResponse = {
    id: number;
    name: string;
    username: string;
    email: string;
    role: "ADMIN" | "USER";
    token: string;
};

function LoginPage() {
    const navigate = useNavigate();

    const [isRegister, setIsRegister] = useState(false);

    const [fullName, setFullName] = useState("");
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (
        event: SyntheticEvent<HTMLFormElement>,
    ) => {
        event.preventDefault();
        setError("");

        if (isRegister) {
            if (!fullName || !username || !email || !password) {
                setError("Lütfen tüm alanları doldurun.");
                return;
            }
        } else {
            if (!username || !password) {
                setError("Kullanıcı adı ve şifreyi girin.");
                return;
            }
        }

        try {
            setLoading(true);

            const endpoint = isRegister
                ? "http://localhost:8080/api/auth/register"
                : "http://localhost:8080/api/auth/login";

            const requestBody = isRegister
                ? {
                    name: fullName,
                    username,
                    email,
                    password,
                }
                : {
                    username,
                    password,
                };

            let response: Response;

            try {
                response = await fetch(endpoint, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(requestBody),
                });
            } catch {
                // fetch sadece sunucuya hiç ulaşılamazsa hata fırlatır
                throw new Error(
                    "Sunucuya bağlanılamadı. Backend'in (8080) çalıştığından emin olun.",
                );
            }

            if (!response.ok) {
                // Backend { message: "..." } formatında açıklama döner
                const body = await response.json().catch(() => null);

                throw new Error(
                    body?.message ||
                        (isRegister
                            ? "Kayıt işlemi başarısız oldu."
                            : "Kullanıcı adı veya şifre hatalı."),
                );
            }

            const user: AuthResponse = await response.json();

            sessionStorage.setItem(
                "currentUser",
                JSON.stringify(user),
            );

            sessionStorage.setItem(
                "token",
                user.token,
            );

            sessionStorage.setItem(
                "currentUserId",
                String(user.id),
            );

            sessionStorage.setItem(
                "currentUserName",
                user.name,
            );

            sessionStorage.setItem(
                "currentUsername",
                user.username,
            );

            sessionStorage.setItem(
                "currentUserEmail",
                user.email,
            );

            sessionStorage.setItem(
                "currentUserRole",
                user.role,
            );

            navigate("/board");

        } catch (err) {
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError("Beklenmeyen bir hata oluştu.");
            }
        } finally {
            setLoading(false);
        }
    };

    const changeMode = () => {
        setIsRegister((current) => !current);

        setFullName("");
        setUsername("");
        setEmail("");
        setPassword("");
        setError("");
    };

    return (
        <div className="login-page">
            <div className="login-card">

                <Link to="/" className="login-logo">
                    TaskFlow
                </Link>

                <h1>
                    {isRegister ? "Kayıt Ol" : "Giriş Yap"}
                </h1>

                <p className="login-description">
                    {isRegister
                        ? "TaskFlow hesabını oluştur ve görevlerini yönetmeye başla."
                        : "Görevlerini yönetmeye devam etmek için hesabına giriş yap."}
                </p>

                <form onSubmit={handleSubmit}>

                    {isRegister && (
                        <label>
                            <input
                                type="text"
                                placeholder="Adınızı ve soyadınızı giriniz"
                                value={fullName}
                                onChange={(event) =>
                                    setFullName(event.target.value)
                                }
                                required
                            />
                        </label>
                    )}

                    <label>
                        <input
                            type="text"
                            placeholder="Kullanıcı adınızı giriniz"
                            value={username}
                            onChange={(event) =>
                                setUsername(event.target.value)
                            }
                            required
                        />
                    </label>

                    {isRegister && (
                        <label>
                            <input
                                type="email"
                                placeholder="ornek@email.com"
                                value={email}
                                onChange={(event) =>
                                    setEmail(event.target.value)
                                }
                                required
                            />
                        </label>
                    )}

                    <label>
                        <input
                            type="password"
                            placeholder="Şifrenizi giriniz"
                            value={password}
                            onChange={(event) =>
                                setPassword(event.target.value)
                            }
                            required
                        />
                    </label>

                    {error && (
                        <p className="login-error">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="login-button"
                        disabled={loading}
                    >
                        {loading
                            ? "Lütfen bekleyin..."
                            : isRegister
                                ? "Kayıt Ol"
                                : "Giriş Yap"}
                    </button>

                </form>

                <div className="register-area">
                    <span>
                        {isRegister
                            ? "Zaten hesabın var mı?"
                            : "Hesabın yok mu?"}
                    </span>

                    <button
                        type="button"
                        className="register-link"
                        onClick={changeMode}
                    >
                        {isRegister ? "Giriş Yap" : "Kayıt Ol"}
                    </button>
                </div>

                <Link to="/" className="back-link">
                    Ana sayfaya dön
                </Link>

            </div>
        </div>
    );
}

export default LoginPage;