import {
    account,
    ID,
    showMessage,
    initTheme,
    OAuthProvider,
    loginWithProvider
} from "./app.js";

// Design initialisieren
initTheme();


// =====================================
// HILFSFUNKTIONEN
// =====================================

function getValue(id) {
    return document.getElementById(id)?.value.trim() || "";
}

function getPassword(id) {
    return document.getElementById(id)?.value || "";
}

function setBusy(form, busy) {
    const button = form.querySelector('button[type="submit"]');

    if (button) {
        button.disabled = busy;
    }
}

function redirect(page) {
    window.location.replace(page);
}

function getPageURL(page) {
    return new URL(page, window.location.href).href;
}


// =====================================
// PASSWORT ANZEIGEN
// =====================================

const showPasswordCheckbox =
    document.getElementById("showPassword");

if (showPasswordCheckbox) {
    showPasswordCheckbox.addEventListener("change", () => {
        const passwordInput =
            document.getElementById("password");

        if (passwordInput) {
            passwordInput.type =
                showPasswordCheckbox.checked
                    ? "text"
                    : "password";
        }
    });
}


// =====================================
// E-MAIL-VERIFIZIERUNG SENDEN
// =====================================

async function sendVerification() {
    return await account.createVerification({
        url: getPageURL("verify_email_complete.html")
    });
}


// =====================================
// REGISTRIERUNG
// =====================================

const registerForm =
    document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async event => {
        event.preventDefault();

        const name = getValue("name");
        const email = getValue("email");

        const password = getPassword("password");
        const confirmPassword =
            getPassword("confirmPassword");

        if (!name || !email || !password) {
            showMessage("Bitte fülle alle Felder aus.");
            return;
        }

        if (password.length < 8) {
            showMessage(
                "Das Passwort muss mindestens 8 Zeichen haben."
            );
            return;
        }

        if (password !== confirmPassword) {
            showMessage(
                "Die Passwörter stimmen nicht überein."
            );
            return;
        }

        setBusy(registerForm, true);

        try {
            // Konto erstellen
            await account.create({
                userId: ID.unique(),
                email,
                password,
                name
            });

            // Direkt anmelden
            await account.createEmailPasswordSession({
                email,
                password
            });

            // Bestätigung senden
            try {
                await sendVerification();

                showMessage(
                    "Konto erstellt! Bitte bestätige deine E-Mail-Adresse.",
                    "success"
                );

            } catch (verificationError) {
                console.warn(
                    "Verifizierung konnte nicht gesendet werden:",
                    verificationError
                );

                showMessage(
                    "Konto erstellt. Die Bestätigung kannst du später erneut senden.",
                    "success"
                );
            }

            setTimeout(() => {
                redirect("home.html");
            }, 1800);

        } catch (error) {
            showMessage(error.message);

        } finally {
            setBusy(registerForm, false);
        }
    });
}


// =====================================
// E-MAIL-/PASSWORT-ANMELDUNG
// =====================================

const loginForm =
    document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        const email = getValue("email");
        const password = getPassword("password");

        if (!email || !password) {
            showMessage(
                "Bitte E-Mail und Passwort eingeben."
            );
            return;
        }

        setBusy(loginForm, true);

        try {
            await account.createEmailPasswordSession({
                email,
                password
            });

            redirect("home.html");

        } catch (error) {
            showMessage(error.message);
            setBusy(loginForm, false);
        }
    });
}


// =====================================
// GOOGLE-ANMELDUNG
// =====================================

const googleLogin =
    document.getElementById("googleLogin");

if (googleLogin) {
    googleLogin.addEventListener("click", async () => {
        googleLogin.disabled = true;

        try {
            await loginWithProvider(
                OAuthProvider.Google
            );

        } catch (error) {
            showMessage(error.message);
            googleLogin.disabled = false;
        }
    });
}


// =====================================
// GITHUB-ANMELDUNG
// =====================================

const githubLogin =
    document.getElementById("githubLogin");

if (githubLogin) {
    githubLogin.addEventListener("click", async () => {
        githubLogin.disabled = true;

        try {
            await loginWithProvider(
                OAuthProvider.Github
            );

        } catch (error) {
            showMessage(error.message);
            githubLogin.disabled = false;
        }
    });
}


// =====================================
// PASSKEY-ANMELDUNG
// =====================================

const passkeyLogin =
    document.getElementById("passkeyLogin");

if (passkeyLogin) {
    passkeyLogin.addEventListener("click", async () => {
        passkeyLogin.disabled = true;

        try {
            if (
                !window.PublicKeyCredential ||
                !PublicKeyCredential.parseRequestOptionsFromJSON
            ) {
                throw new Error(
                    "Dein Browser unterstützt diese Passkey-Anmeldung nicht."
                );
            }

            // Challenge von Appwrite anfordern
            const challenge =
                await account.createPasskeyToken();

            // Passkey auswählen und bestätigen
            const credential =
                await navigator.credentials.get({
                    publicKey:
                        PublicKeyCredential
                            .parseRequestOptionsFromJSON(
                                challenge.publicKey
                            )
                });

            if (!credential) {
                throw new Error(
                    "Die Passkey-Anmeldung wurde abgebrochen."
                );
            }

            // Passkey bei Appwrite überprüfen
            const token =
                await account.updatePasskeyToken({
                    challengeId: challenge.$id,
                    credential: credential.toJSON()
                });

            // Sitzung erstellen
            await account.createSession({
                userId: token.userId,
                secret: token.secret
            });

            redirect("home.html");

        } catch (error) {
            showMessage(error.message);
            passkeyLogin.disabled = false;
        }
    });
}


// =====================================
// PASSWORT VERGESSEN
// =====================================

const forgotForm =
    document.getElementById("forgotForm");

const resetForm =
    document.getElementById("resetForm");

if (forgotForm && resetForm) {
    const params =
        new URLSearchParams(window.location.search);

    const userId = params.get("userId");
    const secret = params.get("secret");

    // Wiederherstellungslink wurde geöffnet
    if (userId && secret) {
        forgotForm.hidden = true;
        resetForm.hidden = false;

        const description =
            document.getElementById("description");

        if (description) {
            description.textContent =
                "Lege dein neues Passwort fest.";
        }
    }

    // Wiederherstellungs-E-Mail senden
    forgotForm.addEventListener("submit", async event => {
        event.preventDefault();

        const email = getValue("email");

        if (!email) {
            showMessage(
                "Bitte gib deine E-Mail-Adresse ein."
            );
            return;
        }

        setBusy(forgotForm, true);

        try {
            await account.createRecovery({
                email,
                url: getPageURL("forgot.html")
            });

            showMessage(
                "Wenn ein Konto mit dieser Adresse existiert, erhältst du eine E-Mail.",
                "success"
            );

        } catch (error) {
            showMessage(error.message);

        } finally {
            setBusy(forgotForm, false);
        }
    });

    // Neues Passwort speichern
    resetForm.addEventListener("submit", async event => {
        event.preventDefault();

        const password =
            getPassword("newPassword");

        const confirmPassword =
            getPassword("confirmPassword");

        if (!userId || !secret) {
            showMessage(
                "Der Wiederherstellungslink ist ungültig."
            );
            return;
        }

        if (password.length < 8) {
            showMessage(
                "Das Passwort muss mindestens 8 Zeichen haben."
            );
            return;
        }

        if (password !== confirmPassword) {
            showMessage(
                "Die Passwörter stimmen nicht überein."
            );
            return;
        }

        setBusy(resetForm, true);

        try {
            await account.updateRecovery({
                userId,
                secret,
                password
            });

            // Token aus der Adresszeile entfernen
            window.history.replaceState(
                {},
                "",
                window.location.pathname
            );

            resetForm.hidden = true;

            showMessage(
                "Dein Passwort wurde geändert. Du kannst dich jetzt anmelden.",
                "success"
            );

        } catch (error) {
            showMessage(error.message);

        } finally {
            setBusy(resetForm, false);
        }
    });
}


// =====================================
// E-MAIL-VERIFIZIERUNG ABSCHLIESSEN
// =====================================

if (
    window.location.pathname.endsWith(
        "/verify_email_complete.html"
    )
) {
    const params =
        new URLSearchParams(window.location.search);

    const userId = params.get("userId");
    const secret = params.get("secret");

    const verificationText =
        document.getElementById("verificationText");

    if (!userId || !secret) {
        if (verificationText) {
            verificationText.textContent =
                "Der Bestätigungslink ist unvollständig.";
        }

        showMessage(
            "Ungültiger Bestätigungslink."
        );

    } else {
        try {
            await account.updateVerification({
                userId,
                secret
            });

            // Verifizierungstoken entfernen
            window.history.replaceState(
                {},
                "",
                window.location.pathname
            );

            if (verificationText) {
                verificationText.textContent =
                    "Deine E-Mail-Adresse wurde bestätigt.";
            }

            showMessage(
                "E-Mail erfolgreich bestätigt.",
                "success"
            );

        } catch (error) {
            if (verificationText) {
                verificationText.textContent =
                    "Die E-Mail-Bestätigung ist fehlgeschlagen.";
            }

            showMessage(error.message);
        }
    }
}
