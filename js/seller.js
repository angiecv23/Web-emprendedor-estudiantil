document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    if (!window.UPN) {
        console.error("No se ha cargado core.js.");
        return;
    }

    const U = window.UPN;
    const file = location.pathname.split("/").pop();
    const session = U.current();

    if (!U.requireRole("emprendedor")) return;

    const email = session.email;
    const $ = selector => document.querySelector(selector);
    const $$ = selector => [...document.querySelectorAll(selector)];
    const escape = U.escapeHTML;

    const sellerProfile = () => U.currentSeller() || {};

    const getOwnProduct = id => {
        return (U.get().products || []).find(product =>
            String(product.id) === String(id) &&
            product.sellerEmail === email
        );
    };

    const getOrderProofData = order => {
        return order?.paymentProof || order?.proof || "";
    };

    const askConfirmation = ({
        title = "Confirmar acción",
        message = "¿Estás seguro de que deseas continuar?",
        confirmText = "Confirmar",
        onConfirm
    }) => {
        const modalEl = $("#confirmActionModal") || $("#retirarProductoModal") || $("#sellerConfirmModal");
        const titleEl = modalEl?.querySelector(".modal-title");
        const messageEl = $("#confirm-action-message") || $("#retirar-producto-texto") || $("#seller-confirm-message");
        const acceptBtn = $("#confirm-action-accept") || $("#confirmar-retirar-producto") || $("#seller-confirm-accept");

        if (!modalEl || !acceptBtn || typeof bootstrap === "undefined") {
            if (typeof onConfirm === "function") {
                onConfirm();
            }
            return;
        }

        if (titleEl) {
            titleEl.innerHTML = `<i class="bi bi-exclamation-triangle-fill text-danger me-2"></i>${escape(title)}`;
        }
        if (messageEl) {
            messageEl.textContent = message;
        }

        const freshAcceptBtn = acceptBtn.cloneNode(true);
        freshAcceptBtn.textContent = confirmText;
        acceptBtn.parentNode.replaceChild(freshAcceptBtn, acceptBtn);

        const modalInstance = bootstrap.Modal.getOrCreateInstance(modalEl);

        freshAcceptBtn.addEventListener("click", () => {
            modalInstance.hide();
            if (typeof onConfirm === "function") {
                onConfirm();
            }
        }, { once: true });

        modalInstance.show();
    };

    const openProofModal = (order, proofData) => {
        if (!proofData) {
            U.toast("Este pedido no tiene comprobante adjunto.");
            return;
        }

        const modalEl = $("#proofModal");
        const bodyEl = $("#proof-modal-body");

        const proofStr = String(proofData);
        const isPdf = proofStr.startsWith("data:application/pdf") || /\.pdf(\?|$)/i.test(proofStr);
        const isImage =
            proofStr.startsWith("data:image/") ||
            /\.(png|jpe?g|webp|gif)(\?|$)/i.test(proofStr);

        const contentHtml = isPdf
            ? `
                <div class="d-grid gap-2">
                    <iframe src="${escape(proofStr)}"
                        title="Comprobante del pedido #${escape(order.id)}"
                        style="width:100%;height:65vh;border:1px solid var(--border);border-radius:10px;"></iframe>
                    <a href="${escape(proofStr)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
                        Abrir comprobante en nueva pestaña
                    </a>
                </div>
            `
            : isImage
                ? `
                    <div class="text-center">
                        <img src="${escape(proofStr)}"
                            alt="Comprobante del pedido #${escape(order.id)}"
                            style="max-width:100%;max-height:70vh;object-fit:contain;border-radius:10px;border:1px solid var(--border);">
                    </div>
                `
                : `
                    <div class="d-grid gap-2">
                        <p class="mb-0">Comprobante adjunto del pedido <strong>#${escape(order.id)}</strong>.</p>
                        <a href="${escape(proofStr)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
                            Abrir comprobante en nueva pestaña
                        </a>
                    </div>
                `;

        if (modalEl && bodyEl && typeof bootstrap !== "undefined") {
            bodyEl.innerHTML = contentHtml;
            bootstrap.Modal.getOrCreateInstance(modalEl).show();
        } else {
            window.open(proofStr, "_blank", "noopener,noreferrer");
        }
    };

    const formatDate = value => {
        if (!value) return "Sin fecha";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return value;

        return date.toLocaleDateString("es-PE", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    };

    const formatDateTime = value => {
        if (!value) return "";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return value;

        return date.toLocaleString("es-PE");
    };

    const getDefaultSchedule = (minutesAhead = 5) => {
        const now = new Date(Date.now() + minutesAhead * 60 * 1000);
        const pad = n => String(n).padStart(2, "0");
        return {
            date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
            time: `${pad(now.getHours())}:${pad(now.getMinutes())}`
        };
    };

    const statusClass = status => {
        const normalized = String(status || "").toLowerCase();

        if (
            normalized.includes("rechazado") ||
            normalized.includes("solicitado")
        ) {
            return "status-danger";
        }

        if (
            normalized.includes("completado") ||
            normalized.includes("aprobado") ||
            normalized.includes("aceptado")
        ) {
            return "status-success";
        }

        if (
            normalized.includes("pendiente") ||
            normalized.includes("validación")
        ) {
            return "status-warning";
        }

        return "status-info";
    };

    const isOrderPaid = order => {
        const p = String(order.paymentStatus || "").toLowerCase();
        const s = String(order.status || "").toLowerCase();
        return (
            p.includes("aprobado") ||
            p.includes("confirmado") ||
            p.includes("pagado") ||
            s.includes("pago validado") ||
            s.includes("pago confirmado") ||
            s.includes("listo") ||
            s.includes("entregado") ||
            s.includes("completado")
        );
    };

    const isOrderRejected = order => {
        const p = String(order.paymentStatus || "").toLowerCase();
        const s = String(order.status || "").toLowerCase();
        return p.includes("rechazado") || s.includes("rechazado");
    };

    const isOrderCompleted = order => {
        const s = String(order.status || "").toLowerCase();
        return (
            s.includes("completado") ||
            s.includes("recepción confirmada")
        );
    };

    const updateHeader = () => {
        const profile = sellerProfile();
        const name = profile.businessName || session.businessName || session.name;

        const header = $("#seller-header-name");
        const topbarUser = $(".topbar-user span");
        const topbarAvatar = $(".topbar-user .user-avatar");

        if (header) {
            header.textContent = name || "Mi emprendimiento";
        }
        if (topbarUser && name) {
            topbarUser.textContent = name;
        }
        if (topbarAvatar && name) {
            topbarAvatar.textContent = name.trim().charAt(0).toUpperCase() || "E";
        }
    };

    updateHeader();

    const saveProfile = form => {
        const profile = {
            businessName: form.querySelector('[name="businessName"]')?.value.trim() || "",
            category: form.querySelector('[name="category"]')?.value || "Otros",
            description: form.querySelector('[name="description"]')?.value.trim() || "",
            contactEmail: form.querySelector('[name="contactEmail"]')?.value.trim() || email,
            phone: form.querySelector('[name="phone"]')?.value.trim() || "",
            yapeNumber: form.querySelector('[name="yapeNumber"]')?.value.trim() || "",
            campus: form.querySelector('[name="campus"]')?.value || "",
            meetingPoint: form.querySelector('[name="meetingPoint"]')?.value || "",
            meetingReference: form.querySelector('[name="meetingReference"]')?.value.trim() || ""
        };

        if (!profile.businessName || !profile.description || !profile.contactEmail) {
            U.toast("Completa los campos obligatorios.");
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.contactEmail)) {
            U.toast("Ingresa un correo electrónico válido.");
            return;
        }

        const saved = U.saveSellerProfile(profile);

        if (saved) {
            updateHeader();
        }
    };

    // DASHBOARD DEL EMPRENDEDOR (inicio.html)
    if (file === "inicio.html") {
        const ownProducts = (typeof U.getSellerProducts === "function" ? U.getSellerProducts() : [])
            .filter(product => product.active !== false);

        const sellerOrders = typeof U.getSellerOrders === "function" ? (U.getSellerOrders() || []) : [];

        const completedSalesAmount = sellerOrders
            .filter(order => isOrderCompleted(order))
            .reduce((sum, order) => sum + (Number(order.total) || 0), 0);

        const totalProductsEl = $("#entrepreneur-total-products");
        const totalOrdersEl = $("#entrepreneur-total-orders");
        const totalSalesEl = $("#entrepreneur-total-sales");

        if (totalProductsEl) totalProductsEl.textContent = ownProducts.length;
        if (totalOrdersEl) totalOrdersEl.textContent = sellerOrders.length;
        if (totalSalesEl) totalSalesEl.textContent = U.money(completedSalesAmount);

        const orderListEl = $("#entrepreneur-order-list");
        if (orderListEl) {
            if (!sellerOrders.length) {
                orderListEl.innerHTML = `<p class="muted mb-0">Aún no has recibido pedidos.</p>`;
            } else {
                orderListEl.innerHTML = sellerOrders.slice(0, 4).map(order => `
                    <div class="entrepreneur-order-item d-flex justify-content-between align-items-center gap-2">
                        <div>
                            <strong>${escape(order.name || "Producto")}</strong>
                            <small class="d-block text-muted">
                                #${escape(order.id)} · ${escape(order.buyerName || order.buyer || "Comprador")} · ${U.money(order.total)}
                            </small>
                        </div>
                        <a href="detalle-pedido.html?id=${encodeURIComponent(order.id)}" class="btn btn-sm btn-outline">
                            Ver
                        </a>
                    </div>
                `).join("");
            }
        }

        const activityListEl = $("#entrepreneur-activity-list");
        if (activityListEl) {
            const db = U.get();
            const allActivity = Array.isArray(db.activity) ? db.activity : [];
            const sellerEmailLower = String(email || "").toLowerCase();

            const sellerActivity = allActivity.filter(item => {
                const role = String(item?.role || "").toLowerCase();
                const actor = String(item?.user || item?.email || "").toLowerCase();
                return role === "emprendedor" || (sellerEmailLower && actor === sellerEmailLower);
            });

            if (sellerActivity.length) {
                activityListEl.innerHTML = sellerActivity.slice(0, 4).map(item => `
                    <div class="entrepreneur-activity-item">
                        <span class="entrepreneur-activity-dot" aria-hidden="true"></span>
                        <div class="entrepreneur-activity-content">
                            <strong>${escape(item.text || "Movimiento del negocio")}</strong>
                            <p>${escape(item.detail || "Movimiento en tu cuenta de emprendedor.")}</p>
                            <small>${escape(formatDateTime(item.date) || "Reciente")}</small>
                        </div>
                    </div>
                `).join("");
            } else if (sellerOrders.length) {
                activityListEl.innerHTML = sellerOrders.slice(0, 3).map(order => `
                    <div class="entrepreneur-activity-item">
                        <span class="entrepreneur-activity-dot" aria-hidden="true"></span>
                        <div class="entrepreneur-activity-content">
                            <strong>Pedido #${escape(order.id)} · ${escape(order.status || "Pendiente")}</strong>
                            <p>${escape(order.name || "Producto")} · ${escape(order.buyerName || order.buyer || "Comprador")}</p>
                            <small>${escape(formatDateTime(order.date) || "Reciente")}</small>
                        </div>
                    </div>
                `).join("");
            } else {
                activityListEl.innerHTML = `<p class="muted mb-0">Sin movimientos recientes en tu emprendimiento.</p>`;
            }
        }
    }

    // MIS REPORTES DEL EMPRENDEDOR (reportar.html)
    if (file === "reportar.html") {
        const reportsContainer = $("#seller-reports-list");

        const isReportAgainstSeller = rep => {
            if (!rep || !email) return false;
            const target = String(
                rep.reportedUser ||
                rep.sellerEmail ||
                rep.againstEmail ||
                rep.againstUser ||
                rep.targetUser ||
                ""
            ).toLowerCase();
            const sender = String(rep.user || rep.email || rep.sender || "").toLowerCase();

            if (rep.againstSeller === true) return true;
            if (target && target === email.toLowerCase() && sender !== email.toLowerCase()) return true;
            if (String(rep.role || "").toLowerCase() === "comprador" && target === email.toLowerCase()) return true;
            return false;
        };

        const isReportSentBySeller = rep => {
            if (!rep || !email) return false;
            const sender = String(rep.user || rep.email || "").toLowerCase();
            return sender === email.toLowerCase() && !isReportAgainstSeller(rep);
        };

        const getAdminResponseText = rep => {
            const parts = [];
            if (rep.response && String(rep.response).trim()) parts.push(String(rep.response).trim());
            if (rep.adminMessage && String(rep.adminMessage).trim()) {
                parts.push(`Mensaje del administrador: ${String(rep.adminMessage).trim()}`);
            }
            return parts.length ? parts.join(" · ") : "Sin respuesta del administrador por el momento.";
        };

        const renderSellerReports = () => {
            if (!reportsContainer) return;

            const allReports = U.get().reports || [];
            const mineOrAgainstMe = allReports.filter(
                rep => isReportSentBySeller(rep) || isReportAgainstSeller(rep)
            );

            if (!mineOrAgainstMe.length) {
                reportsContainer.innerHTML = `<p class="muted mb-0">No tienes reportes enviados ni recibidos.</p>`;
                return;
            }

            reportsContainer.innerHTML = mineOrAgainstMe.map(rep => {
                const againstMe = isReportAgainstSeller(rep);
                const status = rep.status || "Pendiente";
                const reason = rep.type || rep.reason || "Sin motivo";
                const subject = rep.subject || rep.target || "Reporte de plataforma";
                const replies = Array.isArray(rep.replies) ? rep.replies : [];

                const cardStyle = againstMe
                    ? "background: #fff5f5; border: 1px solid #dc3545; color: #58151c;"
                    : "background: var(--surface-soft); border: 1px solid var(--border);";

                const badge = againstMe
                    ? `<span class="badge text-bg-danger">Reporte en mi contra</span>`
                    : `<span class="badge text-bg-secondary">Creado por mí</span>`;

                const repliesHtml = replies.length
                    ? `
                        <div class="mt-2 p-2 rounded" style="background: rgba(255,255,255,0.8); border: 1px solid rgba(220,53,69,0.25);">
                            <strong class="d-block mb-1">Mis descargos / mensajes enviados al administrador:</strong>
                            ${replies.map(r => `
                                <div class="mb-1">
                                    <span>${escape(r.text || r.message || "")}</span>
                                    <small class="d-block text-muted">${escape(formatDateTime(r.date))}</small>
                                </div>
                            `).join("")}
                        </div>
                    `
                    : (rep.sellerReply ? `
                        <div class="mt-2 p-2 rounded" style="background: rgba(255,255,255,0.8); border: 1px solid rgba(220,53,69,0.25);">
                            <strong>Mi descargo al administrador:</strong>
                            <p class="mb-0">${escape(String(rep.sellerReply))}</p>
                        </div>
                    ` : "");

                const dischargeFormHtml = againstMe ? `
                    ${repliesHtml}
                    <form class="d-grid gap-2 mt-2" data-seller-discharge-form="${escape(rep.id)}">
                        <label for="discharge-${escape(rep.id)}" class="form-label mb-0">
                            <strong>Enviar mensaje o descargo al administrador:</strong>
                        </label>
                        <input id="discharge-${escape(rep.id)}"
                            type="text"
                            name="discharge"
                            maxlength="500"
                            placeholder="Escribe tu descargo o respuesta para el administrador..."
                            required>
                        <div>
                            <button type="submit"
                                class="btn btn-sm"
                                style="background-color: #dc3545; border-color: #dc3545; color: #ffffff;">
                                Enviar descargo al admin
                            </button>
                        </div>
                    </form>
                ` : "";

                return `
                    <article class="p-3 rounded" style="${cardStyle}">
                        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                            <div class="d-flex flex-wrap align-items-center gap-2">
                                <strong style="${againstMe ? "color: #b02a37;" : ""}">${escape(rep.id)}</strong>
                                <span>· ${escape(reason)}</span>
                                ${badge}
                            </div>
                            <span class="order-status ${statusClass(status)}">${escape(status)}</span>
                        </div>
                        <p class="mb-1"><strong>Asunto:</strong> ${escape(subject)}</p>
                        <p class="mb-1"><strong>Descripción:</strong> ${escape(rep.description || "")}</p>
                        <p class="mb-1" style="${againstMe ? "color: #842029;" : ""}"><strong>Solución / Mensaje del administrador:</strong> ${escape(getAdminResponseText(rep))}</p>
                        <small class="text-muted">Fecha: ${escape(formatDateTime(rep.date))}</small>
                        ${dischargeFormHtml}
                    </article>
                `;
            }).join("");
        };

        renderSellerReports();

        reportsContainer?.addEventListener("submit", event => {
            const dischargeForm = event.target.closest("[data-seller-discharge-form]");
            if (!dischargeForm) return;
            event.preventDefault();

            const reportId = dischargeForm.dataset.sellerDischargeForm;
            const input = dischargeForm.querySelector('[name="discharge"]');
            const text = (input?.value || "").trim();

            if (!text) {
                U.toast("Escribe tu descargo antes de enviar.");
                input?.focus();
                return;
            }

            const saved = U.update(data => {
                const target = (data.reports || []).find(r => String(r.id) === String(reportId));
                if (!target) return;
                target.replies ||= [];
                target.replies.push({
                    id: "DSC-" + Date.now(),
                    sender: email,
                    senderName: session.name || "Emprendedor",
                    role: "emprendedor",
                    text,
                    date: new Date().toISOString()
                });
                target.sellerReply = text;
            });

            if (saved === false) {
                U.toast("No se pudo enviar el descargo.");
                return;
            }

            U.log(`Envió descargo al administrador en el reporte ${reportId}`, "Emprendedor");
            U.toast("Descargo enviado al administrador.");
            renderSellerReports();
        });
    }

    // Perfil del emprendimiento

    if (file === "perfil-negocio.html" || file === "negocio.html") {
        const form = $("#seller-profile-form") || $("form");

        if (form) {
            const profile = sellerProfile();

            Object.entries(profile).forEach(([name, value]) => {
                const field = form.querySelector(`[name="${name}"]`);

                if (field) {
                    field.value = value ?? "";
                }
            });

            form.addEventListener("submit", event => {
                event.preventDefault();
                saveProfile(form);
            });
        }
    }

    // Publicación y edición de productos

    if (file === "publicar-producto.html" || file === "publicar.html") {
        const form = $("#product-form") || $("form");

        if (form) {
            const params = new URLSearchParams(location.search);
            const editId = params.get("editar");

            const idInput = $("#product-id");
            const nameInput = $("#nombre-producto");
            const categoryInput = $("#categoria-producto");
            const descriptionInput = $("#descripcion-producto");
            const priceInput = $("#precio-producto");
            const stockInput = $("#stock-producto");
            const imageInput = $("#imagen-producto") || form.querySelector('input[type="file"]');
            const imagePreview = $("#image-preview");
            const previewContainer = $("#image-preview-container");
            const imageMessage = $("#image-message");
            const changeImageButton = $("#change-image-button");
            const saveButton = $("#save-product-button") || form.querySelector('button[type="submit"]');

            let existingProduct = null;
            let currentImage = "";
            let pendingImage = null;

            const showImage = image => {
                if (!image) {
                    if (imagePreview) imagePreview.removeAttribute("src");
                    if (previewContainer) previewContainer.hidden = true;

                    if (imageMessage) {
                        imageMessage.textContent = "Todavía no has seleccionado una fotografía.";
                    }

                    return;
                }

                if (imagePreview) imagePreview.src = image;
                if (previewContainer) previewContainer.hidden = false;

                if (imageMessage) {
                    imageMessage.textContent = "Fotografía del producto";
                }
            };

            if (!nameInput || !categoryInput || !descriptionInput || !priceInput || !stockInput) {
                U.toast("No se encontraron todos los campos del formulario.");
                return;
            }

            if (editId) {
                existingProduct = getOwnProduct(editId);

                if (!existingProduct || existingProduct.active === false) {
                    U.toast("No tienes permiso para editar este producto.");

                    setTimeout(() => {
                        location.href = "catalogo.html";
                    }, 900);

                    return;
                }

                if (idInput) idInput.value = existingProduct.id;

                nameInput.value = existingProduct.name || "";
                categoryInput.value = existingProduct.category || "Otros";
                descriptionInput.value = existingProduct.description || "";
                priceInput.value = existingProduct.price ?? "";
                stockInput.value = existingProduct.stock ?? 0;

                currentImage = existingProduct.image || "";
                showImage(currentImage);

                const title = $("#form-title");
                const description = $("#form-description");

                if (title) title.textContent = "Editar producto";

                if (description) {
                    description.textContent =
                        "Modifica los datos de tu producto. La fotografía actual se conservará si no seleccionas otra.";
                }

                if (saveButton) {
                    saveButton.textContent = "Guardar cambios";
                }
            } else {
                showImage("");

                if (saveButton) {
                    saveButton.textContent = "Publicar producto";
                }
            }

            if (changeImageButton && imageInput) {
                changeImageButton.addEventListener("click", () => {
                    imageInput.click();
                });
            }

            if (imageInput) {
                imageInput.addEventListener("change", () => {
                    const imageFile = imageInput.files?.[0];

                    if (!imageFile) return;

                    if (!["image/jpeg", "image/png", "image/webp"].includes(imageFile.type)) {
                        U.toast("Selecciona una imagen JPG, PNG o WEBP.");
                        imageInput.value = "";
                        return;
                    }

                    if (imageFile.size > 2 * 1024 * 1024) {
                        U.toast("La imagen no debe superar 2 MB.");
                        imageInput.value = "";
                        return;
                    }

                    const reader = new FileReader();

                    reader.onload = () => {
                        pendingImage = reader.result;
                        showImage(pendingImage);
                    };

                    reader.onerror = () => {
                        U.toast("No se pudo leer la fotografía.");
                        imageInput.value = "";
                    };

                    reader.readAsDataURL(imageFile);
                });
            }

            form.addEventListener("submit", event => {
                event.preventDefault();

                const name = nameInput.value.trim();
                const category = categoryInput.value;
                const description = descriptionInput.value.trim();
                const price = Number(priceInput.value);
                const stock = Number(stockInput.value);

                if (!name || !category || !description) {
                    U.toast("Completa todos los campos obligatorios.");
                    return;
                }

                if (!Number.isFinite(price) || price <= 0) {
                    U.toast("Ingresa un precio válido.");
                    return;
                }

                if (!Number.isInteger(stock) || stock < 0) {
                    U.toast("Ingresa una cantidad de stock válida.");
                    return;
                }

                const imageToSave = pendingImage !== null
                    ? pendingImage
                    : currentImage;

                if (!imageToSave) {
                    U.toast("Debes seleccionar una fotografía para el producto.");
                    return;
                }

                const profile = sellerProfile();

                const product = {
                    id: existingProduct ? existingProduct.id : undefined,
                    name,
                    category,
                    description,
                    price,
                    stock,
                    image: imageToSave,
                    seller: profile.businessName || session.name || "Emprendimiento UPN",
                    sellerEmail: email,
                    active: true
                };

                const saved = U.saveProduct(product);

                if (!saved) return;

                U.log(
                    existingProduct
                        ? "Producto actualizado: " + name
                        : "Producto publicado: " + name,
                    "Emprendedor"
                );

                U.toast(
                    existingProduct
                        ? "Producto actualizado correctamente."
                        : "Producto publicado correctamente."
                );

                if (saveButton) saveButton.disabled = true;

                setTimeout(() => {
                    location.href = "catalogo.html";
                }, 700);
            });
        }
    }

    // Catálogo privado del emprendedor

    if (file === "catalogo.html") {
        const grid = $(".product-grid");

        if (grid) {
            const renderProducts = () => {
                const products = U.getSellerProducts().filter(
                    product => product.active !== false
                );

                grid.innerHTML = products.length
                    ? products.map(product => `
                        <article class="product-card" data-product-id="${escape(product.id)}">
                            <div class="product-body">
                                ${product.image
                                    ? `<img src="${escape(product.image)}"
                                        alt="${escape(product.name)}"
                                        style="width:100%;height:170px;object-fit:cover;border-radius:12px">`
                                    : `<div class="photo-upload">Sin fotografía</div>`
                                }

                                <span class="product-category">
                                    ${escape(product.category || "Otros")}
                                </span>

                                <h3>${escape(product.name)}</h3>

                                <p class="muted">${escape(product.description || "")}</p>

                                <strong class="price">${U.money(product.price)}</strong>

                                <p><strong>Stock:</strong> ${Number(product.stock) || 0} unidades</p>

                                <p>
                                    <strong>Disponibilidad:</strong>
                                    <span class="${Number(product.stock) > 0 ? "text-success" : "text-danger"}">
                                        ${Number(product.stock) > 0 ? "Disponible" : "Sin stock"}
                                    </span>
                                </p>

                                <div class="d-flex flex-wrap gap-2 mt-3">
                                    <button type="button"
                                        class="btn btn-outline"
                                        data-edit-product="${escape(product.id)}">
                                        Editar
                                    </button>

                                    <button type="button"
                                        class="btn btn-delete-product"
                                        data-delete-product="${escape(product.id)}">
                                        Retirar
                                    </button>
                                </div>
                            </div>
                        </article>
                    `).join("")
                    : `
                        <div class="content-card">
                            <h3>Aún no tienes productos publicados</h3>
                            <p>Publica tu primer producto para que los compradores puedan encontrarlo.</p>
                            <a href="publicar-producto.html" class="btn">
                                Publicar producto
                            </a>
                        </div>
                    `;
            };

            renderProducts();

            grid.addEventListener("click", event => {
                const editButton = event.target.closest("[data-edit-product]");
                const deleteButton = event.target.closest("[data-delete-product]");

                if (editButton) {
                    const id = editButton.dataset.editProduct;
                    const product = getOwnProduct(id);

                    if (!product || product.active === false) {
                        U.toast("No tienes permiso para editar este producto.");
                        return;
                    }

                    location.href =
                        `publicar-producto.html?editar=${encodeURIComponent(id)}`;

                    return;
                }

                if (deleteButton) {
                    const id = deleteButton.dataset.deleteProduct;
                    const product = getOwnProduct(id);

                    if (!product || product.active === false) {
                        U.toast("No tienes permiso para retirar este producto.");
                        return;
                    }

                    askConfirmation({
                        title: "Retirar producto",
                        message: `¿Estás seguro de que deseas quitar "${product.name}" de tu catálogo?`,
                        confirmText: "Sí, quitar producto",
                        onConfirm: () => {
                            if (!U.deleteProduct(id)) return;

                            U.log("Producto retirado: " + product.name, "Emprendedor");
                            U.toast("Producto retirado del catálogo.");

                            renderProducts();
                        }
                    });
                }
            });
        }
    }

    // Gestión de pedidos recibidos (redirecciona a detalle-pedido.html)

    if (file === "pedidos.html") {
        const container = $("#seller-orders-container");
        const filter = $("#seller-order-filter");

        const renderOrders = () => {
            if (!container) return;

            const selectedFilter = filter?.value || "todos";
            let orders = U.getSellerOrders();

            if (selectedFilter === "pagos") {
                orders = orders.filter(order => !isOrderPaid(order) && !isOrderRejected(order));
            } else if (selectedFilter === "coordinacion") {
                orders = orders.filter(order => isOrderPaid(order) && !isOrderCompleted(order));
            } else if (selectedFilter === "completados") {
                orders = orders.filter(order => isOrderCompleted(order));
            }

            if (!orders.length) {
                container.innerHTML = `
                    <div class="content-card">
                        <h3>No hay pedidos para mostrar</h3>
                        <p>Cuando recibas pedidos, aparecerán en tu historial.</p>
                    </div>
                `;
                return;
            }

            container.innerHTML = orders.map(order => `
                <article class="order-card" data-order-id="${escape(order.id)}">
                    ${order.image
                        ? `<img src="${escape(order.image)}" alt="${escape(order.name)}">`
                        : `<div class="photo-upload p-2">Sin foto</div>`
                    }

                    <div class="order-details">
                        <small class="text-muted d-block">#${escape(order.id)}</small>
                        <h3>${escape(order.name)}</h3>
                        <p><strong>Comprador:</strong> ${escape(order.buyerName || order.buyer)} · <strong>Total:</strong> ${U.money(order.total)}</p>
                        <small class="text-muted">Fecha: ${formatDateTime(order.date)}</small>
                    </div>

                    <span class="order-status ${statusClass(order.status)}">
                        ${escape(order.status || "Pendiente")}
                    </span>

                    <div class="order-actions">
                        <a class="btn btn-outline"
                            href="detalle-pedido.html?id=${encodeURIComponent(order.id)}">
                            <i class="bi bi-eye"></i> Ver detalle
                        </a>
                    </div>
                </article>
            `).join("");
        };

        if (container) {
            renderOrders();

            if (filter) {
                filter.addEventListener("change", renderOrders);
            }
        }

        const totalOrders = U.getSellerOrders();
        const total = $("#seller-total-orders");
        const pendingPayments = $("#seller-pending-payments");
        const pendingDeliveries = $("#seller-pending-deliveries");

        if (total) total.textContent = totalOrders.length;

        if (pendingPayments) {
            pendingPayments.textContent = totalOrders.filter(
                order => !isOrderPaid(order) && !isOrderRejected(order)
            ).length;
        }

        if (pendingDeliveries) {
            pendingDeliveries.textContent = totalOrders.filter(
                order => isOrderPaid(order) && !isOrderCompleted(order)
            ).length;
        }
    }

    // Página dedicada: detalle-pedido.html

    if (file === "detalle-pedido.html") {
        const container = $("#order-detail-container");
        const params = new URLSearchParams(location.search);
        const orderId = params.get("id");
        let pendingDecision = null;
        let reportClientFormOpen = false;

        const renderOrderDetail = () => {
            if (!container) return;

            const orders = U.getSellerOrders();
            const order = orders.find(item => String(item.id) === String(orderId));

            if (!order) {
                container.innerHTML = `
                    <h2>Pedido no encontrado</h2>
                    <p class="muted">No se encontró el pedido solicitado o no pertenece a tu cuenta.</p>
                    <a href="pedidos.html" class="btn">Volver a pedidos recibidos</a>
                `;
                return;
            }

            const statusNormalized = String(order.status || "").toLowerCase();
            const isPaid = isOrderPaid(order);
            const isRejected = isOrderRejected(order);
            const canValidate = !isPaid && !isRejected;
            const proofData = getOrderProofData(order);
            const buyerLabel = order.buyerName || order.buyer || "Comprador";

            const canCoordinate =
                isPaid &&
                !["completado", "entregado", "pendiente de confirmación", "recepción confirmada"].some(s =>
                    statusNormalized.includes(s)
                );

            const canMarkDelivered =
                isPaid &&
                !statusNormalized.includes("entregado") &&
                !statusNormalized.includes("pendiente de confirmación") &&
                !statusNormalized.includes("completado");

            const schedule = getDefaultSchedule(5);
            const profile = sellerProfile();
            const defaultPlace = order.meetingPoint || profile.meetingPoint || "";
            const defaultRef = order.meetingReference || profile.meetingReference || "";
            const defaultDate = order.deliveryDate || schedule.date;
            const defaultTime = order.deliveryTime || schedule.time;

            const messages = typeof U.getOrderMessages === "function"
                ? (U.getOrderMessages(order.id) || [])
                : (Array.isArray(order.messages) ? order.messages : []);

            container.innerHTML = `
                <div class="d-grid gap-4">
                    <div class="d-flex justify-content-between align-items-start flex-wrap gap-3 pb-3 border-bottom">
                        <div>
                            <small class="text-muted d-block">Pedido #${escape(order.id)}</small>
                            <h2 class="h4 mb-1">${escape(order.name || "Detalle del pedido")}</h2>
                            <p class="mb-1"><strong>Comprador:</strong> ${escape(buyerLabel)}</p>
                            <small class="text-muted">Fecha: ${formatDateTime(order.date)}</small>
                        </div>
                        <span class="order-status ${statusClass(order.status)}">
                            ${escape(order.status || "Pendiente")}
                        </span>
                    </div>

                    <div class="seller-order-details">
                        <p><strong>Cantidad:</strong> ${Number(order.quantity) || 0}</p>
                        <p><strong>Precio unitario:</strong> ${U.money(order.price)}</p>
                        <p><strong>Total:</strong> ${U.money(order.total)}</p>
                        <p>
                            <strong>Estado de pago:</strong>
                            <span class="${statusClass(isPaid ? "Aprobado" : order.paymentStatus)}">
                                ${escape(isPaid ? "Confirmado" : (order.paymentStatus || "Pendiente"))}
                            </span>
                        </p>
                    </div>

                    <div class="seller-payment-proof p-3 rounded" style="background: var(--surface-soft); border: 1px solid var(--border);">
                        <h4>Comprobante de pago</h4>
                        ${proofData ? `
                            <div class="d-flex flex-wrap gap-2">
                                <button type="button" class="btn btn-sm btn-outline" data-view-proof="${escape(order.id)}">
                                    <i class="bi bi-image" aria-hidden="true"></i>
                                    Ver comprobante de pago
                                </button>
                            </div>
                        ` : `
                            <p class="text-muted mb-0">No se adjuntó comprobante en este pedido.</p>
                        `}
                    </div>

                    ${canValidate ? `
                        <div class="seller-delivery-notice">
                            <p class="mb-2"><strong>Confirmación de pago:</strong> Confirma que te llegó el pago para habilitar la coordinación de entrega con el cliente.</p>
                            ${pendingDecision ? `
                                <div class="p-3 rounded mb-2" style="background: var(--surface); border: 1px solid var(--border);">
                                    <p class="mb-2 fw-bold">
                                        ${pendingDecision === "Aprobado"
                                            ? "¿Confirmas que te llegó el pago de este pedido?"
                                            : "¿Seguro que deseas rechazar este pago?"
                                        }
                                    </p>
                                    <div class="d-flex flex-wrap gap-2">
                                        <button type="button"
                                            class="btn"
                                            data-confirm-payment-order="${escape(order.id)}"
                                            data-decision="${escape(pendingDecision)}">
                                            ${pendingDecision === "Aprobado" ? "Sí, me llegó el pago" : "Sí, rechazar pago"}
                                        </button>
                                        <button type="button"
                                            class="btn btn-outline"
                                            data-cancel-payment-order="${escape(order.id)}">
                                            Cancelar
                                        </button>
                                    </div>
                                </div>
                            ` : `
                                <div class="seller-order-actions">
                                    <button type="button"
                                        class="btn"
                                        data-payment-order="${escape(order.id)}"
                                        data-decision="Aprobado">
                                        <i class="bi bi-check-circle"></i>
                                        Confirmar que me llegó el pago
                                    </button>
                                    <button type="button"
                                        class="btn btn-danger"
                                        data-payment-order="${escape(order.id)}"
                                        data-decision="Rechazado">
                                        Rechazar pago
                                    </button>
                                </div>
                            `}
                        </div>
                    ` : ""}

                    ${isPaid ? `
                        <div class="seller-meeting-info">
                            <h4>Coordinación de entrega</h4>
                            <p><strong>Estado:</strong> ${escape(order.meetingStatus || "Pendiente de acordar")}</p>
                            ${order.meetingPoint ? `<p><strong>Lugar acordado:</strong> ${escape(order.meetingPoint)}</p>` : ""}
                            ${order.meetingReference ? `<p><strong>Referencia:</strong> ${escape(order.meetingReference)}</p>` : ""}
                            ${order.deliveryDate ? `<p><strong>Fecha:</strong> ${formatDate(order.deliveryDate)}</p>` : ""}
                            ${order.deliveryTime ? `<p><strong>Hora:</strong> ${escape(order.deliveryTime)}</p>` : ""}
                            ${order.meetingChangeComment ? `
                                <p class="text-danger">
                                    <strong>Solicitud del comprador:</strong>
                                    ${escape(order.meetingChangeComment)}
                                </p>
                            ` : ""}
                        </div>
                    ` : `
                        <p class="seller-delivery-notice mb-0">
                            Primero confirma que te llegó el pago para quedar con el cliente dónde se entregará el pedido.
                        </p>
                    `}

                    ${canCoordinate ? `
                        <form class="seller-meeting-form" data-meeting-form="${escape(order.id)}">
                            <h4>${order.meetingStatus === "Cambio solicitado" ? "Proponer nuevo lugar de entrega" : "Quedar con el cliente para la entrega"}</h4>
                            <p class="small text-muted mb-0">Define el lugar, fecha y hora donde se lo entregarás.</p>

                            <label>Lugar de entrega</label>
                            <input type="text"
                                name="meetingPoint"
                                value="${escape(defaultPlace)}"
                                placeholder="Ej. Entrada principal / Cafetería"
                                required>

                            <label>Referencia adicional</label>
                            <input type="text"
                                name="meetingReference"
                                value="${escape(defaultRef)}"
                                placeholder="Ej. Al lado de las mesas principales">

                            <label>Fecha de entrega</label>
                            <input type="date"
                                name="deliveryDate"
                                min="${escape(schedule.date)}"
                                value="${escape(defaultDate)}"
                                required>

                            <label>Hora de entrega</label>
                            <input type="time"
                                name="deliveryTime"
                                value="${escape(defaultTime)}"
                                required>

                            <button type="submit" class="btn">
                                Guardar y enviar lugar de entrega
                            </button>
                        </form>
                    ` : ""}

                    ${canMarkDelivered ? `
                        <div class="p-3 rounded d-flex flex-wrap justify-content-between align-items-center gap-3" style="background: var(--surface-soft); border: 1px solid var(--border);">
                            <div>
                                <h4 class="h6 mb-1">Confirmar entrega del pedido</h4>
                                <p class="small text-muted mb-0">
                                    Al confirmar, el estado cambiará a <strong>Entregado</strong> y el comprador podrá confirmar su recepción.
                                </p>
                            </div>
                            <button type="button"
                                class="btn"
                                data-mark-delivered="${escape(order.id)}">
                                <i class="bi bi-check2-circle" aria-hidden="true"></i>
                                Marcar como entregado
                            </button>
                        </div>
                    ` : ""}

                    ${statusNormalized.includes("entregado") || statusNormalized.includes("pendiente de confirmación") ? `
                        <p class="seller-delivery-notice mb-0">
                            El pedido figura como <strong>Entregado</strong>. Esperando que el comprador confirme su recepción.
                        </p>
                    ` : ""}

                    ${statusNormalized.includes("completado") ? `
                        <p class="seller-delivery-notice mb-0">
                            El comprador ya confirmó la recepción. Pedido <strong>Completado</strong>.
                        </p>
                    ` : ""}

                    <div class="seller-order-messages">
                        <h4>Mensajes con el cliente</h4>
                        <div class="seller-message-list" data-message-list="${escape(order.id)}">
                            ${messages.length
                                ? messages.map(message => `
                                    <div class="seller-message ${message.sender === email ? "seller-message-own" : ""}">
                                        <strong>${escape(message.senderName || message.sender)}</strong>
                                        <p>${escape(message.content)}</p>
                                        <small>${formatDateTime(message.date)}</small>
                                    </div>
                                `).join("")
                                : "<p class='mb-0'>Todavía no hay mensajes en este pedido.</p>"
                            }
                        </div>

                        <form class="seller-message-form" data-message-form="${escape(order.id)}">
                            <input type="text"
                                name="message"
                                maxlength="1000"
                                placeholder="Escribe un mensaje al comprador..."
                                required>
                            <button type="submit" class="btn">Enviar</button>
                        </form>
                    </div>

                    <div class="p-3 rounded" style="background: var(--surface-soft); border: 1px solid var(--border);">
                        <h4>Moderación · Reportar cliente</h4>
                        <p class="small text-muted mb-2">
                            Si el comprador incurrió en estafa, comprobante falso o mal comportamiento, repórtalo a administración.
                        </p>
                        <button type="button"
                            class="btn btn-sm btn-reportar-rojo"
                            data-toggle-report-client="${escape(order.id)}"
                            style="background-color: #dc3545; border-color: #dc3545; color: #ffffff;">
                            <i class="bi bi-flag" aria-hidden="true"></i>
                            Reportar cliente
                        </button>

                        ${reportClientFormOpen ? `
                            <form class="d-grid gap-2 mt-3 p-3 rounded"
                                style="background: #fff5f5; border: 1px solid #dc3545; color: #58151c;"
                                data-report-client-form="${escape(order.id)}">
                                <h5 class="mb-1" style="color: #b02a37;">Reportar a ${escape(buyerLabel)}</h5>
                                <div>
                                    <label for="client-report-reason-${escape(order.id)}" class="form-label mb-1">
                                        <strong>Motivo del reporte</strong>
                                    </label>
                                    <select id="client-report-reason-${escape(order.id)}" name="reason" required>
                                        <option value="Estafa o comprobante falso">Estafa o comprobante falso</option>
                                        <option value="Mal comportamiento">Mal comportamiento</option>
                                        <option value="No se presentó a la entrega">No se presentó a la entrega</option>
                                        <option value="Otro">Otro</option>
                                    </select>
                                </div>
                                <div>
                                    <label for="client-report-desc-${escape(order.id)}" class="form-label mb-1">
                                        <strong>Descripción del incidente</strong>
                                    </label>
                                    <textarea id="client-report-desc-${escape(order.id)}"
                                        name="description"
                                        rows="3"
                                        minlength="10"
                                        placeholder="Detalla qué ocurrió con el comprador (mínimo 10 caracteres)..."
                                        required></textarea>
                                </div>
                                <div class="d-flex flex-wrap gap-2">
                                    <button type="submit"
                                        class="btn btn-sm"
                                        style="background-color: #dc3545; border-color: #dc3545; color: #ffffff;">
                                        Enviar reporte del cliente
                                    </button>
                                    <button type="button" class="btn btn-sm btn-outline" data-cancel-report-client="${escape(order.id)}">
                                        Cancelar
                                    </button>
                                </div>
                            </form>
                        ` : ""}
                    </div>
                </div>
            `;

            if (typeof U.markOrderMessagesRead === "function") {
                U.markOrderMessagesRead(order.id);
            }
        };

        renderOrderDetail();

        container?.addEventListener("click", event => {
            const viewProofBtn = event.target.closest("[data-view-proof]");
            const paymentButton = event.target.closest("[data-payment-order]");
            const confirmPaymentBtn = event.target.closest("[data-confirm-payment-order]");
            const cancelPaymentBtn = event.target.closest("[data-cancel-payment-order]");
            const deliveredButton = event.target.closest("[data-mark-delivered]");
            const toggleReportBtn = event.target.closest("[data-toggle-report-client]");
            const cancelReportBtn = event.target.closest("[data-cancel-report-client]");

            if (viewProofBtn) {
                const orders = U.getSellerOrders();
                const order = orders.find(item => String(item.id) === String(viewProofBtn.dataset.viewProof));
                if (order) {
                    openProofModal(order, getOrderProofData(order));
                }
                return;
            }

            if (paymentButton) {
                pendingDecision = paymentButton.dataset.decision;
                renderOrderDetail();
                return;
            }

            if (cancelPaymentBtn) {
                pendingDecision = null;
                renderOrderDetail();
                return;
            }

            if (confirmPaymentBtn) {
                const id = confirmPaymentBtn.dataset.confirmPaymentOrder;
                const decision = confirmPaymentBtn.dataset.decision;

                if (!U.updatePayment(id, decision)) return;

                pendingDecision = null;
                U.toast(
                    decision === "Aprobado"
                        ? "Pago confirmado. Ahora puedes quedar con el cliente para la entrega."
                        : "Pago rechazado."
                );

                renderOrderDetail();
                return;
            }

            if (deliveredButton) {
                const id = deliveredButton.dataset.markDelivered;

                askConfirmation({
                    title: "Confirmar entrega",
                    message: "¿Confirmas que el pedido fue entregado al comprador?",
                    confirmText: "Sí, marcar entregado",
                    onConfirm: () => {
                        if (!U.markOrderDelivered(id)) return;

                        U.toast("Pedido marcado como Entregado. Ahora el comprador puede confirmar su recepción.");
                        renderOrderDetail();
                    }
                });
                return;
            }

            if (toggleReportBtn) {
                reportClientFormOpen = !reportClientFormOpen;
                renderOrderDetail();
                if (reportClientFormOpen) {
                    setTimeout(() => {
                        container.querySelector('[name="reason"]')?.focus();
                    }, 30);
                }
                return;
            }

            if (cancelReportBtn) {
                reportClientFormOpen = false;
                renderOrderDetail();
            }
        });

        container?.addEventListener("submit", event => {
            const meetingForm = event.target.closest("[data-meeting-form]");
            const messageForm = event.target.closest("[data-message-form]");
            const reportClientForm = event.target.closest("[data-report-client-form]");

            if (meetingForm) {
                event.preventDefault();

                const formData = new FormData(meetingForm);
                const id = meetingForm.dataset.meetingForm;

                const details = {
                    meetingPoint: formData.get("meetingPoint"),
                    meetingReference: formData.get("meetingReference"),
                    deliveryDate: formData.get("deliveryDate"),
                    deliveryTime: formData.get("deliveryTime")
                };

                if (!U.proposeMeeting(id, details)) return;

                U.toast("Lugar de entrega guardado y enviado al cliente.");
                renderOrderDetail();
                return;
            }

            if (messageForm) {
                event.preventDefault();

                const id = messageForm.dataset.messageForm;
                const input = messageForm.querySelector('[name="message"]');
                const message = input?.value.trim();

                if (!message) return;

                if (!U.sendOrderMessage(id, message)) return;

                U.toast("Mensaje enviado.");
                renderOrderDetail();
                return;
            }

            if (reportClientForm) {
                event.preventDefault();

                const id = reportClientForm.dataset.reportClientForm;
                const order = (U.getSellerOrders() || []).find(item => String(item.id) === String(id));
                if (!order) return;

                const reason = (reportClientForm.querySelector('[name="reason"]')?.value || "").trim();
                const description = (reportClientForm.querySelector('[name="description"]')?.value || "").trim();

                if (!reason || description.length < 10) {
                    U.toast("Selecciona un motivo y describe lo ocurrido (mínimo 10 caracteres).");
                    return;
                }

                const buyerEmail = String(order.buyer || order.buyerEmail || "").toLowerCase();
                const buyerName = order.buyerName || order.buyer || "Comprador";

                const reportObj = {
                    id: "REP-" + Date.now().toString().slice(-7),
                    type: reason,
                    reason,
                    subject: `Cliente ${buyerName} · Pedido #${order.id}`,
                    target: `Cliente ${buyerName}`,
                    orderId: order.id,
                    productId: order.productId || null,
                    description,
                    severity: "Alta",
                    status: "Pendiente",
                    response: "",
                    adminMessage: "",
                    date: new Date().toISOString(),
                    user: email,
                    sellerEmail: email,
                    buyerEmail,
                    reportedUser: buyerEmail,
                    againstEmail: buyerEmail,
                    againstBuyer: true,
                    role: "emprendedor"
                };

                const saved = U.update(data => {
                    data.reports ||= [];
                    data.reports.unshift(reportObj);
                });

                if (saved === false) {
                    U.toast("No se pudo enviar el reporte del cliente.");
                    return;
                }

                U.log(`Reportó al cliente ${buyerName} por ${reason}`, "Emprendedor");
                U.toast("Reporte enviado a administración.");
                reportClientFormOpen = false;
                renderOrderDetail();
            }
        });
    }
});