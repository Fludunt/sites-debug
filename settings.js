import {
    account,
    requireAuth,
    showMessage,
    logout,
    initTheme
} from "./app.js";

import {
    avatars,
    getProfileImage,
    OAuthProvider,
    loginWithProvider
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

// Passwortfelder anzeigen / verstecken
document.querySelectorAll(".show-password").forEach(checkbox => {
    checkbox.addEventListener("change", () => {
        document.querySelectorAll(
            '#passwordForm input[type="password"],' +
            '#passwordForm input[type="text"]'
        ).forEach(input => {
            input.type = checkbox.checked ? "text" : "password";
        });
    });
});

// Benutzer-ID anzeigen
const userIdInput = document.getElementById("userId");

if (userIdInput && user) {
    userIdInput.value = user.$id;
}

// Benutzer-ID kopieren
document.getElementById("copyUserId")
    ?.addEventListener("click", async () => {
        await navigator.clipboard.writeText(user.$id);
        showMessage("Benutzer-ID kopiert.", "success");
    });

// Passwortbestätigung für das bestehende Formular
const passwordForm = document.getElementById("passwordForm");

if (passwordForm) {
    // Alten Submit-Handler in settings.js entfernen!
    passwordForm.addEventListener("submit", async event => {
        event.preventDefault();

        const oldPassword =
            document.getElementById("oldPassword").value;

        const newPassword =
            document.getElementById("newPassword").value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        if (newPassword !== confirmPassword) {
            showMessage("Die neuen Passwörter stimmen nicht überein.");
            return;
        }

        try {
            await account.updatePassword({
                password: newPassword,
                oldPassword
            });

            passwordForm.reset();
            showMessage("Passwort geändert.", "success");

        } catch (error) {
            showMessage(error.message);
        }
    });
}

// Passkey registrieren
document.getElementById("createPasskey")
    ?.addEventListener("click", async () => {
        try {
            const name =
                document.getElementById("passkeyName").value.trim()
                || "Mein Gerät";

            const challenge = await account.createPasskey({ name });

            const credential = await navigator.credentials.create({
                publicKey:
                    PublicKeyCredential.parseCreationOptionsFromJSON(
                        challenge.publicKey
                    )
            });

            if (!credential) return;

            await account.updatePasskeyVerification({
                passkeyId: challenge.passkeyId,
                credential: credential.toJSON()
            });

            showMessage("Passkey erfolgreich erstellt.", "success");

        } catch (error) {
            showMessage(error.message);
        }
    });

// 2FA einrichten
document.getElementById("setup2FA")
    ?.addEventListener("click", async () => {
        try {
            const response = await account.createMfaAuthenticator({
                type: "totp"
            });

            document.getElementById("totpSetup").hidden = false;

            document.getElementById("totpSecret").textContent =
                response.secret;

            const qr = avatars.getQR({
                text: response.uri,
                size: 200
            });

            document.getElementById("totpQR").src = qr;

        } catch (error) {
            showMessage(error.message);
        }
    });

// 2FA bestätigen
document.getElementById("confirm2FA")
    ?.addEventListener("click", async () => {
        try {
            const otp = document.getElementById("totpCode").value;

            await account.updateMfaAuthenticator({
                type: "totp",
                otp
            });

            const recovery = await account.createMfaRecoveryCodes();

            document.getElementById("recoveryArea").hidden = false;

            document.getElementById("recoveryCodes").textContent =
                recovery.recoveryCodes.join("\n");

            await account.updateMFA({ mfa: true });

            showMessage("2FA aktiviert.", "success");

        } catch (error) {
            showMessage(error.message);
        }
    });

// Profilbild laden
const profileImage = document.getElementById("profileImage");

if (profileImage && user) {
    const mode = user.prefs?.avatarMode || "auto";

    profileImage.src = getProfileImage(user, mode);
}

// Standardbild aktivieren
document.getElementById("resetAvatar")
    ?.addEventListener("click", async () => {
        try {
            const current = await account.get();

            await account.updatePrefs({
                prefs: {
                    ...current.prefs,
                    avatarMode: "default"
                }
            });

            profileImage.src = getProfileImage(
                current,
                "default"
            );

            showMessage(
                "Standardprofilbild aktiviert.",
                "success"
            );

        } catch (error) {
            showMessage(error.message);
        }
    });

// Automatisches Anbieterbild aktivieren
document.getElementById("oauthAvatar")
    ?.addEventListener("click", async () => {
        try {
            const current = await account.get();

            await account.updatePrefs({
                prefs: {
                    ...current.prefs,
                    avatarMode: "auto"
                }
            });

            profileImage.src = getProfileImage(
                current,
                "auto"
            );

            showMessage(
                "Automatisches Profilbild aktiviert.",
                "success"
            );

        } catch (error) {
            showMessage(error.message);
        }
    });
