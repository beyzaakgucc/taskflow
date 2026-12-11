import { useTheme } from "./ThemeContext";
import "./ThemeToggle.css";

function ThemeToggle() {
    const { theme, toggleTheme } = useTheme();

    return (
        <button
            type="button"
            className="theme-toggle-button"
            onClick={toggleTheme}
            aria-label={
                theme === "dark"
                    ? "Açık temaya geç"
                    : "Koyu temaya geç"
            }
            title={
                theme === "dark"
                    ? "Açık temaya geç"
                    : "Koyu temaya geç"
            }
        >
            {theme === "dark" ? "☀" : "☾"}
        </button>
    );
}

export default ThemeToggle;
