import {
    Client,
    Account,
    Avatars,
    ID,
    OAuthProvider
} from "https://cdn.jsdelivr.net/npm/appwrite@21.5.0/+esm";

import {
    PROJECT_ENDPOINT,
    PROJECT_ID
} from "./config.js";

const client = new Client()
    .setEndpoint(PROJECT_ENDPOINT)
    .setProject(PROJECT_ID);

export const account = new Account(client);
export { ID };

export function showMessage(text, type = "error") {
    const element = document.getElementById("message");

    if (!element) return;

    element.textContent = text;
    element.className = `message ${type}`;
}

export function initTheme() {
    const saved = localStorage.getItem("fludunt-theme") || "system";

    function applyTheme(theme) {
        if (theme === "system") {
            document.documentElement.removeAttribute("data-theme");
        } else {
            document.documentElement.dataset.theme = theme;
        }
    }

    applyTheme(saved);

    document.querySelectorAll(".theme-select").forEach(select => {
        select.value = saved;

        select.addEventListener("change", () => {
            const theme = select.value;

            localStorage.setItem("fludunt-theme", theme);
            applyTheme(theme);
        });
    });
}

export async function getCurrentUser() {
    try {
        return await account.get();
    } catch {
        return null;
    }
}

export async function requireAuth() {
    const user = await getCurrentUser();

    if (!user) {
        window.location.replace("login.html");
        return null;
    }

    return user;
}

export async function logout() {
    try {
        await account.deleteSession({
            sessionId: "current"
        });

        window.location.replace("login.html");
    } catch (error) {
        showMessage(error.message);
    }
}

initTheme();

const logoutButton = document.getElementById("logoutBtn");

if (logoutButton) {
    logoutButton.addEventListener("click", logout);
}

if (window.location.pathname.endsWith("/home.html")) {
    const user = await requireAuth();

    if (user) {
        document.getElementById("username").textContent =
            user.name || "Willkommen";

        document.getElementById("userEmail").textContent =
            user.email;

        document.getElementById("verificationStatus").textContent =
            user.emailVerification
                ? "E-Mail-Adresse bestätigt"
                : "E-Mail-Adresse noch nicht bestätigt";
    }
}
