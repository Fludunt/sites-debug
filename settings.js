import {
    account,
    avatars,
    requireAuth,
    showMessage,
    logout,
    initTheme,
    getProfileImage,
    OAuthProvider
} from "./app.js";

initTheme();

// ========================================
// GRUNDLAGEN
// ========================================

const $ = id => document.getElementById(id);

let user = await requireAuth();

function value(id) {
    return $(id)?.value || "";
}

function message(text, success = false) {
    showMessage(
        text,
        success ? "success" : "error"
    );
}

function errorMessage(error) {
    message(error?.message || "Ein Fehler ist aufgetreten.");
}

function setBusy(button, busy) {
    if (button) {
        button.disabled = busy;
    }
}

async function refreshUser() {
    user = await account.get();
    return user;
}

async function updatePreferences(changes) {
    const current = await refreshUser();

    await account.updatePrefs({
        prefs: {
            ...(current.prefs || {}),
            ...changes
        }
    });

    return await refreshUser();
}

async function runButton(id, callback) {
    const button = $(id);

    if (!button) return;

    button.addEventListener("click", async () => {
        setBusy(button, true);

        try {
            await callback();
        } catch (error) {
            errorMessage(error);
        } finally {
            setBusy(button, false);
        }
    });
}

async function runForm(id, callback) {
    const form = $(id);

    if (!form) return;

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const button = form.querySelector(
            'button[type="submit"]'
        );

        setBusy(button, true);

        try {
            await callback(form);
        } catch (error) {
            errorMessage(error);
        } finally {
            setBusy(button, false);
        }
    });
}

// ========================================
// EINSTELLUNGEN
// ========================================

if (user) {

    // Benutzer-ID anzeigen
    if ($("userId")) {
        $("userId").value = user.$id;
    }

    // Benutzername anzeigen
    if ($("displayName")) {
        $("displayName").value = user.name || "";
    }

    // Benutzer-ID kopieren
    await runButton("copyUserId", async () => {
        await navigator.clipboard.writeText(user.$id);

        message("Benutzer-ID kopiert.", true);
    });

    // Benutzername ändern
    await runForm("nameForm", async () => {
        const name = value("displayName").trim();

        if (!name) {
            throw new Error(
                "Bitte gib einen Benutzernamen ein."
            );
        }

        await account.updateName({ name });

        await refreshUser();

        message("Benutzername gespeichert.", true);
    });

    // ========================================
    // PROFILBILDER OHNE STORAGE-BUCKET
    // ========================================

    function displayAvatar() {
        const image = $("profileImage");

        if (!image) return;

        const mode = user.prefs?.avatarMode || "auto";

        image.src = getProfileImage(user, mode);
    }

    displayAvatar();

    // Automatisches Profilbild
    await runButton("oauthAvatar", async () => {
        await updatePreferences({
            avatarMode: "auto"
        });

        displayAvatar();

        message(
            "Automatisches Profilbild aktiviert.",
            true
        );
    });

    // Standardprofilbild
    await runButton("resetAvatar", async () => {
        await updatePreferences({
            avatarMode: "default"
        });

        displayAvatar();

        message(
            "Standardprofilbild aktiviert.",
            true
        );
    });

    // Eigene Uploads bleiben deaktiviert,
    // solange keine dauerhafte Dateispeicherung
    // eingerichtet ist.
    if ($("uploadAvatar")) {
        $("uploadAvatar").disabled = true;
        $("uploadAvatar").title =
            "Für eigene Bilddateien ist noch ein Speicherort nötig.";
    }

    // ========================================
    // E-MAIL-VERIFIZIERUNG
    // ========================================

    function updateEmailStatus() {
        if ($("emailStatus")) {
            $("emailStatus").textContent =
                user.emailVerification
                    ? "Deine E-Mail-Adresse ist bestätigt."
                    : "Deine E-Mail-Adresse ist nicht bestätigt.";
        }

        if ($("verifyBtn")) {
            $("verifyBtn").disabled =
                user.emailVerification;
        }
    }

    updateEmailStatus();

    await runButton("verifyBtn", async () => {
        await account.createVerification({
            url: new URL(
                "verify_email_complete.html",
                location.href
            ).href
        });

        message(
            "Bestätigungs-E-Mail gesendet.",
            true
        );
    });

    // ========================================
    // E-MAIL-ADRESSE ÄNDERN
    // ========================================

    await runForm("emailForm", async form => {
        const email = value("newEmail").trim();
        const password = value("emailPassword");

        if (!email || !password) {
            throw new Error(
                "Bitte alle Felder ausfüllen."
            );
        }

        await account.updateEmail({
            email,
            password
        });

        form.reset();

        await refreshUser();
        updateEmailStatus();

        message("E-Mail-Adresse geändert.", true);
    });

    // ========================================
    // PASSWORT ANZEIGEN
    // ========================================

    document.querySelectorAll(
        ".show-password"
    ).forEach(checkbox => {

        checkbox.addEventListener("change", () => {
            const form = checkbox.closest("form");

            if (!form) return;

            form.querySelectorAll(
                'input[data-password], input[type="password"]'
            ).forEach(input => {

                if (
                    input.type === "password" ||
                    input.dataset.password === "true"
                ) {
                    input.dataset.password = "true";

                    input.type = checkbox.checked
                        ? "text"
                        : "password";
                }
            });
        });
    });

    // ========================================
    // PASSWORT ÄNDERN
    // ========================================

    await runForm("passwordForm", async form => {
        const oldPassword = value("oldPassword");
        const newPassword = value("newPassword");
        const confirmation = value("confirmPassword");

        if (!oldPassword || !newPassword) {
            throw new Error(
                "Bitte alle Passwortfelder ausfüllen."
            );
        }

        if (newPassword.length < 8) {
            throw new Error(
                "Das neue Passwort muss mindestens 8 Zeichen haben."
            );
        }

        if (newPassword !== confirmation) {
            throw new Error(
                "Die neuen Passwörter stimmen nicht überein."
            );
        }

        await account.updatePassword({
            password: newPassword,
            oldPassword
        });

        form.reset();

        message(
            "Passwort erfolgreich geändert.",
            true
        );
    });

    // ========================================
    // PASSKEY ERSTELLEN
    // ========================================

    await runButton("createPasskey", async () => {
        if (
            !window.PublicKeyCredential ||
            !PublicKeyCredential.parseCreationOptionsFromJSON
        ) {
            throw new Error(
                "Dein Browser unterstützt diese Passkey-Funktion nicht."
            );
        }

        const name =
            value("passkeyName").trim() || "Mein Gerät";

        const challenge = await account.createPasskey({
            name
        });

        const credential =
            await navigator.credentials.create({
                publicKey:
                    PublicKeyCredential
                        .parseCreationOptionsFromJSON(
                            challenge.publicKey
                        )
            });

        if (!credential) {
            throw new Error(
                "Passkey-Erstellung abgebrochen."
            );
        }

        await account.updatePasskeyVerification({
            passkeyId: challenge.passkeyId,
            credential: credential.toJSON()
        });

        message(
            "Passkey erfolgreich erstellt.",
            true
        );

        if ($("passkeyName")) {
            $("passkeyName").value = "";
        }

        await loadPasskeys();
    });

    // ========================================
    // PASSKEYS ANZEIGEN
    // ========================================

    async function loadPasskeys() {
        const container = $("passkeyList");

        if (!container) return;

        container.replaceChildren();

        try {
            const response = await account.listPasskeys();

            const passkeys = response.passkeys || [];

            if (passkeys.length === 0) {
                container.textContent =
                    "Noch keine Passkeys vorhanden.";
                return;
            }

            for (const passkey of passkeys) {
                const row = document.createElement("div");
                row.className = "row";
                row.style.marginTop = "15px";

                const name = document.createElement("span");
                name.textContent =
                    passkey.name || "Unbenannter Passkey";

                const remove = document.createElement("button");
                remove.type = "button";
                remove.className = "btn danger";
                remove.textContent = "Entfernen";

                remove.addEventListener("click", async () => {
                    if (!confirm(
                        "Diesen Passkey wirklich entfernen?"
                    )) return;

                    remove.disabled = true;

                    try {
                        await account.deletePasskey({
                            passkeyId: passkey.$id
                        });

                        message(
                            "Passkey entfernt.",
                            true
                        );

                        await loadPasskeys();
                    } catch (error) {
                        errorMessage(error);
                        remove.disabled = false;
                    }
                });

                row.append(name, remove);
                container.append(row);
            }

        } catch (error) {
            container.textContent =
                "Passkeys konnten nicht geladen werden.";

            console.error(error);
        }
    }

    await loadPasskeys();

    // ========================================
    // 2FA EINRICHTEN
    // ========================================

    await runButton("setup2FA", async () => {
        if (user.mfa) {
            message(
                "2FA ist bereits aktiviert.",
                true
            );
            return;
        }

        const response =
            await account.createMfaAuthenticator({
                type: "totp"
            });

        const setup = $("totpSetup");

        if (setup) setup.hidden = false;

        if ($("totpSecret")) {
            $("totpSecret").textContent =
                response.secret;
        }

        if ($("totpQR")) {
            $("totpQR").src = avatars.getQR({
                text: response.uri,
                size: 200,
                margin: 1,
                download: false
            });
        }

        message(
            "Scanne den QR-Code und bestätige den Code.",
            true
        );
    });

    // ========================================
    // 2FA BESTÄTIGEN
    // ========================================

    await runButton("confirm2FA", async () => {
        const otp = value("totpCode").trim();

        if (!/^\d{6}$/.test(otp)) {
            throw new Error(
                "Bitte einen gültigen 6-stelligen Code eingeben."
            );
        }

        await account.updateMfaAuthenticator({
            type: "totp",
            otp
        });

        // Recovery-Codes vor Aktivierung erzeugen.
        const recovery =
            await account.createMfaRecoveryCodes();

        if ($("recoveryArea")) {
            $("recoveryArea").hidden = false;
        }

        if ($("recoveryCodes")) {
            $("recoveryCodes").textContent =
                recovery.recoveryCodes.join("\n");
        }

        // Erst aktivieren, wenn die Codes
        // angezeigt wurden und bestätigt sind.
        const confirmed = confirm(
            "Hast du die Wiederherstellungscodes sicher gespeichert? " +
            "Nach der Aktivierung benötigst du beim Login einen zweiten Faktor."
        );

        if (!confirmed) {
            message(
                "Speichere die Codes und bestätige anschließend die Aktivierung."
            );
            return;
        }

        await account.updateMFA({
            mfa: true
        });

        await refreshUser();

        if ($("totpSetup")) {
            $("totpSetup").hidden = true;
        }

        message(
            "Zwei-Faktor-Authentifizierung aktiviert.",
            true
        );
    });

    // ========================================
    // GOOGLE / GITHUB VERKNÜPFEN
    // ========================================

    function connectProvider(provider) {
        return account.createOAuth2Session({
            provider,
            success: new URL(
                "sicherheit.html",
                location.href
            ).href,
            failure: new URL(
                "sicherheit.html",
                location.href
            ).href
        });
    }

    await runButton("connectGoogle", async () => {
        await connectProvider(OAuthProvider.Google);
    });

    await runButton("connectGithub", async () => {
        await connectProvider(OAuthProvider.Github);
    });

    // ========================================
    // VERKNÜPFTE DIENSTE ANZEIGEN
    // ========================================

    async function loadIdentities() {
        const container = $("linkedAccounts");

        if (!container) return;

        container.replaceChildren();

        try {
            const response = await account.listIdentities();

            const identities = response.identities || [];

            if (identities.length === 0) {
                container.textContent =
                    "Keine externen Dienste verknüpft.";
                return;
            }

            for (const identity of identities) {
                const row = document.createElement("div");

                row.className = "row";
                row.style.marginTop = "15px";

                const label = document.createElement("span");

                label.textContent =
                    `${identity.provider}: ${
                        identity.providerEmail ||
                        identity.providerUid ||
                        "Verbunden"
                    }`;

                const button = document.createElement("button");

                button.type = "button";
                button.className = "btn secondary";
                button.textContent = "Trennen";

                button.addEventListener("click", async () => {
                    if (!confirm(
                        "Diesen Anmeldedienst wirklich trennen? " +
                        "Stelle sicher, dass du eine andere Anmeldemethode hast."
                    )) return;

                    button.disabled = true;

                    try {
                        await account.deleteIdentity({
                            identityId: identity.$id
                        });

                        message(
                            "Anmeldedienst getrennt.",
                            true
                        );

                        await loadIdentities();

                    } catch (error) {
                        errorMessage(error);
                        button.disabled = false;
                    }
                });

                row.append(label, button);
                container.append(row);
            }

        } catch (error) {
            container.textContent =
                "Verknüpfte Dienste konnten nicht geladen werden.";

            console.error(error);
        }
    }

    await loadIdentities();

    // ========================================
    // ABMELDEN
    // ========================================

    await runButton("logoutBtn", logout);

    // ========================================
    // SICHERHEITSKRITISCHE FUNKTIONEN
    // ========================================

    // Diese Funktionen werden in Teil 2
    // mit erneuter Authentifizierung umgesetzt.
    //
    // Bis dahin keine unsichere Löschung
    // oder ungeprüfte Sitzungsbeendigung.

    if ($("logoutOthersBtn")) {
        $("logoutOthersBtn").disabled = true;
        $("logoutOthersBtn").title =
            "Wird in Teil 2 fertiggestellt.";
    }

    if ($("deleteAccountBtn")) {
        $("deleteAccountBtn").disabled = true;
        $("deleteAccountBtn").title =
            "Sichere Kontolöschung folgt in Teil 2.";
    }
}
