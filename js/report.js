document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const file = location.pathname.split("/").pop();

    if (file !== "reportar.html") return;

    if (!window.UPN) {
        console.error("No se encontró UPN. Revisa el orden de los scripts.");
        return;
    }

    const U = window.UPN;
    const escape = U.escapeHTML;
    const trackingList = document.querySelector("#my-reports-list");

    // Asegurar que "Mis reportes" quede marcado como activo en el sidebar
    document.querySelectorAll(".sidebar-menu a").forEach(link => {
        const href = link.getAttribute("href") || "";
        const isCurrent = href.endsWith("reportar.html");
        link.classList.toggle("active", isCurrent);
    });

    if (!trackingList) return;

    const formatReportDate = value => {
        if (!value) return "Sin fecha";
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime())
            ? value
            : parsed.toLocaleString("es-PE");
    };

    const isReportAgainstBuyer = (report, userEmail) => {
        if (!report || !userEmail) return false;
        const target = String(
            report.reportedUser ||
            report.againstEmail ||
            report.againstUser ||
            report.buyerEmail ||
            report.targetUser ||
            ""
        ).toLowerCase();
        const sender = String(report.user || report.email || report.sender || "").toLowerCase();

        if (report.againstBuyer === true) return true;
        if (target && target === userEmail && sender !== userEmail) return true;
        if (String(report.role || "").toLowerCase() === "emprendedor" && sender !== userEmail) {
            return !target || target === userEmail;
        }
        return false;
    };

    const isReportSentByBuyer = (report, userEmail) => {
        if (!report || !userEmail) return false;
        const sender = String(report.user || report.email || "").toLowerCase();
        return sender === userEmail && !isReportAgainstBuyer(report, userEmail);
    };

    const getSolutionText = report => {
        const parts = [];
        if (report.response && String(report.response).trim()) {
            parts.push(String(report.response).trim());
        }
        if (report.adminMessage && String(report.adminMessage).trim()) {
            parts.push(`Mensaje del administrador: ${String(report.adminMessage).trim()}`);
        }
        if (parts.length) return parts.join(" · ");

        const status = (report.status || "Pendiente").toLowerCase();
        if (status === "atendido") {
            return "El caso fue marcado como atendido por administración.";
        }
        if (status === "en revisión") {
            return "El equipo administrativo está revisando tu reporte.";
        }
        return "Aún sin respuesta del administrador.";
    };

    const getRepliesHtml = report => {
        const replies = Array.isArray(report.replies) ? report.replies : [];
        if (replies.length) {
            return `
                <div class="mt-2 p-2 rounded" style="background: rgba(255,255,255,0.75); border: 1px solid rgba(220,53,69,0.25);">
                    <strong class="d-block mb-1">Tus respuestas al administrador:</strong>
                    ${replies.map(r => `
                        <div class="mb-1">
                            <span>${escape(r.text || r.message || r.content || "")}</span>
                            <small class="d-block muted">${escape(formatReportDate(r.date))}</small>
                        </div>
                    `).join("")}
                </div>
            `;
        }
        if (report.buyerReply && String(report.buyerReply).trim()) {
            return `
                <div class="mt-2 p-2 rounded" style="background: rgba(255,255,255,0.75); border: 1px solid rgba(220,53,69,0.25);">
                    <strong>Tu respuesta al administrador:</strong>
                    <p class="mb-0">${escape(String(report.buyerReply).trim())}</p>
                </div>
            `;
        }
        return "";
    };

    const renderMyReports = () => {
        const session = U.current();
        const allReports = U.get().reports || [];
        const userEmail = String(session?.email || "").toLowerCase();

        const visibleReports = userEmail
            ? allReports.filter(
                item => isReportSentByBuyer(item, userEmail) || isReportAgainstBuyer(item, userEmail)
            )
            : [];

        if (!visibleReports.length) {
            trackingList.innerHTML = `<p class="muted mb-0">No tienes reportes registrados ni recibidos en este momento.</p>`;
            return;
        }

        trackingList.innerHTML = visibleReports.map(item => {
            const againstBuyer = isReportAgainstBuyer(item, userEmail);
            const status = item.status || "Pendiente";
            const reason = item.type || item.reason || "Sin motivo";
            const subject = item.subject || item.target || "Contenido de la plataforma";
            const solution = getSolutionText(item);

            const cardStyle = againstBuyer
                ? "background: #fff5f5; border: 1px solid #dc3545; color: #58151c;"
                : "background: var(--surface-soft); border: 1px solid var(--border);";

            const badgeHtml = againstBuyer
                ? `<span class="badge text-bg-danger">Reporte del emprendedor</span>`
                : `<span class="badge text-bg-secondary">Enviado por mí</span>`;

            const replyFormHtml = againstBuyer ? `
                ${getRepliesHtml(item)}
                <form class="d-grid gap-2 mt-2" data-buyer-report-reply-form="${escape(item.id)}">
                    <label for="reply-input-${escape(item.id)}" class="form-label mb-0">
                        <strong>Responder al mensaje del administrador:</strong>
                    </label>
                    <input
                        id="reply-input-${escape(item.id)}"
                        type="text"
                        name="reply"
                        maxlength="500"
                        placeholder="Escribe tu respuesta para el administrador..."
                        required>
                    <div>
                        <button type="submit" class="btn btn-sm" style="background-color: #dc3545; border-color: #dc3545; color: #fff;">
                            Responder al administrador
                        </button>
                    </div>
                </form>
            ` : "";

            return `
                <article class="p-3 rounded" style="${cardStyle}">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <div class="d-flex flex-wrap align-items-center gap-2">
                            <strong style="${againstBuyer ? "color: #b02a37;" : ""}">${escape(item.id)}</strong>
                            <span>· ${escape(reason)}</span>
                            ${badgeHtml}
                        </div>
                        <span class="order-status">${escape(status)}</span>
                    </div>
                    <p class="mb-1"><strong>Producto / Asunto:</strong> ${escape(subject)}</p>
                    ${againstBuyer && item.user ? `<p class="mb-1"><strong>Reportado por emprendedor:</strong> ${escape(item.user)}</p>` : ""}
                    <p class="mb-1"><strong>Descripción:</strong> ${escape(item.description || "")}</p>
                    <p class="mb-1" style="${againstBuyer ? "color: #842029;" : ""}"><strong>Solución / Mensaje del administrador:</strong> ${escape(solution)}</p>
                    <small class="muted">Fecha de registro: ${escape(formatReportDate(item.date))}</small>
                    ${replyFormHtml}
                </article>
            `;
        }).join("");
    };

    renderMyReports();

    trackingList.addEventListener("submit", event => {
        const replyForm = event.target.closest("[data-buyer-report-reply-form]");
        if (!replyForm) return;

        event.preventDefault();

        const session = U.current();
        if (!session || session.role !== "comprador") {
            U.toast("Debes iniciar sesión como comprador.");
            return;
        }

        const reportId = replyForm.dataset.buyerReportReplyForm;
        const input = replyForm.querySelector('[name="reply"]');
        const replyText = (input?.value || "").trim();

        if (!replyText) {
            U.toast("Escribe una respuesta antes de enviar.");
            input?.focus();
            return;
        }

        const updated = U.update(data => {
            const targetReport = (data.reports || []).find(r => String(r.id) === String(reportId));
            if (!targetReport) return;

            targetReport.replies ||= [];
            targetReport.replies.push({
                id: "RPL-" + Date.now(),
                sender: session.email,
                senderName: session.name || "Comprador",
                role: "comprador",
                text: replyText,
                date: new Date().toISOString()
            });
            targetReport.buyerReply = replyText;
        });

        if (updated === false) {
            U.toast("No se pudo guardar tu respuesta.");
            return;
        }

        if (typeof U.log === "function") {
            U.log(`Respondió al administrador en el reporte ${reportId}`, "comprador");
        }

        U.toast("Respuesta enviada al administrador.");
        renderMyReports();
    });
});