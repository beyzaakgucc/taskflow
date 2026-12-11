import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

// Oturum bilgileri artık sessionStorage'da tutuluyor (tarayıcı/sekme
// kapanınca silinir). Eski sürümden localStorage'da kalmış giriş
// bilgilerini temizle ki uygulama açılışta girişli başlamasın.
[
    "currentUser",
    "token",
    "currentUserId",
    "currentUserName",
    "currentUsername",
    "currentUserEmail",
    "currentUserRole",
].forEach((key) => localStorage.removeItem(key));

createRoot(
    document.getElementById("root")!,
).render(
    <StrictMode>
        <App />
    </StrictMode>,
);