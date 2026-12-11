import { Link } from "react-router-dom";
import ThemeToggle from "../theme/ThemeToggle";
import "../App.css";

function HomePage() {
    const isLoggedIn = Boolean(sessionStorage.getItem("token"));

    return (
        <div className="home-page">

            <nav className="navbar">
                <Link to="/" className="logo">
                    TaskFlow
                </Link>

                <div className="navbar-links">
                    <ThemeToggle />

                    <Link
                        to={isLoggedIn ? "/board" : "/login"}
                        className="login-glass-button"
                    >
                        {isLoggedIn ? "Görevlerim" : "Giriş Yap"}
                        <span>→</span>
                    </Link>
                </div>
            </nav>

            <main className="hero">

                <div className="hero-glass">

                    <div className="hero-content">
                        <span className="hero-label">
                            Gününü daha düzenli planla
                        </span>

                        <h1>
                            Yapacaklarını planla,
                            <br />
                            ilerlemeni takip et.
                        </h1>

                        <p>
                            TaskFlow ile günlük görevlerini oluştur,
                            önceliklerini belirle ve tamamladığın işleri
                            tek bir yerden takip et.
                        </p>

                        <div className="hero-actions">
                            <Link
                                to={isLoggedIn ? "/board" : "/login"}
                                className="primary-link"
                            >
                                {isLoggedIn
                                    ? "Görevlerime Git"
                                    : "Hemen Başla"}
                            </Link>

                            <Link
                                to={isLoggedIn ? "/board" : "/login"}
                                className="secondary-link"
                            >
                                Görevlerimi Gör
                            </Link>
                        </div>
                    </div>

                    <div className="hero-card">

                        <div className="demo-column">

                            <div className="demo-column-header">
                                <div className="demo-title">
                                    <span className="status-dot status-todo" />
                                    <h3>Yapılacak</h3>
                                </div>

                                <span className="task-count">2</span>
                            </div>

                            <div className="demo-task">

                                <div className="demo-task-top">
                                    <span className="priority-badge high">
                                        Yüksek
                                    </span>

                                    <span className="task-menu">
                                        •••
                                    </span>
                                </div>

                                <strong>
                                    Staj raporunu tamamla
                                </strong>

                                <p>
                                    Haftalık raporun eksik bölümlerini
                                    tamamla.
                                </p>

                                <div className="task-meta">
                                    <span>Okul</span>
                                    <span>Bugün</span>
                                </div>

                            </div>

                            <div className="demo-task">

                                <div className="demo-task-top">
                                    <span className="priority-badge medium">
                                        Orta
                                    </span>

                                    <span className="task-menu">
                                        •••
                                    </span>
                                </div>

                                <strong>
                                    CV'yi güncelle
                                </strong>

                                <p>
                                    Son projeleri ve deneyimleri
                                    CV'ye ekle.
                                </p>

                                <div className="task-meta">
                                    <span>Kariyer</span>
                                    <span>Yarın</span>
                                </div>

                            </div>

                        </div>

                        <div className="demo-column">

                            <div className="demo-column-header">
                                <div className="demo-title">
                                    <span className="status-dot status-progress" />
                                    <h3>Devam Ediyor</h3>
                                </div>

                                <span className="task-count">1</span>
                            </div>

                            <div className="demo-task">

                                <div className="demo-task-top">
                                    <span className="priority-badge medium">
                                        Orta
                                    </span>

                                    <span className="task-menu">
                                        •••
                                    </span>
                                </div>

                                <strong>
                                    Spring Boot çalış
                                </strong>

                                <p>
                                    REST API ve JPA konularını
                                    tekrar et.
                                </p>

                                <div className="task-meta">
                                    <span>Kariyer</span>
                                    <span>2 gün</span>
                                </div>

                            </div>

                        </div>

                    </div>

                </div>

            </main>

        </div>
    );
}

export default HomePage;