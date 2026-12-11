import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
} from "react-router-dom";

import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import BoardPage from "./pages/BoardPage";
import ProfilePage from "./pages/ProfilePage";
import CalendarPage from "./pages/CalendarPage";
import StatsPage from "./pages/StatsPage";
import { ThemeProvider } from "./theme/ThemeContext";

function App() {
    return (
        <ThemeProvider>
            <BrowserRouter>
                <Routes>

                    <Route
                        path="/"
                        element={<HomePage />}
                    />

                    <Route
                        path="/login"
                        element={<LoginPage />}
                    />

                    <Route
                        path="/board"
                        element={<BoardPage />}
                    />

                    <Route
                        path="/calendar"
                        element={<CalendarPage />}
                    />

                    <Route
                        path="/stats"
                        element={<StatsPage />}
                    />

                    <Route
                        path="/profile"
                        element={<ProfilePage />}
                    />

                    <Route
                        path="*"
                        element={<Navigate to="/" replace />}
                    />

                </Routes>
            </BrowserRouter>
        </ThemeProvider>
    );
}

export default App;