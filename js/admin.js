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

    const getSeverityBadge = severity => {
        const value = String(severity || "Media").toLowerCase();
        if (value === "alta") {
            return `<span class="severity high"><i class="bi bi-exclamation-octagon-fill" aria-hidden="true"></i>Alta</span>`;
        }
        if (value === "baja") {
            return `<span class="severity low"><i class="bi bi-info-circle-fill" aria-hidden="true"></i>Baja</span>`;
        }
        return `<span class="severity medium"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>Media</span>`;
    };

    const getStatusBadge = status => {
        const value = String(status || "Pendiente").toLowerCase();
        if (value === "atendido") {
            return `<span class="order-status status-success">${escape(status || "Atendido")}</span>`;
        }
        if (value === "rechazado") {
            return `<span class="order-status status-danger">${escape(status || "Rechazado")}</span>`;
        }
        if (value.includes("revisión") || value.includes("revision")) {
            return `<span class="order-status status-info">${escape(status || "En revisión")}</span>`;
        }
        return `<span class="order-status status-warning">${escape(status || "Pendiente")}</span>`;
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
                                <a class="report-id" href="detalle-reporte.html?id=${encodeURIComponent(report.id)}">
                                    ${escape(report.id)}
                                </a>
                            </td>
                            <td>${escape(report.type || report.reason || "Sin motivo")}</td>
                            <td>${escape(report.subject || report.target || "Sin asunto")}</td>
                            <td>${escape(formatDateLabel(report.date))}</td>
                            <td>
                                ${getSeverityBadge(report.severity)}
                                <div class="mt-1">${getStatusBadge(report.status || "Pendiente")}</div>
                                ${discharges.length ? `<small class="text-danger d-block mt-1"><strong>${discharges.length} descargo(s)</strong></small>` : ""}
                            </td>
                        </tr>
                    `;
                }).join("")
                : '<tr><td colspan="5">No hay reportes registrados.</td></tr>';
        }
    }

    // DETALLE Y ATENCIÓN DE REPORTE
    if (file === "detalle-reporte.html") {
        const id = new URLSearchParams(location.search).get("id");
        const main = document.querySelector(".panel-content");

        const renderDetalle = () => {
            if (!main) return;
            const db = UPN.get();
            const report = (db.reports || []).find(item => String(item.id) === String(id));
            const product = report?.productId
                ? (db.products || []).find(p => String(p.id) === String(report.productId))
                : null;

            let box = main.querySelector("#admin-report-detail-card");
            if (!box) {
                box = document.createElement("section");
                box.id = "admin-report-detail-card";
                box.className = "mt-3";
                main.append(box);
            }

            if (!report) {
                box.innerHTML = `
                    <div class="content-card">
                        <h2>Reporte no encontrado</h2>
                        <p class="muted">No se encontró el reporte seleccionado.</p>
                        <a href="reportes.html" class="btn">Volver a reportes</a>
                    </div>
                `;
                return;
            }

            const discharges = getReportDischarges(report);

            box.innerHTML = `
                <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                    <a href="reportes.html" class="btn btn-sm btn-outline">
                        <i class="bi bi-arrow-left me-1" aria-hidden="true"></i>Volver a reportes
                    </a>
                    <div class="d-flex align-items-center gap-2">
                        <span class="report-id">#${escape(report.id)}</span>
                        ${getSeverityBadge(report.severity)}
                        ${getStatusBadge(report.status || "Pendiente")}
                    </div>
                </div>

                <div class="report-detail">
                    <div>
                        <article class="content-card mb-3">
                            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 pb-3 mb-3 border-bottom">
                                <div>
                                    <span class="eyebrow">Expediente de moderación</span>
                                    <h2 class="h4 mb-1">${escape(report.type || report.reason || "Sin motivo")}</h2>
                                    <p class="muted mb-0">Asunto: <strong>${escape(report.subject || report.target || "Sin asunto")}</strong></p>
                                </div>
                                <small class="text-muted">${escape(formatDateLabel(report.date))}</small>
                            </div>

                            <div class="mb-3">
                                <h3 class="h6 text-uppercase text-muted mb-1">Descripción del incidente</h3>
                                <p class="mb-0">${escape(report.description || "Sin descripción detallada.")}</p>
                            </div>

                            <div class="row g-2 pt-2 border-top small">
                                <div class="col-sm-6">
                                    <strong>Reportado por:</strong> ${escape(report.user || "Usuario")}
                                </div>
                                ${report.reportedUser ? `
                                    <div class="col-sm-6">
                                        <strong>Usuario reportado:</strong> ${escape(report.reportedUser)}
                                    </div>
                                ` : ""}
                                ${report.orderId ? `
                                    <div class="col-sm-6">
                                        <strong>Pedido asociado:</strong> #${escape(report.orderId)}
                                    </div>
                                ` : ""}
                                ${report.attendedAt ? `
                                    <div class="col-sm-6">
                                        <strong>Última atención:</strong> ${escape(formatDateLabel(report.attendedAt))}
                                    </div>
                                ` : ""}
                            </div>
                        </article>

                        ${product ? `
                            <article class="report-product mb-3">
                                ${product.image
                                    ? `<img src="${escape(product.image)}" alt="${escape(product.name)}">`
                                    : `<div class="photo-upload">Sin foto</div>`
                                }
                                <div>
                                    <span class="eyebrow">Producto vinculado</span>
                                    <h3 class="h6 mb-1">${escape(product.name)}</h3>
                                    <p class="mb-1">${escape(product.description || "")}</p>
                                    <p class="mb-0"><strong>Emprendimiento:</strong> ${escape(product.seller || product.sellerEmail || "")}</p>
                                </div>
                            </article>
                        ` : ""}

                        <article class="report-evidence">
                            <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
                                <h3 class="h6 mb-0">
                                    <i class="bi bi-chat-square-text me-1" aria-hidden="true"></i>
                                    Descargos y mensajes (${discharges.length})
                                </h3>
                            </div>
                            ${discharges.length
                                ? discharges.map(d => `
                                    <div class="admin-notice danger mb-2">
                                        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                                            <div>
                                                <strong>${escape(d.sender)}</strong>
                                                ${d.role ? `<span class="badge text-bg-danger ms-1">${escape(d.role)}</span>` : ""}
                                            </div>
                                            ${d.date ? `<small>${escape(formatDateLabel(d.date))}</small>` : ""}
                                        </div>
                                        <p class="mb-0">${escape(d.text)}</p>
                                    </div>
                                `).join("")
                                : `<div class="admin-notice mb-0">Aún no hay descargos enviados por el comprador o el emprendedor en este reporte.</div>`
                            }
                        </article>
                    </div>

                    <aside class="admin-decision">
                        <h2>Resolución del administrador</h2>
                        <p>Actualiza el estado del caso y registra la respuesta que verá el usuario.</p>

                        <div class="decision-action">
                            <label for="report-status" class="form-label fw-bold small">Estado del reporte</label>
                            <select id="report-status" class="form-select mb-2">
                                <option value="Pendiente">Pendiente</option>
                                <option value="En revisión">En revisión</option>
                                <option value="Atendido">Atendido</option>
                                <option value="Rechazado">Rechazado</option>
                            </select>
                        </div>

                        <div class="decision-action">
                            <label for="report-admin-response" class="form-label fw-bold small">Solución / Mensaje de seguimiento</label>
                            <textarea id="report-admin-response" class="form-control mb-2" rows="4" placeholder="Escribe tu respuesta o resolución del caso...">${escape(report.response || report.adminMessage || "")}</textarea>
                        </div>

                        <div class="decision-action">
                            <button class="btn" id="save-report-status" type="button">
                                <i class="bi bi-check2-circle me-1" aria-hidden="true"></i>
                                Guardar atención
                            </button>
                        </div>
                    </aside>
                </div>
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
                    const currentReport = (database.reports || []).find(item => String(item.id) === String(id));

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
                    UPN.toast("No se encontró el reporte.");
                    return;
                }

                UPN.log("Atendió el reporte " + id + ": " + newStatus, "Administrador");
                UPN.toast("Atención del reporte guardada correctamente.");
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
            `).join("") || "<p>No hay reportes registrados.</p>";
        }
    }
});
