import {
    account,
    requireAuth,
    showMessage,
    logout,
    initTheme
} from "./app.js";

initTheme();

const user = await requireAuth();

if (user) {
    const nameForm = document.getElementById("nameForm");

    if (nameForm) {
        document.getElementById("displayName").value = user.name || "";

        nameForm.addEventListener("submit", async event => {
            event.preventDefault();

            try {
                await account.updateName({
                    name: document.getElementById("displayName").value.trim()
                });

                showMessage("Name gespeichert.", "success");

            } catch (error) {
                showMessage(error.message);
            }
        });
    }

    const emailStatus = document.getElementById("emailStatus");

    if (emailStatus) {
        emailStatus.textContent = user.emailVerification
            ? "Deine E-Mail-Adresse ist bestätigt."
            : "Deine E-Mail-Adresse ist noch nicht bestätigt.";
    }

    const verifyBtn = document.getElementById("verifyBtn");

    if (verifyBtn) {
        verifyBtn.disabled = user.emailVerification;

        verifyBtn.addEventListener("click", async () => {
            try {
                await account.createVerification({
                    url: new URL(
                        "verify_email_complete.html",
                        window.location.href
                    ).href
                });

                showMessage(
                    "Bestätigungs-E-Mail wurde gesendet.",
                    "success"
                );

            } catch (error) {
                showMessage(error.message);
            }
        });
    }

    const emailForm = document.getElementById("emailForm");

    if (emailForm) {
        emailForm.addEventListener("submit", async event => {
            event.preventDefault();

            try {
                await account.updateEmail({
                    email: document.getElementById("newEmail").value.trim(),
                    password: document.getElementById("emailPassword").value
                });

                emailForm.reset();

                showMessage(
                    "E-Mail-Adresse geändert. Prüfe gegebenenfalls die Verifizierung.",
                    "success"
                );

            } catch (error) {
                showMessage(error.message);
            }
        });
    }

    const passwordForm = document.getElementById("passwordForm");

    if (passwordForm) {
        passwordForm.addEventListener("submit", async event => {
            event.preventDefault();

            try {
                await account.updatePassword({
                    password: document.getElementById("newPassword").value,
                    oldPassword: document.getElementById("oldPassword").value
                });

                passwordForm.reset();

                showMessage(
                    "Passwort erfolgreich geändert.",
                    "success"
                );

            } catch (error) {
                showMessage(error.message);
            }
        });
    }

    const logoutOthersBtn = document.getElementById("logoutOthersBtn");

    if (logoutOthersBtn) {
        logoutOthersBtn.addEventListener("click", async () => {
            try {
                await account.deleteSessions();

                showMessage(
                    "Die Sitzungen wurden beendet. Melde dich gegebenenfalls erneut an.",
                    "success"
                );

            } catch (error) {
                showMessage(error.message);
            }
        });
    }

    const logoutBtn = document.getElementById("logoutBtn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", logout);
    }
}
