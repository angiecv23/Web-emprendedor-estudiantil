document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    if (!window.UPN) {
        console.error("No se encontró UPN. Revisa el orden de los scripts.");
        return;
    }

    const U = window.UPN;
    const file = location.pathname.split("/").pop();
    const form = document.querySelector("form");

    if (!form) return;

    const value = element => element?.value?.trim() || "";

    const go = role => {
        const routes = {
            comprador: "comprador/inicio.html",
            emprendedor: "emprendedor/inicio.html",
            administrador: "administrador/inicio.html"
        };

        if (!routes[role]) {
            U.toast("No se encontró una ruta válida para este usuario.");
            return;
        }

        location.href = U.base + routes[role];
    };

    // REGISTRO DE USUARIOS
    if (file.startsWith("registro-")) {
        form.addEventListener("submit", event => {
            event.preventDefault();

            const fields = [...form.querySelectorAll("input, select, textarea")];
            const passwords = [...form.querySelectorAll('input[type="password"]')];
            const selects = [...form.querySelectorAll("select")];

            const nameInput =
                form.querySelector('input[name="name"], input[name="nombre"]') ||
                form.querySelector('input[placeholder*="Nombre"]');

            const emailInputs = [...form.querySelectorAll('input[type="email"]')];
            const mainEmailInput =
                emailInputs.find(el => !/contacto|negocio|emprendimiento/i.test(el.name + el.placeholder + el.id)) ||
                emailInputs[0];

            const contactEmailInput =
                emailInputs.find(el => el !== mainEmailInput && /contacto|negocio|emprendimiento/i.test(el.name + el.placeholder + el.id)) ||
                null;

            const confirmPasswordInput =
                passwords.find(el => /confirm|repet|repite|validar|again/i.test(el.name + el.placeholder + el.id + (el.labels?.[0]?.textContent || ""))) ||
                passwords[1] ||
                passwords[0];

            const passwordInput =
                passwords.find(el => el !== confirmPasswordInput) ||
                passwords[0];

            const name = value(nameInput);
            const email = value(mainEmailInput).toLowerCase();
            const password = passwordInput?.value || "";
            const confirmation = confirmPasswordInput?.value ?? password;

            const role = file.includes("emprendedor")
                ? "emprendedor"
                : "comprador";

            const codeInput = fields.find(element =>
                /código|codigo|code/i.test((element.placeholder || "") + " " + (element.name || ""))
            );

            const code = value(codeInput);
            const career = value(selects[0]);
            const campus = value(selects[1]);

            if (!name || !email || !password) {
                U.toast("Completa los campos obligatorios.");
                return;
            }

            if (!/^[^\s@]+@upn\.pe$/i.test(email)) {
                U.toast("Debes utilizar un correo institucional @upn.pe.");
                return;
            }

            if (password.length < 8) {
                U.toast("La contraseña debe tener al menos 8 caracteres.");
                return;
            }

            if (confirmPasswordInput && password !== confirmation) {
                U.toast("Las contraseñas no coinciden.");
                return;
            }

            const checkboxes = [...form.querySelectorAll('input[type="checkbox"]')];

            if (checkboxes.some(checkbox => !checkbox.checked)) {
                U.toast("Debes aceptar los términos para continuar.");
                return;
            }

            const data = U.get();

            if ((data.users || []).some(user => String(user.email || "").toLowerCase() === email)) {
                U.toast("Este correo ya está registrado.");
                return;
            }

            if (!career || !campus) {
                U.toast("Selecciona tu carrera y sede.");
                return;
            }

            let businessName = "";
            let contactEmail = email;

            if (role === "emprendedor") {
                const businessInput = fields.find(element =>
                    /emprendimiento|negocio|dulce|marca|tienda/i.test((element.placeholder || "") + " " + (element.name || ""))
                );

                businessName = value(businessInput) || name;
                contactEmail = value(contactEmailInput) || email;
            }

            const user = {
                id: "USR-" + Date.now(),
                name,
                email,
                password,
                role,
                code,
                career,
                campus,
                createdAt: new Date().toISOString(),
                active: true
            };

            const updated = U.update(draft => {
                draft.users ||= [];
                draft.sellers ||= {};
                draft.users.push(user);

                if (role === "emprendedor") {
                    draft.sellers[email] = {
                        businessName,
                        category: value(selects[2]) || "Otros",
                        description: value(form.querySelector("textarea")),
                        contactEmail,
                        phone: value(form.querySelector('input[type="tel"]')),
                        yapeNumber: "",
                        career,
                        campus
                    };
                }
            });

            if (!updated) {
                U.toast("No se pudo completar el registro.");
                return;
            }

            U.log("Nuevo registro: " + name, role);
            U.toast("Registro completado correctamente.");

            form.reset();

            setTimeout(() => {
                const loginPage = role === "emprendedor"
                    ? "login-emprendedor.html"
                    : "login-comprador.html";

                location.href = U.base + loginPage;
            }, 700);
        });
    }

    // INICIO DE SESIÓN
    if (file.startsWith("login-")) {
        form.addEventListener("submit", event => {
            event.preventDefault();

            const email = value(
                form.querySelector('input[type="email"], input[name="correo"], input[name="email"]')
            ).toLowerCase();

            const password = form.querySelector('input[type="password"]')?.value || "";

            const role = file.includes("administrador")
                ? "administrador"
                : file.includes("emprendedor")
                    ? "emprendedor"
                    : "comprador";

            if (!email || !password) {
                U.toast("Ingresa tu correo y contraseña.");
                return;
            }

            const users = U.get().users || [];
            const account = users.find(
                item => String(item.email || "").toLowerCase() === email && item.role === role
            );

            if (account && account.active === false) {
                U.toast("Usuario se encuentra inhabilitado.");
                return;
            }

            if (!account || account.password !== password) {
                U.toast("Correo o contraseña incorrectos.");
                return;
            }

            const updated = U.update(draft => {
                draft.session = {
                    id: account.id,
                    name: account.name,
                    email: account.email,
                    role: account.role
                };
            });

            if (!updated) {
                U.toast("No se pudo iniciar la sesión.");
                return;
            }

            U.log("Inicio de sesión", role);
            U.toast("Bienvenido a UPN Emprende+.");

            setTimeout(() => go(role), 500);
        });
    }
});