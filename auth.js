import {
    account,
    ID,
    showMessage,
    initTheme
} from "./app.js";

initTheme();

function getValue(id) {
    return document.getElementById(id)?.value.trim() || "";
}

function setBusy(form, busy) {
    const button = form.querySelector('button[type="submit"]');

    if (button) button.disabled = busy;
}

async function sendVerification() {
    await account.createVerification({
        url: new URL(
            "verify_email_complete.html",
            window.location.href
        ).href
    });
}

// Registrierung
const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async event => {
        event.preventDefault();

        const name = getValue("name");
        const email = getValue("email");
        const password = document.getElementById("password").value;
        const confirm = document.getElementById("confirmPassword").value;

        if (password !== confirm) {
            showMessage("Die Passwörter stimmen nicht überein.");
            return;
        }

        setBusy(registerForm, true);

        try {
            await account.create({
                userId: ID.unique(),
                email,
                password,
                name
            });

            await account.createEmailPasswordSession({
                email,
                password
            });

            try {
                await sendVerification();
                showMessage(
                    "Konto erstellt. Bitte bestätige deine E-Mail-Adresse.",
                    "success"
                );
            } catch {
                showMessage(
                    "Konto erstellt. Du kannst die Bestätigung in den Sicherheitseinstellungen erneut senden.",
                    "success"
                );
            }

            setTimeout(() => {
                window.location.href = "home.html";
            }, 1800);

        } catch (error) {
            showMessage(error.message);
        } finally {
            setBusy(registerForm, false);
        }
    });
}

// Anmeldung
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        setBusy(loginForm, true);

        try {
            await account.createEmailPasswordSession({
                email: getValue("email"),
                password: document.getElementById("password").value
            });

            window.location.replace("home.html");

        } catch (error) {
            showMessage(error.message);
            setBusy(loginForm, false);
        }
    });
}

// Passwort vergessen
const forgotForm = document.getElementById("forgotForm");
const resetForm = document.getElementById("resetForm");

if (forgotForm && resetForm) {
    const params = new URLSearchParams(window.location.search);
    const userId = params.get("userId");
    const secret = params.get("secret");

    if (userId && secret) {
        forgotForm.hidden = true;
        resetForm.hidden = false;

        document.getElementById("description").textContent =
            "Lege dein neues Passwort fest.";
    }

    forgotForm.addEventListener("submit", async event => {
        event.preventDefault();
        setBusy(forgotForm, true);

        try {
            await account.createRecovery({
                email: getValue("email"),
                url: new URL("forgot.html", window.location.href).href
            });

            showMessage(
                "Wenn die Adresse zu einem Konto gehört, erhältst du eine E-Mail.",
                "success"
            );

        } catch (error) {
            showMessage(error.message);
        } finally {
            setBusy(forgotForm, false);
        }
    });

    resetForm.addEventListener("submit", async event => {
        event.preventDefault();

        const password = document.getElementById("newPassword").value;
        const confirm = document.getElementById("confirmPassword").value;

        if (password !== confirm) {
            showMessage("Die Passwörter stimmen nicht überein.");
            return;
        }

        setBusy(resetForm, true);

        try {
            await account.updateRecovery({
                userId,
                secret,
                password
            });

            window.history.replaceState(
                {},
                "",
                window.location.pathname
            );

            resetForm.hidden = true;

            showMessage(
                "Passwort geändert. Du kannst dich jetzt anmelden.",
                "success"
            );

        } catch (error) {
            showMessage(error.message);
        } finally {
            setBusy(resetForm, false);
        }
    });
}

// E-Mail-Verifizierung
if (
    window.location.pathname.endsWith(
        "/verify_email_complete.html"
    )
) {
    const params = new URLSearchParams(window.location.search);

    const userId = params.get("userId");
    const secret = params.get("secret");

    const text = document.getElementById("verificationText");

    if (!userId || !secret) {
        text.textContent = "Der Bestätigungslink ist unvollständig.";
    } else {
        try {
            await account.updateVerification({
                userId,
                secret
            });

            window.history.replaceState(
                {},
                "",
                window.location.pathname
            );

            text.textContent = "Deine E-Mail-Adresse wurde bestätigt.";

            showMessage(
                "E-Mail erfolgreich verifiziert.",
                "success"
            );

        } catch (error) {
            text.textContent = "Die Bestätigung ist fehlgeschlagen.";
            showMessage(error.message);
        }
    }
}
