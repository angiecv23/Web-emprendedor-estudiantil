document.addEventListener("DOMContentLoaded", () => {
    const file = location.pathname.split("/").pop();
    const escape = UPN.escapeHTML;
    const tbody = document.querySelector("table tbody");

    if (!UPN.requireRole("administrador")) return;

    const formatDateLabel = value => {
        if (!value) return "Sin fecha";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toLocaleString("es-PE");
    };

    const getReportDischarges = report => {
        if (!report) return [];
        const list = [];

        if (Array.isArray(report.replies)) {
            report.replies.forEach(item => {
                const text = String(item?.text || item?.message || item?.discharge || "").trim();
                if (!text) return;
                list.push({
                    sender: item.senderName || item.sender || item.user || "Usuario",
                    role: item.role || "",
                    text,
                    date: item.date || ""
                });
            });
        }

        if (!list.length && report.sellerReply && String(report.sellerReply).trim()) {
            list.push({
                sender: report.sellerEmail || "Emprendedor",
                role: "emprendedor",
                text: String(report.sellerReply).trim(),
                date: report.updatedAt || ""
            });
        }

        if (!list.length && report.buyerReply && String(report.buyerReply).trim()) {
            list.push({
                sender: report.buyerEmail || report.user || "Comprador",
                role: "comprador",
                text: String(report.buyerReply).trim(),
                date: report.updatedAt || ""
            });
        }

        return list;
    };

    // GESTIÓN DE CUENTAS
    if (file === "cuentas.html") {
        const tableWrap = document.querySelector(".table-wrap");
        const theadRow = document.querySelector("table thead tr");

        if (theadRow && !theadRow.querySelector("[data-col-acciones]")) {
            const th = document.createElement("th");
            th.dataset.colAcciones = "1";
            th.textContent = "Acciones";
            theadRow.append(th);
        }

        let editSection = document.querySelector("#admin-account-edit-card");

        if (tableWrap && !editSection) {
            editSection = document.createElement("section");
            editSection.id = "admin-account-edit-card";
            editSection.className = "crud-card";
            editSection.hidden = true;
            editSection.innerHTML = `
                <h2 id="edit-account-title">Editar cuenta</h2>
                <form id="admin-account-edit-form">
                    <input type="hidden" id="edit-account-id">
                    <div class="crud-grid">
                        <div class="crud-field">
                            <label for="edit-account-name">Nombre completo</label>
                            <input type="text" id="edit-account-name" required>
                        </div>
                        <div class="crud-field">
                            <label for="edit-account-email">Correo electrónico</label>
                            <input type="email" id="edit-account-email" required>
                        </div>
                        <div class="crud-field">
                            <label for="edit-account-role">Rol</label>
                            <select id="edit-account-role" required>
                                <option value="comprador">comprador</option>
                                <option value="emprendedor">emprendedor</option>
                                <option value="administrador">administrador</option>
                            </select>
                        </div>
                        <div class="crud-field">
                            <label for="edit-account-campus">Sede</label>
                            <input type="text" id="edit-account-campus" placeholder="Ej. Los Olivos">
                        </div>
                        <div class="crud-field crud-field-wide">
                            <label for="edit-account-password">Contraseña (opcional al editar)</label>
                            <input type="password" id="edit-account-password" minlength="6" placeholder="Déjalo vacío para mantener la actual o escribe una nueva (mín. 6 caracteres)">
                        </div>
                    </div>
                    <div class="crud-actions">
                        <button type="submit" class="btn-crud-save">Guardar cambios</button>
                        <button type="button" id="cancel-account-edit" class="btn-crud-cancel">Cancelar</button>
                    </div>
                </form>
            `;
            tableWrap.before(editSection);
        }

        const editForm = document.querySelector("#admin-account-edit-form");
        const editIdInput = document.querySelector("#edit-account-id");
        const editNameInput = document.querySelector("#edit-account-name");
        const editEmailInput = document.querySelector("#edit-account-email");
        const editRoleInput = document.querySelector("#edit-account-role");
        const editCampusInput = document.querySelector("#edit-account-campus");
        const editPasswordInput = document.querySelector("#edit-account-password");
        const editTitle = document.querySelector("#edit-account-title");
        const cancelEditBtn = document.querySelector("#cancel-account-edit");

        const closeAccountEdit = () => {
            if (editForm) editForm.reset();
            if (editIdInput) editIdInput.value = "";
            if (editPasswordInput) editPasswordInput.value = "";
            if (editSection) editSection.hidden = true;
        };

        const renderAccounts = () => {
            const users = UPN.get().users || [];
            if (!tbody) return;

            tbody.innerHTML = users.length
                ? users.map(user => `
                    <tr>
                        <td>${escape(user.id)}</td>
                        <td>
                            ${escape(user.name)}
                            <br>
                            <small>${escape(user.email)}</small>
                        </td>
                        <td>${escape(user.role)}</td>
                        <td>${escape(user.campus || "No registrada")}</td>
                        <td>
                            <label>
                                <input type="checkbox" data-user-active="${escape(user.id)}" ${user.active !== false ? "checked" : ""}>
                                ${user.active !== false ? "Activa" : "Inactiva"}
                            </label>
                        </td>
                        <td>
                            <div class="action-btns">
                                <button type="button" class="btn-row-edit" data-edit-user="${escape(user.id)}">Editar</button>
                                <button type="button" class="btn-row-delete" data-delete-user="${escape(user.id)}">Eliminar</button>
                            </div>
                        </td>
                    </tr>
                `).join("")
                : '<tr><td colspan="6">No hay cuentas registradas.</td></tr>';
        };

        editForm?.addEventListener("submit", event => {
            event.preventDefault();

            const id = editIdInput?.value.trim() || "";
            const name = editNameInput?.value.trim() || "";
            const email = editEmailInput?.value.trim().toLowerCase() || "";
            const role = editRoleInput?.value || "comprador";
            const campus = editCampusInput?.value.trim() || "";
            const newPassword = editPasswordInput?.value || "";

            if (!id || !name || !email) {
                UPN.toast("Completa el nombre y el correo.");
                return;
            }

            if (newPassword && newPassword.length < 6) {
                UPN.toast("La nueva contraseña debe tener al menos 6 caracteres.");
                return;
            }

            const duplicate = (UPN.get().users || []).some(
                u => u.id !== id && u.email.toLowerCase() === email
            );

            if (duplicate) {
                UPN.toast("Ya existe otra cuenta con ese correo.");
                return;
            }

            UPN.update(database => {
                const target = (database.users || []).find(u => u.id === id);
                if (target) {
                    const prevEmail = target.email;
                    target.name = name;
                    target.email = email;
                    target.role = role;
                    target.campus = campus;
                    if (newPassword) {
                        target.password = newPassword;
                    }

                    if (role === "emprendedor") {
                        database.sellers ||= {};
                        if (!database.sellers[email] && database.sellers[prevEmail]) {
                            database.sellers[email] = { ...database.sellers[prevEmail], contactEmail: email, campus };
                            delete database.sellers[prevEmail];
                        } else if (!database.sellers[email]) {
                            database.sellers[email] = {
                                businessName: name,
                                category: "Otros",
                                description: "",
                                contactEmail: email,
                                phone: "",
                                yapeNumber: "",
                                campus,
                                meetingPoint: ""
                            };
                        }
                    }
                }
            });

            UPN.log(
                newPassword
                    ? `Editó la cuenta ${id} y actualizó su contraseña`
                    : `Editó la cuenta ${id}`,
                "Administrador"
            );
            UPN.toast("Cuenta actualizada correctamente.");
            closeAccountEdit();
            renderAccounts();
        });

        document.addEventListener("click", event => {
            const editBtn = event.target.closest("[data-edit-user]");
            if (editBtn) {
                const id = editBtn.dataset.editUser;
                const user = (UPN.get().users || []).find(u => u.id === id);
                if (!user) return;

                if (editIdInput) editIdInput.value = user.id;
                if (editNameInput) editNameInput.value = user.name || "";
                if (editEmailInput) editEmailInput.value = user.email || "";
                if (editRoleInput) editRoleInput.value = user.role || "comprador";
                if (editCampusInput) editCampusInput.value = user.campus || "";
                if (editPasswordInput) editPasswordInput.value = "";
                if (editTitle) editTitle.textContent = `Editar cuenta (${user.id})`;
                if (editSection) editSection.hidden = false;
                editSection?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                return;
            }

            const deleteBtn = event.target.closest("[data-delete-user]");
            if (deleteBtn) {
                const id = deleteBtn.dataset.deleteUser;
                UPN.update(database => {
                    database.users = (database.users || []).filter(u => u.id !== id);
                });
                UPN.log("Eliminó la cuenta " + id, "Administrador");
                UPN.toast("Cuenta eliminada correctamente.");
                if (editIdInput?.value === id) closeAccountEdit();
                renderAccounts();
            }
        });

        cancelEditBtn?.addEventListener("click", closeAccountEdit);

        document.addEventListener("change", event => {
            const toggle = event.target.closest("[data-user-active]");
            if (!toggle) return;

            const id = toggle.dataset.userActive;
            let found = false;

            UPN.update(database => {
                const user = database.users.find(item => item.id === id);
                if (user) {
                    user.active = toggle.checked;
                    found = true;
                }
            });

            if (!found) {
                UPN.toast("No se encontró la cuenta.");
                return;
            }

            UPN.log((toggle.checked ? "Activó" : "Desactivó") + " la cuenta " + id, "Administrador");
            UPN.toast("Estado de cuenta actualizado.");
            const label = toggle.closest("label");
            if (label) label.lastChild.textContent = toggle.checked ? " Activa" : " Inactiva";
        });

        renderAccounts();
    }

    // GESTIÓN DE RECLAMOS
    if (file === "reclamos.html") {
        const defaultReclamos = [
            {
                id: "RPT-021",
                type: "Precio falso",
                reason: "Precio falso",
                subject: "Brownies artesanales",
                target: "Brownies artesanales",
                description: "El precio publicado no coincide con el cobro realizado.",
                user: "comprador@upn.pe",
                sellerEmail: "emprendedor@upn.pe",
                date: "09 nov 2026",
                severity: "Alta",
                status: "Pendiente",
                response: "",
                recipient: "vendedor",
                adminMessage: ""
            },
            {
                id: "RPT-020",
                type: "Artículo prohibido",
                reason: "Artículo prohibido",
                subject: "Publicación de producto",
                target: "Publicación de producto",
                description: "Publicación restringida dentro del mercado estudiantil.",
                user: "comprador@upn.pe",
                sellerEmail: "emprendedor@upn.pe",
                date: "09 nov 2026",
                severity: "Alta",
                status: "Pendiente",
                response: "",
                recipient: "vendedor",
                adminMessage: ""
            },
            {
                id: "RPT-019",
                type: "Contenido ofensivo",
                reason: "Contenido ofensivo",
                subject: "Polo universitario",
                target: "Polo universitario",
                description: "Lenguaje o diseño inapropiado en la publicación.",
                user: "comprador@upn.pe",
                sellerEmail: "emprendedor@upn.pe",
                date: "08 nov 2026",
                severity: "Media",
                status: "Pendiente",
                response: "",
                recipient: "comprador",
                adminMessage: ""
            }
        ];

        if (!(UPN.get().reports || []).length) {
            UPN.update(database => {
                if (!(database.reports || []).length) {
                    database.reports = defaultReclamos;
                }
            });
        }

        const panelEditar = document.querySelector("#panel-editar-reclamo");
        const form = document.querySelector("#form-reclamo");
        const idInput = document.querySelector("#reclamo-id");
        const motivoInput = document.querySelector("#reclamo-motivo");
        const targetInput = document.querySelector("#reclamo-target");
        const gravedadInput = document.querySelector("#reclamo-gravedad");
        const estadoInput = document.querySelector("#reclamo-estado");
        const destinatarioInput = document.querySelector("#reclamo-destinatario");
        const mensajeInput = document.querySelector("#reclamo-mensaje");
        const respuestaInput = document.querySelector("#reclamo-respuesta");
        const tituloForm = document.querySelector("#form-reclamo-titulo");
        const btnCancelar = document.querySelector("#btn-cancelar-edicion");

        const countAtendidos = document.querySelector("#count-atendidos");
        const countPorAtender = document.querySelector("#count-por-atender");
        const countUrgentes = document.querySelector("#count-urgentes");

        const cerrarEdicion = () => {
            if (form) form.reset();
            if (idInput) idInput.value = "";
            if (panelEditar) panelEditar.hidden = true;
        };

        const actualizarStats = reports => {
            const lista = reports || [];
            const atendidos = lista.filter(r => r.status === "Atendido").length;
            const porAtender = lista.filter(r => r.status !== "Atendido").length;
            const urgentes = lista.filter(r =>
                (r.severity || "").toLowerCase() === "alta" &&
                r.status !== "Atendido"
            ).length;

            if (countAtendidos) countAtendidos.textContent = atendidos;
            if (countPorAtender) countPorAtender.textContent = porAtender;
            if (countUrgentes) countUrgentes.textContent = urgentes;
        };

        const renderReclamos = () => {
            const reports = UPN.get().reports || [];
            actualizarStats(reports);

            if (!tbody) return;

            tbody.innerHTML = reports.length
                ? reports.map(report => {
                    const discharges = getReportDischarges(report);
                    const lastDischarge = discharges[discharges.length - 1];

                    return `
                        <tr data-id="${escape(report.id)}">
                            <td>
                                <a href="detalle-reporte.html?id=${encodeURIComponent(report.id)}">
                                    ${escape(report.id)}
                                </a>
                            </td>
                            <td>${escape(report.type || report.reason || "Sin motivo")}</td>
                            <td>${escape(report.subject || report.target || "Sin asunto")}</td>
                            <td>${escape(report.date || "Sin fecha")}</td>
                            <td>${escape(report.severity || "Media")}</td>
                            <td>
                                ${escape(report.status || "Pendiente")} · ${escape(report.response || "Sin respuesta")}
                                ${report.adminMessage ? `<br><small>Mensaje (${escape(report.recipient || "usuario")}): ${escape(report.adminMessage)}</small>` : ""}
                                ${lastDischarge ? `<br><small class="text-danger"><strong>Descargo (${escape(lastDischarge.sender)}):</strong> ${escape(lastDischarge.text)}</small>` : ""}
                            </td>
                            <td>
                                <div class="action-btns">
                                    <button type="button" class="btn-row-edit" data-edit-reclamo="${escape(report.id)}">Editar</button>
                                    <button type="button" class="btn-row-delete" data-delete-reclamo="${escape(report.id)}">Eliminar</button>
                                </div>
                            </td>
                        </tr>
                    `;
                }).join("")
                : '<tr><td colspan="7">No hay reclamos registrados.</td></tr>';
        };

        form?.addEventListener("submit", event => {
            event.preventDefault();

            const editId = idInput?.value.trim() || "";
            if (!editId) return;

            const type = motivoInput?.value.trim() || "";
            const subject = targetInput?.value.trim() || "";
            const severity = gravedadInput?.value || "Media";
            const status = estadoInput?.value || "Pendiente";
            const recipient = destinatarioInput?.value || "comprador";
            const adminMessage = mensajeInput?.value.trim() || "";
            const response = respuestaInput?.value.trim() || "";

            if (!type || !subject) {
                UPN.toast("Completa el motivo y el producto o usuario.");
                return;
            }

            UPN.update(database => {
                const currentReport = (database.reports || []).find(item => item.id === editId);
                if (currentReport) {
                    currentReport.type = type;
                    currentReport.reason = type;
                    currentReport.subject = subject;
                    currentReport.target = subject;
                    currentReport.severity = severity;
                    currentReport.status = status;
                    currentReport.recipient = recipient;
                    currentReport.adminMessage = adminMessage;
                    currentReport.response = response;
                    currentReport.updatedAt = new Date().toISOString();
                }

                if (adminMessage) {
                    database.messages ||= [];
                    const targetEmail = recipient === "vendedor"
                        ? (currentReport?.sellerEmail || currentReport?.target || "emprendedor@upn.pe")
                        : (currentReport?.user || "comprador@upn.pe");

                    database.messages.unshift({
                        id: "MSG-" + Date.now(),
                        reportId: editId,
                        toRole: recipient,
                        to: targetEmail,
                        from: UPN.current()?.email || "Administrador",
                        text: adminMessage,
                        date: new Date().toLocaleString("es-PE")
                    });
                }
            });

            if (adminMessage) {
                UPN.log(
                    `Envió mensaje al ${recipient} por el reclamo ${editId}: "${adminMessage}"`,
                    "Administrador"
                );
                UPN.toast(`Cambios guardados y mensaje enviado al ${recipient}.`);
            } else {
                UPN.log(`Actualizó el reclamo ${editId}`, "Administrador");
                UPN.toast("Reclamo actualizado correctamente.");
            }

            cerrarEdicion();
            renderReclamos();
        });

        document.addEventListener("click", event => {
            const editBtn = event.target.closest("[data-edit-reclamo]");
            if (editBtn) {
                const editId = editBtn.dataset.editReclamo;
                const item = (UPN.get().reports || []).find(r => r.id === editId);
                if (!item) return;

                if (idInput) idInput.value = item.id;
                if (motivoInput) motivoInput.value = item.type || item.reason || "";
                if (targetInput) targetInput.value = item.subject || item.target || "";
                if (gravedadInput) gravedadInput.value = item.severity || "Media";
                if (estadoInput) estadoInput.value = item.status || "Pendiente";
                if (destinatarioInput) destinatarioInput.value = item.recipient || "comprador";
                if (mensajeInput) mensajeInput.value = item.adminMessage || "";
                if (respuestaInput) respuestaInput.value = item.response || "";
                if (tituloForm) tituloForm.textContent = `Editar reclamo (${item.id})`;
                if (panelEditar) panelEditar.hidden = false;
                panelEditar?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                return;
            }

            const deleteBtn = event.target.closest("[data-delete-reclamo]");
            if (deleteBtn) {
                const deleteId = deleteBtn.dataset.deleteReclamo;
                UPN.update(database => {
                    database.reports = (database.reports || []).filter(r => r.id !== deleteId);
                });
                UPN.log("Eliminó el reclamo " + deleteId, "Administrador");
                UPN.toast("Reclamo eliminado correctamente.");
                if (idInput?.value === deleteId) cerrarEdicion();
                renderReclamos();
            }
        });

        btnCancelar?.addEventListener("click", cerrarEdicion);

        renderReclamos();
    }

    // REPORTES
    if (file === "reportes.html") {
        const reports = UPN.get().reports || [];

        if (tbody) {
            tbody.innerHTML = reports.length
                ? reports.map(report => {
                    const discharges = getReportDischarges(report);
                    return `
                        <tr>
                            <td>
                                <a href="detalle-reporte.html?id=${encodeURIComponent(report.id)}">
                                    ${escape(report.id)}
                                </a>
                            </td>
                            <td>${escape(report.type || report.reason || "Sin motivo")}</td>
                            <td>${escape(report.subject || report.target || "Sin asunto")}</td>
                            <td>${escape(report.date || "Sin fecha")}</td>
                            <td>
                                <span class="status-label">${escape(report.status || "Pendiente")}</span>
                                ${discharges.length ? `<br><small class="text-danger">${discharges.length} descargo(s)</small>` : ""}
                            </td>
                        </tr>
                    `;
                }).join("")
                : '<tr><td colspan="5">No hay reclamos registrados.</td></tr>';
        }
    }

    // DETALLE Y ATENCIÓN DE RECLAMOS
    if (file === "detalle-reporte.html") {
        const id = new URLSearchParams(location.search).get("id");
        const main = document.querySelector(".panel-content");

        const renderDetalle = () => {
            if (!main) return;
            const report = (UPN.get().reports || []).find(item => item.id === id);

            let box = main.querySelector("#admin-report-detail-card");
            if (!box) {
                box = document.createElement("section");
                box.id = "admin-report-detail-card";
                box.className = "content-card";
                main.append(box);
            }

            if (!report) {
                box.innerHTML = "<p>No se encontró el reclamo seleccionado.</p>";
                return;
            }

            const discharges = getReportDischarges(report);

            box.innerHTML = `
                <h2>Atención del reclamo</h2>
                <p><strong>Código:</strong> ${escape(report.id)}</p>
                <p><strong>Motivo:</strong> ${escape(report.type || report.reason || "Sin motivo")}</p>
                <p><strong>Producto o asunto:</strong> ${escape(report.subject || report.target || "Sin asunto")}</p>
                <p><strong>Descripción:</strong> ${escape(report.description || "")}</p>
                <p><strong>Reportado por:</strong> ${escape(report.user || "Usuario")}</p>
                ${report.reportedUser ? `<p><strong>Usuario reportado:</strong> ${escape(report.reportedUser)}</p>` : ""}
                <p><strong>Fecha:</strong> ${escape(report.date || "Sin fecha")}</p>
                <p><strong>Estado actual:</strong> ${escape(report.status || "Pendiente")}</p>

                <div class="my-3 p-3 rounded" style="background: var(--surface-soft, #f8fafc); border: 1px solid var(--border, #e2e8f0);">
                    <h3 class="h6 mb-2">Descargos y mensajes recibidos (${discharges.length})</h3>
                    ${discharges.length
                        ? discharges.map(d => `
                            <div class="p-2 mb-2 rounded" style="background: #fff5f5; border: 1px solid rgba(220,53,69,0.3); color: #58151c;">
                                <strong>${escape(d.sender)}</strong>${d.role ? ` <span class="badge text-bg-danger ms-1">${escape(d.role)}</span>` : ""}
                                <p class="mb-1 mt-1">${escape(d.text)}</p>
                                ${d.date ? `<small class="text-muted">${escape(formatDateLabel(d.date))}</small>` : ""}
                            </div>
                        `).join("")
                        : "<p class='text-muted mb-0'>Aún no hay descargos enviados por el comprador o el emprendedor en este reporte.</p>"
                    }
                </div>

                <div class="mb-3">
                    <label for="report-status" class="form-label">Actualizar estado del reclamo</label>
                    <select id="report-status" class="form-select">
                        <option value="Pendiente">Pendiente</option>
                        <option value="En revisión">En revisión</option>
                        <option value="Atendido">Atendido</option>
                        <option value="Rechazado">Rechazado</option>
                    </select>
                </div>

                <div class="mb-3">
                    <label for="report-admin-response" class="form-label">Respuesta / solución para el usuario</label>
                    <textarea id="report-admin-response" class="form-control" rows="3" placeholder="Escribe tu respuesta o resolución del caso...">${escape(report.response || report.adminMessage || "")}</textarea>
                </div>

                <button class="btn" id="save-report-status" type="button">Guardar atención</button>
            `;

            const select = box.querySelector("#report-status");
            if (select) {
                select.value = report.status || "Pendiente";
            }

            box.querySelector("#save-report-status")?.addEventListener("click", () => {
                const newStatus = select?.value || "Pendiente";
                const newResponse = (box.querySelector("#report-admin-response")?.value || "").trim();
                let found = false;

                UPN.update(database => {
                    const currentReport = (database.reports || []).find(item => item.id === id);

                    if (currentReport) {
                        currentReport.status = newStatus;
                        if (newResponse) {
                            currentReport.response = newResponse;
                            currentReport.adminMessage = newResponse;
                        }
                        currentReport.attendedBy = UPN.current()?.email || "Administrador";
                        currentReport.attendedAt = new Date().toISOString();
                        found = true;
                    }
                });

                if (!found) {
                    UPN.toast("No se encontró el reclamo.");
                    return;
                }

                UPN.log("Atendió el reclamo " + id + ": " + newStatus, "Administrador");
                UPN.toast("Atención del reclamo guardada correctamente.");
                renderDetalle();
            });
        };

        renderDetalle();
    }

    // AUDITORÍA
    if (file === "auditoria.html" && tbody) {
        const activity = UPN.get().activity || [];

        tbody.innerHTML = activity.length
            ? activity.map(item => `
                <tr>
                    <td>${escape(item.date)}</td>
                    <td>${escape(item.role)}</td>
                    <td>${escape(item.text)}</td>
                    <td>Registrado</td>
                </tr>
            `).join("")
            : '<tr><td colspan="4">Todavía no hay acciones registradas.</td></tr>';
    }

    // PANEL PRINCIPAL DEL ADMINISTRADOR
    if (file === "inicio.html") {
        const database = UPN.get();
        const users = database.users || [];
        const reports = database.reports || [];
        const stats = document.querySelectorAll(".admin-kpi-card strong");

        const totalUsers = users.length;
        const buyersCount = users.filter(user => user.role === "comprador").length;
        const sellersCount = users.filter(user => user.role === "emprendedor").length;
        const pendingReports = reports.filter(report => report.status === "Pendiente" || report.status === "En revisión").length;

        if (stats[0]) stats[0].textContent = totalUsers;
        if (stats[1]) stats[1].textContent = sellersCount;
        if (stats[2]) stats[2].textContent = pendingReports;

        const donutTotal = document.querySelector("#donut-total-users");
        const chartTotal = document.querySelector("#chart-total-users");
        const buyersEl = document.querySelector("#count-buyers");
        const sellersEl = document.querySelector("#count-sellers");
        const donutEl = document.querySelector(".admin-donut");

        if (donutTotal) donutTotal.textContent = totalUsers;
        if (chartTotal) chartTotal.textContent = `${totalUsers} usuarios`;
        if (buyersEl) buyersEl.textContent = buyersCount;
        if (sellersEl) sellersEl.textContent = sellersCount;

        if (donutEl) {
            const buyerShare = totalUsers > 0 ? (buyersCount / totalUsers) * 100 : 50;
            donutEl.style.background = `conic-gradient(var(--primary) 0% ${buyerShare}%, var(--secondary) ${buyerShare}% 100%)`;
        }

        const list = document.querySelector(".admin-reports-card .admin-dashboard-list");

        if (list) {
            list.innerHTML = reports.slice(0, 4).map(report => `
                <div class="admin-dashboard-list-item">
                    <div>
                        <strong>${escape(report.id)}</strong>
                        <span>${escape(report.subject)}</span>
                    </div>
                    <span class="admin-status">${escape(report.status)}</span>
                </div>
            `).join("") || "<p>No hay reclamos registrados.</p>";
        }
    }
});