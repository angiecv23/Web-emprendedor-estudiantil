document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    if (!window.UPN) {
        console.error("No se encontró UPN. Revisa el orden de los scripts.");
        return;
    }

    const U = window.UPN;
    const file = location.pathname.split("/").pop();
    const $ = (selector, parent = document) => parent.querySelector(selector);
    const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
    const escape = U.escapeHTML;
    const money = U.money;

    // VALIDACIÓN DEL COMPRADOR
    const session = U.current();

    const protectedPages = [
        "inicio.html",
        "catalogo.html",
        "detalle-producto.html",
        "pedido-pago.html",
        "favoritos.html",
        "historial.html",
        "cuenta.html"
    ];

    if (protectedPages.includes(file)) {
        if (!session || session.role !== "comprador") {
            U.toast("Inicia sesión como comprador para continuar.");
            setTimeout(() => {
                location.href = "../login-comprador.html";
            }, 900);
            return;
        }
    }

    // ACCESIBILIDAD (inicia en "normal" si no hay modo guardado)
    const accessRadios = $$('input[name="modo"]');
    const savedMode = localStorage.getItem("upn_access_mode") || "normal";

    localStorage.setItem("upn_access_mode", savedMode);
    document.body.dataset.accessMode = savedMode;

    accessRadios.forEach(radio => {
        radio.checked = radio.value === savedMode;

        radio.addEventListener("change", () => {
            if (!radio.checked) return;
            localStorage.setItem("upn_access_mode", radio.value);
            document.body.dataset.accessMode = radio.value;
        });
    });

    // FUNCIONES AUXILIARES
    const getProducts = () => (U.get().products || []).filter(p => p.active !== false);

    const getProductById = id => (U.get().products || []).find(
        p => String(p.id) === String(id) && p.active !== false
    );

    const getSellerName = product => {
        const seller = U.getSeller(product.sellerEmail);
        return seller.businessName || product.seller || seller.name || "Emprendimiento UPN";
    };

    const getCampus = product => {
        const seller = U.getSeller(product.sellerEmail);
        return seller.campus || product.campus || "Sede no especificada";
    };

    const isFavoriteId = productId => {
        return U.getFavorites().some(id => String(id) === String(productId));
    };

    const isOrderDelivered = status => {
        return ["completado", "entregado", "recibido"].includes(
            String(status || "").trim().toLowerCase()
        );
    };

    const getExistingReview = (productId, buyerEmail) => {
        return (U.get().reviews || []).find(
            review => String(review.productId) === String(productId) &&
                String(review.buyer || "").toLowerCase() === String(buyerEmail || "").toLowerCase()
        );
    };

    const formatDate = value => {
        if (!value) return "Pendiente";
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

    const isOwnMessage = msg => {
        const sender = String(msg?.sender || msg?.email || "").toLowerCase();
        const currentEmail = String(session?.email || "").toLowerCase();
        if (currentEmail && sender === currentEmail) return true;
        return msg?.role === "comprador" || msg?.senderRole === "comprador";
    };

    const productCard = (product, options = {}) => {
        const { isFavoritesPage = false } = options;
        const favorite = isFavoriteId(product.id);
        const available = Number(product.stock) > 0;

        return `
            <article class="product-card" data-product-id="${escape(product.id)}">
                <img
                    src="${escape(product.image || "../img/imagen1.jpeg")}"
                    alt="${escape(product.name)}"
                    loading="lazy">
                <div class="product-body">
                    <span class="product-category">${escape(product.category || "General")}</span>
                    <h3>${escape(product.name)}</h3>
                    <p class="muted">${escape(getSellerName(product))}</p>
                    <p class="muted">${escape(getCampus(product))}</p>
                    <div class="price">${money(product.price)}</div>
                    <span class="stock">
                        ${available ? `Disponible · ${Number(product.stock)} unidades` : "Sin stock"}
                    </span>
                    <div class="buyer-card-actions">
                        <a class="btn" href="detalle-producto.html?id=${encodeURIComponent(product.id)}">
                            Ver producto
                        </a>
                        ${isFavoritesPage ? `
                            <button
                                type="button"
                                class="btn btn-outline btn-sm"
                                data-remove-favorite="${escape(product.id)}">
                                <i class="bi bi-trash" aria-hidden="true"></i>
                                Eliminar
                            </button>
                        ` : `
                            <button
                                type="button"
                                class="favorite-toggle ${favorite ? "is-favorite" : ""}"
                                data-favorite="${escape(product.id)}"
                                aria-label="${favorite ? "Quitar de favoritos" : "Agregar a favoritos"}"
                                aria-pressed="${favorite}">
                                <i class="bi ${favorite ? "bi-heart-fill" : "bi-heart"}" aria-hidden="true"></i>
                            </button>
                        `}
                    </div>
                </div>
            </article>
        `;
    };

    const renderGrid = (grid, products, options = {}) => {
        if (!grid) return;

        grid.innerHTML = products.length
            ? products.map(p => productCard(p, options)).join("")
            : `<div class="content-card"><p>No se encontraron productos disponibles.</p></div>`;
    };

    // CATÁLOGO
    if (file === "catalogo.html") {
        const grid = $(".product-grid");
        const search = $(".search-row input");
        const selects = $$(".search-row select");

        const renderCatalog = () => {
            const query = (search?.value || "").trim().toLowerCase();
            const category = selects[0]?.value || "Todas las categorías";
            const campus = selects[1]?.value || "Todas las sedes";

            const products = getProducts().filter(product => {
                const matchesText = [
                    product.name,
                    product.description,
                    product.seller,
                    product.category
                ].join(" ").toLowerCase().includes(query);

                const matchesCategory =
                    category === "Todas las categorías" ||
                    product.category?.toLowerCase() === category.toLowerCase();

                const matchesCampus =
                    campus === "Todas las sedes" ||
                    getCampus(product).toLowerCase().includes(campus.toLowerCase());

                return matchesText && matchesCategory && matchesCampus;
            });

            renderGrid(grid, products);
        };

        search?.addEventListener("input", renderCatalog);
        selects.forEach(select => select.addEventListener("change", renderCatalog));
        renderCatalog();

        const quickModalEl = $("#catalogProductModal");
        const quickBodyEl = $("#catalog-product-body");
        const quickTitleEl = $("#catalogProductModalLabel");
        const quickCatEl = $("#modal-product-category");
        const quickGoDetailEl = $("#modal-go-detail");

        grid?.addEventListener("click", event => {
            const quickBtn = event.target.closest("[data-quick-view]");
            if (!quickBtn) return;

            const product = getProductById(quickBtn.dataset.quickView);
            if (!product || !quickModalEl || !quickBodyEl) return;

            if (quickTitleEl) quickTitleEl.textContent = product.name;
            if (quickCatEl) quickCatEl.textContent = product.category || "Producto";
            if (quickGoDetailEl) {
                quickGoDetailEl.href = `detalle-producto.html?id=${encodeURIComponent(product.id)}`;
            }

            quickBodyEl.innerHTML = `
                <div class="d-grid gap-2">
                    <img src="${escape(product.image || "../img/imagen1.jpeg")}"
                        alt="${escape(product.name)}"
                        style="width:100%;max-height:220px;object-fit:cover;border-radius:10px">
                    <p class="mb-0">${escape(product.description || "Sin descripción.")}</p>
                    <p class="mb-0"><strong>Emprendimiento:</strong> ${escape(getSellerName(product))}</p>
                    <p class="mb-0"><strong>Sede:</strong> ${escape(getCampus(product))}</p>
                    <p class="mb-0"><strong>Precio:</strong> ${money(product.price)}</p>
                    <p class="mb-0"><strong>Stock:</strong> ${Number(product.stock) || 0} unidades</p>
                </div>
            `;

            if (window.bootstrap?.Modal) {
                window.bootstrap.Modal.getOrCreateInstance(quickModalEl).show();
            }
        });
    }

    // FAVORITOS
    document.addEventListener("click", event => {
        const button = event.target.closest("[data-favorite]");
        if (!button) return;

        event.preventDefault();

        const productId = button.dataset.favorite;
        const success = U.toggleFavorite(productId);

        if (success === false) return;

        const favorite = isFavoriteId(productId);

        button.classList.toggle("is-favorite", favorite);
        button.setAttribute("aria-pressed", String(favorite));
        button.setAttribute("aria-label", favorite ? "Quitar de favoritos" : "Agregar a favoritos");

        const icon = $("i", button);

        if (icon) {
            icon.className = favorite ? "bi bi-heart-fill" : "bi bi-heart";
        }

        U.toast(favorite ? "Producto agregado a favoritos." : "Producto eliminado de favoritos.");

        if (file === "favoritos.html") renderFavorites();
    });

    document.addEventListener("click", event => {
        const removeBtn = event.target.closest("[data-remove-favorite]");
        if (!removeBtn) return;

        event.preventDefault();
        const productId = removeBtn.dataset.removeFavorite;

        const removed = typeof U.removeFavorite === "function"
            ? U.removeFavorite(productId)
            : U.toggleFavorite(productId);

        if (removed === false) return;

        U.toast("Producto eliminado de tus guardados.");
        if (file === "favoritos.html") renderFavorites();
    });

    // PÁGINA DE FAVORITOS
    function renderFavorites() {
        const grid = $(".product-grid");
        if (!grid) return;

        const favoriteIds = U.getFavorites().map(id => String(id));
        const products = getProducts().filter(product => favoriteIds.includes(String(product.id)));

        renderGrid(grid, products, { isFavoritesPage: true });

        if (!products.length) {
            grid.innerHTML = `
                <div class="content-card">
                    <h3>Aún no tienes productos guardados</h3>
                    <p class="muted">Explora el catálogo y agrega productos a tus favoritos.</p>
                    <a href="catalogo.html" class="btn">Explorar catálogo</a>
                </div>
            `;
        }
    }

    if (file === "favoritos.html") renderFavorites();

    // DETALLE DEL PRODUCTO
    if (file === "detalle-producto.html") {
        const params = new URLSearchParams(location.search);
        const productId = params.get("id");
        const product = productId ? getProductById(productId) : getProducts()[0];

        if (!product) {
            U.toast("El producto no está disponible.");
            setTimeout(() => location.href = "catalogo.html", 900);
            return;
        }

        const seller = U.getSeller(product.sellerEmail);

        const title = $(".detail-information h2");
        const description = $(".product-description");
        const price = $(".product-price .price");
        const image = $(".detail-main-image");
        const category = $(".detail-information .eyebrow");
        const stock = $(".product-status .stock");

        if (title) title.textContent = product.name;
        if (description) description.textContent = product.description || "Sin descripción.";
        if (price) price.textContent = money(product.price);

        if (image) {
            image.src = product.image || "../img/imagen1.jpeg";
            image.alt = product.name;
        }

        if (category) category.textContent = product.category || "Producto";

        if (stock) {
            stock.textContent = Number(product.stock) > 0
                ? `Disponible: ${product.stock} unidades`
                : "Sin stock";
        }

        const sellerInfo = $(".seller-information");

        if (sellerInfo) {
            sellerInfo.innerHTML = `
                <h3>Información del vendedor</h3>
                <p><strong>Emprendimiento:</strong> ${escape(seller.businessName || product.seller || "UPN Emprende+")}</p>
                <p><strong>Vendedor:</strong> ${escape(seller.name || "Estudiante emprendedor")}</p>
                <p><strong>Sede:</strong> ${escape(getCampus(product))}</p>
                ${seller.meetingPoint ? `<p><strong>Punto de entrega:</strong> ${escape(seller.meetingPoint)}</p>` : ""}
                ${seller.yapeNumber ? `<p><strong>Yape:</strong> ${escape(seller.yapeNumber)}</p>` : ""}
            `;
        }

        const quantity = $("#cantidad");

        if (quantity) {
            quantity.min = "1";
            quantity.max = String(Math.max(1, Number(product.stock)));
            quantity.value = "1";
        }

        const purchaseForm = $(".purchase-form");

        if (purchaseForm) {
            purchaseForm.addEventListener("submit", event => {
                event.preventDefault();

                const qty = Number(quantity?.value || 1);

                if (!Number.isInteger(qty) || qty < 1) {
                    U.toast("Ingresa una cantidad válida.");
                    return;
                }

                if (Number(product.stock) <= 0) {
                    U.toast("Este producto no tiene stock.");
                    return;
                }

                if (qty > Number(product.stock)) {
                    U.toast("La cantidad supera el stock disponible.");
                    return;
                }

                sessionStorage.setItem("upn_pending_order", JSON.stringify({
                    productId: product.id,
                    quantity: qty
                }));

                location.href = `pedido-pago.html?id=${encodeURIComponent(product.id)}`;
            });
        }

        const favoriteLink = $(".product-actions a[href='favoritos.html']");

        if (favoriteLink) {
            const syncFavoriteLabel = () => {
                const nowFavorite = isFavoriteId(product.id);
                favoriteLink.innerHTML = nowFavorite
                    ? '<i class="bi bi-heart-fill"></i> Quitar de favoritos'
                    : '<i class="bi bi-heart"></i> Guardar en favoritos';
                return nowFavorite;
            };

            syncFavoriteLabel();

            favoriteLink.addEventListener("click", event => {
                event.preventDefault();

                const success = U.toggleFavorite(product.id);
                if (success === false) return;

                const nowFavorite = syncFavoriteLabel();
                U.toast(nowFavorite ? "Producto guardado." : "Producto eliminado de favoritos.");
            });
        }

        renderReviews(product.id);
    }

    // PAGO YAPE
    if (file === "pedido-pago.html") {
        let pending = null;

        try {
            pending = JSON.parse(sessionStorage.getItem("upn_pending_order") || "null");
        } catch (error) {
            sessionStorage.removeItem("upn_pending_order");
        }

        const params = new URLSearchParams(location.search);
        const productId = params.get("id") || pending?.productId;
        const product = productId ? getProductById(productId) : null;
        const mainCard = $(".panel-content .content-card");

        if (!product || !pending || String(pending.productId) !== String(product.id)) {
            if (mainCard) {
                mainCard.innerHTML = `
                    <h2>No hay una compra pendiente</h2>
                    <p>Selecciona primero un producto del catálogo.</p>
                    <a href="catalogo.html" class="btn">Volver al catálogo</a>
                `;
            }
            return;
        }

        const quantity = Number(pending.quantity);

        if (!Number.isInteger(quantity) || quantity < 1 || quantity > Number(product.stock)) {
            U.toast("El stock cambió. Revisa nuevamente el producto.");
            location.href = `detalle-producto.html?id=${encodeURIComponent(product.id)}`;
            return;
        }

        const seller = U.getSeller(product.sellerEmail);
        const total = Number(product.price) * quantity;
        const yapeNumber = seller.yapeNumber || "";
        const sellerName = seller.name || seller.businessName || product.seller || "Vendedor";

        if (!mainCard) {
            U.toast("No se encontró el espacio para mostrar el pago.");
            return;
        }

        mainCard.innerHTML = `
            <div class="payment-flow">
                <div class="payment-section">
                    <span class="eyebrow">Paso 1 · Resumen</span>
                    <h2>Resumen de tu compra</h2>
                    <div class="payment-product">
                        <img src="${escape(product.image || "../img/imagen1.jpeg")}" alt="${escape(product.name)}">
                        <div>
                            <h3>${escape(product.name)}</h3>
                            <p>Vendedor: ${escape(product.seller || sellerName)}</p>
                            <p>Cantidad: ${quantity}</p>
                            <p>Precio unitario: ${money(product.price)}</p>
                        </div>
                    </div>
                    <div class="payment-total">
                        <span>Total a pagar</span>
                        <strong>${money(total)}</strong>
                    </div>
                </div>
                <hr>
                <div class="payment-section">
                    <span class="eyebrow">Paso 2 · Transferencia</span>
                    <h2>Realiza tu pago por Yape</h2>
                    <p>Transfiere exactamente el importe indicado al número Yape del vendedor.</p>
                    <div class="yape-account">
                        <p><strong>Titular:</strong> ${escape(sellerName)}</p>
                        <p><strong>Número Yape del vendedor:</strong> <span class="yape-number">${escape(yapeNumber || "Número no configurado")}</span></p>
                        <p><strong>Monto:</strong> ${money(total)}</p>
                    </div>
                    <p class="muted">Verifica el número y el importe antes de realizar la transferencia.</p>
                </div>
                <hr>
                <div class="payment-section" id="payment-confirmation">
                    <span class="eyebrow">Paso 3 · Confirmación</span>
                    <h2>¿Realizaste el pago?</h2>
                    <p>Confirma únicamente si ya realizaste la transferencia.</p>
                    <div class="payment-actions">
                        <button type="button" class="btn" id="payment-yes">Sí, ya pagué</button>
                        <button type="button" class="btn btn-outline" id="payment-no">No, regresar</button>
                    </div>
                </div>
                <div id="proof-section" hidden>
                    <hr>
                    <span class="eyebrow">Paso 4 · Comprobante</span>
                    <h2>Adjunta tu comprobante</h2>
                    <p>Sube una captura de la operación realizada en Yape. El vendedor deberá verificarla antes de aceptar el pedido.</p>
                    <form id="buyer-payment-form">
                        <div class="form-group">
                            <label for="payment-proof">Captura o comprobante de pago</label>
                            <input type="file" id="payment-proof" accept="image/png,image/jpeg,image/webp,application/pdf" required>
                        </div>
                        <div id="proof-preview"></div>
                        <button type="submit" class="btn">Enviar comprobante y registrar pedido</button>
                    </form>
                </div>
            </div>
        `;

        const yesButton = $("#payment-yes");
        const noButton = $("#payment-no");
        const confirmation = $("#payment-confirmation");
        const proofSection = $("#proof-section");
        const proofInput = $("#payment-proof");
        const proofPreview = $("#proof-preview");
        const paymentForm = $("#buyer-payment-form");

        const yapeConfirmModalEl = $("#yapeConfirmModal");
        const yapeConfirmBodyEl = $("#yape-confirm-body");
        const yapeConfirmAcceptBtn = $("#yape-confirm-accept");
        const yapeNoticeModalEl = $("#yapeNoticeModal");
        const yapeNoticeBodyEl = $("#yape-notice-body");

        const showYapeNotice = message => {
            if (yapeNoticeModalEl && yapeNoticeBodyEl && window.bootstrap?.Modal) {
                yapeNoticeBodyEl.textContent = message;
                window.bootstrap.Modal.getOrCreateInstance(yapeNoticeModalEl).show();
            } else {
                U.toast(message);
            }
        };

        yesButton.addEventListener("click", () => {
            if (!yapeNumber) {
                showYapeNotice("El vendedor todavía no ha configurado su número Yape.");
                return;
            }

            if (yapeConfirmModalEl && yapeConfirmAcceptBtn && window.bootstrap?.Modal) {
                if (yapeConfirmBodyEl) {
                    yapeConfirmBodyEl.innerHTML = `
                        <p class="mb-1"><strong>Número Yape:</strong> ${escape(yapeNumber)}</p>
                        <p class="mb-0"><strong>Monto transferido:</strong> ${money(total)}</p>
                        <p class="mt-2 mb-0">¿Confirmas que ya realizaste el pago para adjuntar tu comprobante?</p>
                    `;
                }

                const modalInstance = window.bootstrap.Modal.getOrCreateInstance(yapeConfirmModalEl);
                const freshBtn = yapeConfirmAcceptBtn.cloneNode(true);
                yapeConfirmAcceptBtn.parentNode.replaceChild(freshBtn, yapeConfirmAcceptBtn);

                freshBtn.addEventListener("click", () => {
                    modalInstance.hide();
                    confirmation.hidden = true;
                    proofSection.hidden = false;
                    proofSection.scrollIntoView({ behavior: "smooth", block: "start" });
                }, { once: true });

                modalInstance.show();
            } else {
                confirmation.hidden = true;
                proofSection.hidden = false;
                proofSection.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        });

        noButton.addEventListener("click", () => {
            sessionStorage.removeItem("upn_pending_order");
            location.href = `detalle-producto.html?id=${encodeURIComponent(product.id)}`;
        });

        proofInput.addEventListener("change", () => {
            const selectedFile = proofInput.files[0];

            if (!selectedFile) {
                proofPreview.textContent = "";
                return;
            }

            const allowed = [
                "image/png",
                "image/jpeg",
                "image/webp",
                "application/pdf"
            ];

            if (!allowed.includes(selectedFile.type)) {
                proofInput.value = "";
                U.toast("Formato no permitido. Usa PNG, JPG, WEBP o PDF.");
                return;
            }

            if (selectedFile.size > 1024 * 1024) {
                proofInput.value = "";
                U.toast("El comprobante debe pesar máximo 1 MB.");
                return;
            }

            proofPreview.innerHTML = `
                <p><strong>Archivo seleccionado:</strong> ${escape(selectedFile.name)}</p>
                <p class="muted">${(selectedFile.size / 1024).toFixed(1)} KB</p>
            `;
        });

        paymentForm.addEventListener("submit", event => {
            event.preventDefault();

            const proof = proofInput.files[0];

            if (!proof) {
                U.toast("Debes adjuntar tu comprobante.");
                return;
            }

            if (proof.size > 1024 * 1024) {
                U.toast("El archivo supera el límite permitido.");
                return;
            }

            const reader = new FileReader();

            reader.onload = () => {
                const order = U.createOrder({
                    productId: product.id,
                    quantity,
                    paymentConfirmed: true,
                    proof: reader.result
                });

                if (!order) return;

                sessionStorage.removeItem("upn_pending_order");
                U.toast("Comprobante enviado. Tu pedido espera validación del vendedor.");

                setTimeout(() => {
                    location.href = "historial.html";
                }, 1000);
            };

            reader.onerror = () => U.toast("No se pudo leer el comprobante.");
            reader.readAsDataURL(proof);
        });
    }

    // HISTORIAL Y SEGUIMIENTO DE PEDIDOS (SIN MODAL)
    if (file === "historial.html") {
        const tbody = $("table tbody");
        const table = $("table");
        let activeOrderId = null;
        let openRatingOrderId = null;
        let openReportOrderId = null;

        $("#orderTrackingModal")?.remove();
        $("#buyerConfirmModal")?.remove();

        if (table && !$("#order-tracking")) {
            table.insertAdjacentHTML("afterend", `
                <section class="content-card mt-4" id="order-tracking" hidden>
                    <h2>Seguimiento del pedido</h2>
                    <div id="tracking-content"></div>
                </section>
            `);
        }

        const renderOrdersTable = () => {
            if (!tbody) return;
            const orders = U.getBuyerOrders();

            if (!orders.length) {
                tbody.innerHTML = `
                    <tr><td colspan="5">Todavía no tienes pedidos registrados.</td></tr>
                `;
                return;
            }

            tbody.innerHTML = orders.map(order => {
                const date = new Date(order.date);

                return `
                    <tr>
                        <td>${escape(order.id)}</td>
                        <td>${escape(order.name)}<br><small>${escape(order.seller || "")}</small></td>
                        <td>${isNaN(date.getTime()) ? "Fecha no disponible" : date.toLocaleDateString("es-PE")}</td>
                        <td><span class="order-status">${escape(order.status)}</span></td>
                        <td>
                            <button type="button" class="btn btn-sm" data-track-order="${escape(order.id)}">
                                Ver seguimiento
                            </button>
                        </td>
                    </tr>
                `;
            }).join("");
        };

        const renderOrderPostDeliveryActions = order => {
            const delivered = isOrderDelivered(order.status);
            const existingReview = getExistingReview(order.productId, session?.email);
            const ratingFormOpen = String(openRatingOrderId) === String(order.id);
            const reportFormOpen = String(openReportOrderId) === String(order.id);

            let ratingPanelHtml = "";

            if (!delivered) {
                ratingPanelHtml = `
                    <p class="mt-2 mb-0 muted">
                        Podrás calificar el producto una vez que el pedido figure como completado o entregado.
                    </p>
                `;
            } else if (existingReview) {
                const stars = Number(existingReview.rating) || 0;
                ratingPanelHtml = `
                    <div class="p-3 mt-3 rounded" style="background: var(--surface); border: 1px solid var(--border);">
                        <p class="mb-1"><strong>Valoración registrada:</strong> ${"★".repeat(stars)}${"☆".repeat(Math.max(0, 5 - stars))} (${stars}/5)</p>
                        <p class="mb-1"><strong>Comentario:</strong> ${escape(existingReview.comment || "Sin comentario")}</p>
                        <small class="muted">Fecha: ${escape(existingReview.date || "")}</small>
                    </div>
                `;
            } else if (ratingFormOpen) {
                ratingPanelHtml = `
                    <form class="d-grid gap-2 mt-3 p-3 rounded" style="background: var(--surface); border: 1px solid var(--border);" data-order-review-form="${escape(order.id)}" data-review-product-id="${escape(order.productId)}">
                        <h5 class="mb-1">Calificar ${escape(order.name)}</h5>
                        <div>
                            <label for="order-review-rating-${escape(order.id)}" class="form-label mb-1"><strong>Calificación (1 a 5 estrellas)</strong></label>
                            <select id="order-review-rating-${escape(order.id)}" name="rating" required>
                                <option value="">Selecciona una calificación</option>
                                <option value="5">5 estrellas - Excelente</option>
                                <option value="4">4 estrellas - Muy bueno</option>
                                <option value="3">3 estrellas - Bueno</option>
                                <option value="2">2 estrellas - Regular</option>
                                <option value="1">1 estrella - Deficiente</option>
                            </select>
                        </div>
                        <div>
                            <label for="order-review-comment-${escape(order.id)}" class="form-label mb-1"><strong>Comentario (opcional, máx. 200 caracteres)</strong></label>
                            <textarea id="order-review-comment-${escape(order.id)}" name="comment" maxlength="200" rows="2" placeholder="¿Cómo llegó el producto?"></textarea>
                        </div>
                        <div class="d-flex flex-wrap gap-2">
                            <button type="submit" class="btn btn-sm">Enviar valoración</button>
                            <button type="button" class="btn btn-outline btn-sm" data-cancel-order-review="${escape(order.id)}">Cancelar</button>
                        </div>
                    </form>
                `;
            }

            const reportPanelHtml = reportFormOpen ? `
                <form class="d-grid gap-2 mt-3 p-3 rounded" style="background: #fff5f5; border: 1px solid #dc3545; color: #58151c;" data-order-report-form="${escape(order.id)}" data-report-product-id="${escape(order.productId)}">
                    <h5 class="mb-1" style="color: #b02a37;">Reportar producto: ${escape(order.name)}</h5>
                    <p class="mb-1 small">Completa el motivo y describe el problema. Al enviar, irás a <strong>Mis reportes</strong> para ver su seguimiento.</p>
                    <div>
                        <label for="order-report-reason-${escape(order.id)}" class="form-label mb-1"><strong>Motivo del reporte</strong></label>
                        <select id="order-report-reason-${escape(order.id)}" name="reason" required>
                            <option value="Producto en mal estado" selected>Producto en mal estado</option>
                            <option value="Precio falso">Precio falso</option>
                            <option value="Artículo prohibido">Artículo prohibido</option>
                            <option value="Contenido ofensivo">Contenido ofensivo</option>
                            <option value="Producto no entregado">Producto no entregado</option>
                        </select>
                    </div>
                    <div>
                        <label for="order-report-description-${escape(order.id)}" class="form-label mb-1"><strong>Información adicional</strong></label>
                        <textarea id="order-report-description-${escape(order.id)}" name="description" rows="3" minlength="10" placeholder="Describe qué ocurrió con el producto (mínimo 10 caracteres)..." required></textarea>
                    </div>
                    <div class="d-flex flex-wrap gap-2">
                        <button type="submit" class="btn btn-sm" style="background-color: #dc3545; border-color: #dc3545; color: #ffffff;">
                            Enviar reporte e ir a Mis reportes
                        </button>
                        <button type="button" class="btn btn-outline btn-sm" data-cancel-order-report="${escape(order.id)}">
                            Cancelar
                        </button>
                    </div>
                </form>
            ` : "";

            return `
                <div class="p-3 rounded" style="background: var(--surface-soft); border: 1px solid var(--border);">
                    <h4 class="mb-2">Acciones del pedido</h4>
                    <div class="d-flex flex-wrap gap-2">
                        <button type="button" class="btn btn-sm" data-open-order-review="${escape(order.id)}">
                            <i class="bi bi-star" aria-hidden="true"></i>
                            ${existingReview ? "Ver valoración" : "Calificar producto"}
                        </button>
                        <button
                            type="button"
                            class="btn btn-sm btn-reportar-rojo"
                            data-open-order-report="${escape(order.id)}"
                            style="background-color: #dc3545; border-color: #dc3545; color: #ffffff;">
                            <i class="bi bi-flag" aria-hidden="true"></i>
                            Reportar producto
                        </button>
                    </div>
                    ${ratingPanelHtml}
                    ${reportPanelHtml}
                </div>
            `;
        };

        const renderTracking = orderId => {
            const order = U.getBuyerOrders().find(o => String(o.id) === String(orderId));
            const tracking = $("#order-tracking");
            const content = $("#tracking-content");

            if (!order || !tracking || !content) return;

            activeOrderId = order.id;

            const rejected = order.status === "Pago rechazado";
            const canRespondMeeting = order.meetingStatus === "Pendiente de respuesta";
            const canConfirmReceipt = order.status === "Pendiente de confirmación";
            const messages = typeof U.getOrderMessages === "function"
                ? (U.getOrderMessages(order.id) || [])
                : (Array.isArray(order.messages) ? order.messages : []);

            content.innerHTML = `
                <div class="d-grid gap-3">
                    <div>
                        <h3>Pedido #${escape(order.id)}</h3>
                        <p class="mb-1"><strong>Producto:</strong> ${escape(order.name)}</p>
                        <p class="mb-1"><strong>Cantidad:</strong> ${Number(order.quantity) || 0} · <strong>Total:</strong> ${money(order.total)}</p>
                        <p class="mb-1"><strong>Vendedor:</strong> ${escape(order.seller)}</p>
                        <p class="mb-0"><strong>Estado de pago:</strong> ${escape(order.paymentStatus)} · <strong>Estado:</strong> ${escape(order.status)}</p>
                    </div>

                    ${rejected
                        ? `<p class="order-warning">El vendedor rechazó el comprobante. Revisa los mensajes o coordina una nueva operación.</p>`
                        : ""
                    }

                    <div class="p-3 rounded" style="background: var(--surface-soft); border: 1px solid var(--border);">
                        <h4>Coordinación de entrega</h4>
                        <p class="mb-1"><strong>Estado de coordinación:</strong> ${escape(order.meetingStatus || "Sin coordinación")}</p>
                        <p class="mb-1"><strong>Lugar acordado:</strong> ${escape(order.meetingPoint || "Pendiente de propuesta del vendedor")}</p>
                        ${order.meetingReference ? `<p class="mb-1"><strong>Referencia:</strong> ${escape(order.meetingReference)}</p>` : ""}
                        <p class="mb-1"><strong>Fecha:</strong> ${escape(formatDate(order.deliveryDate))}</p>
                        <p class="mb-0"><strong>Hora:</strong> ${escape(order.deliveryTime || "Pendiente")}</p>

                        ${canRespondMeeting ? `
                            <div class="mt-3 d-grid gap-2">
                                <div class="d-flex flex-wrap gap-2">
                                    <button type="button" class="btn btn-sm" data-accept-meeting="${escape(order.id)}">
                                        Aceptar lugar y hora de entrega
                                    </button>
                                    <button type="button" class="btn btn-outline btn-sm" data-toggle-change-meeting="${escape(order.id)}">
                                        Solicitar cambio
                                    </button>
                                </div>
                                <form class="d-grid gap-2 mt-1" data-change-meeting-form="${escape(order.id)}" hidden>
                                    <input type="text" name="comment" placeholder="Indica qué lugar, fecha o hora prefieres..." required>
                                    <button type="submit" class="btn btn-sm">Enviar solicitud de cambio</button>
                                </form>
                            </div>
                        ` : ""}
                    </div>

                    ${canConfirmReceipt ? `
                        <div class="p-3 rounded" style="background: var(--surface-soft); border: 1px solid var(--border);">
                            <p class="mb-2"><strong>El vendedor marcó el pedido como entregado.</strong> Confirma si ya recibiste tu producto:</p>
                            <button type="button" class="btn btn-sm" data-confirm-receipt="${escape(order.id)}">
                                Confirmar que recibí mi pedido
                            </button>
                        </div>
                    ` : ""}

                    <div>
                        <h4>Mensajes del pedido</h4>
                        <div class="seller-message-list mb-2">
                            ${messages.length
                                ? messages.map(msg => `
                                    <div class="seller-message ${isOwnMessage(msg) ? "seller-message-own" : ""}">
                                        <strong>${escape(msg.senderName || msg.sender || "Usuario")}</strong>
                                        <p>${escape(msg.content || "")}</p>
                                        <small>${escape(formatDateTime(msg.date))}</small>
                                    </div>
                                `).join("")
                                : "<p class='mb-0 muted'>No hay mensajes en este pedido todavía.</p>"
                            }
                        </div>
                        <form class="seller-message-form" data-buyer-message-form="${escape(order.id)}">
                            <input type="text" name="message" maxlength="1000" placeholder="Escribe un mensaje al vendedor..." required>
                            <button type="submit" class="btn">Enviar</button>
                        </form>
                    </div>

                    ${renderOrderPostDeliveryActions(order)}
                </div>
            `;

            if (typeof U.markOrderMessagesRead === "function") {
                U.markOrderMessagesRead(order.id);
            }

            tracking.hidden = false;
            tracking.scrollIntoView({ behavior: "smooth", block: "start" });
        };

        renderOrdersTable();

        document.addEventListener("click", event => {
            const trackBtn = event.target.closest("[data-track-order]");
            if (trackBtn) {
                openRatingOrderId = null;
                openReportOrderId = null;
                renderTracking(trackBtn.dataset.trackOrder);
                return;
            }

            const openReviewBtn = event.target.closest("[data-open-order-review]");
            if (openReviewBtn) {
                const id = openReviewBtn.dataset.openOrderReview;
                const order = (U.getBuyerOrders() || []).find(o => String(o.id) === String(id));
                if (!order) return;

                if (!isOrderDelivered(order.status)) {
                    U.toast("Solo puedes calificar el producto una vez que el pedido esté completado o entregado.");
                    return;
                }

                openRatingOrderId = String(openRatingOrderId) === String(id) ? null : id;
                renderTracking(id);
                return;
            }

            const cancelReviewBtn = event.target.closest("[data-cancel-order-review]");
            if (cancelReviewBtn) {
                openRatingOrderId = null;
                renderTracking(cancelReviewBtn.dataset.cancelOrderReview);
                return;
            }

            const openReportBtn = event.target.closest("[data-open-order-report]");
            if (openReportBtn) {
                const id = openReportBtn.dataset.openOrderReport;
                openReportOrderId = String(openReportOrderId) === String(id) ? null : id;
                renderTracking(id);
                if (openReportOrderId) {
                    setTimeout(() => {
                        const reasonSelect = $(`[data-order-report-form="${CSS.escape(id)}"] select[name="reason"]`);
                        reasonSelect?.focus();
                    }, 30);
                }
                return;
            }

            const cancelReportBtn = event.target.closest("[data-cancel-order-report]");
            if (cancelReportBtn) {
                openReportOrderId = null;
                renderTracking(cancelReportBtn.dataset.cancelOrderReport);
                return;
            }

            const acceptMeetingBtn = event.target.closest("[data-accept-meeting]");
            if (acceptMeetingBtn) {
                const id = acceptMeetingBtn.dataset.acceptMeeting;
                if (!U.respondMeeting(id, "Aceptado")) return;
                U.toast("Coordinación aceptada. El pedido está listo para recoger.");
                renderOrdersTable();
                renderTracking(id);
                return;
            }

            const toggleChangeBtn = event.target.closest("[data-toggle-change-meeting]");
            if (toggleChangeBtn) {
                const id = toggleChangeBtn.dataset.toggleChangeMeeting;
                const changeForm = $(`[data-change-meeting-form="${CSS.escape(id)}"]`);
                if (changeForm) {
                    changeForm.hidden = !changeForm.hidden;
                    if (!changeForm.hidden) changeForm.querySelector("input")?.focus();
                }
                return;
            }

            const confirmReceiptBtn = event.target.closest("[data-confirm-receipt]");
            if (confirmReceiptBtn) {
                const id = confirmReceiptBtn.dataset.confirmReceipt;
                if (!U.confirmOrderReceipt(id)) return;
                openRatingOrderId = id;
                U.toast("Recepción confirmada. ¡Pedido completado!");
                renderOrdersTable();
                renderTracking(id);
            }
        });

        document.addEventListener("submit", event => {
            const orderReportForm = event.target.closest("[data-order-report-form]");
            if (orderReportForm) {
                event.preventDefault();

                const user = U.current();
                if (!user || user.role !== "comprador") {
                    U.toast("Debes iniciar sesión como comprador para registrar un reporte.");
                    return;
                }

                const orderId = orderReportForm.dataset.orderReportForm || activeOrderId;
                const productId = orderReportForm.dataset.reportProductId;
                const order = (U.getBuyerOrders() || []).find(o => String(o.id) === String(orderId));
                const product = productId ? getProductById(productId) : null;

                const reason = ($('[name="reason"]', orderReportForm)?.value || "").trim();
                const description = ($('[name="description"]', orderReportForm)?.value || "").trim();

                if (!reason || description.length < 10) {
                    U.toast("Selecciona un motivo y describe el problema (mínimo 10 caracteres).");
                    return;
                }

                const subjectName = order?.name || product?.name || "Producto del pedido";
                const newReport = {
                    id: "REP-" + Date.now().toString().slice(-7),
                    type: reason,
                    reason,
                    subject: subjectName,
                    target: subjectName,
                    productId: productId || order?.productId || null,
                    orderId: order?.id || null,
                    description,
                    severity: reason === "Producto en mal estado" || reason === "Artículo prohibido" ? "Alta" : "Media",
                    status: "Pendiente",
                    response: "",
                    adminMessage: "",
                    date: new Date().toISOString(),
                    user: user.email,
                    sellerEmail: product?.sellerEmail || order?.sellerEmail || "",
                    role: user.role
                };

                const saved = U.update(data => {
                    if (!Array.isArray(data.reports)) {
                        data.reports = [];
                    }
                    data.reports.unshift(newReport);
                });

                if (saved === false) {
                    U.toast("No se pudo registrar el reporte. Inténtalo nuevamente.");
                    return;
                }

                if (typeof U.log === "function") {
                    U.log(`Reportó "${subjectName}" por ${reason}`, "comprador");
                }

                openReportOrderId = null;
                U.toast("Reporte enviado. Redirigiendo a Mis reportes...");

                setTimeout(() => {
                    location.href = "reportar.html";
                }, 600);
                return;
            }

            const orderReviewForm = event.target.closest("[data-order-review-form]");
            if (orderReviewForm) {
                event.preventDefault();

                const user = U.current();
                if (!user || user.role !== "comprador") {
                    U.toast("Debes iniciar sesión como comprador.");
                    return;
                }

                const orderId = orderReviewForm.dataset.orderReviewForm || activeOrderId;
                const productId = orderReviewForm.dataset.reviewProductId;
                const order = (U.getBuyerOrders() || []).find(o => String(o.id) === String(orderId));

                if (!order || !isOrderDelivered(order.status)) {
                    U.toast("Solo puedes valorar después de recibir tu pedido.");
                    return;
                }

                const rating = Number($('[name="rating"]', orderReviewForm)?.value);
                const comment = ($('[name="comment"]', orderReviewForm)?.value || "").trim();

                if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
                    U.toast("Selecciona una calificación válida.");
                    return;
                }

                if (getExistingReview(productId, user.email)) {
                    U.toast("Ya registraste una valoración para este producto.");
                    renderTracking(orderId);
                    return;
                }

                const result = U.update(data => {
                    data.reviews ||= [];
                    data.reviews.unshift({
                        id: "REV-" + Date.now(),
                        orderId: order.id,
                        productId,
                        buyer: user.email,
                        name: user.name,
                        rating,
                        comment,
                        date: new Date().toLocaleDateString("es-PE"),
                        visible: true
                    });
                });

                if (result === false) {
                    U.toast("No se pudo guardar tu valoración.");
                    return;
                }

                if (typeof U.log === "function") {
                    U.log(`Valoró el producto ${order.name} (${rating}/5)`, "comprador");
                }

                openRatingOrderId = null;
                U.toast("Tu valoración fue registrada.");
                renderTracking(orderId);
                return;
            }

            const changeMeetingForm = event.target.closest("[data-change-meeting-form]");
            if (changeMeetingForm) {
                event.preventDefault();
                const id = changeMeetingForm.dataset.changeMeetingForm;
                const comment = changeMeetingForm.querySelector('[name="comment"]')?.value.trim() || "";
                if (!comment) {
                    U.toast("Escribe un comentario con tu preferencia.");
                    return;
                }
                if (!U.respondMeeting(id, "Solicitar cambios", comment)) return;
                U.toast("Solicitud de cambio enviada al vendedor.");
                renderOrdersTable();
                renderTracking(id);
                return;
            }

            const msgForm = event.target.closest("[data-buyer-message-form]");
            if (msgForm) {
                event.preventDefault();
                const id = msgForm.dataset.buyerMessageForm || activeOrderId;
                const input = msgForm.querySelector('[name="message"]');
                const text = (input?.value || "").trim();
                if (!id) {
                    U.toast("Selecciona primero un pedido para enviar mensajes.");
                    return;
                }
                if (!text) {
                    U.toast("Escribe un mensaje antes de enviar.");
                    input?.focus();
                    return;
                }
                if (typeof U.sendOrderMessage !== "function") {
                    U.toast("La función de mensajería no está disponible.");
                    return;
                }
                const sent = U.sendOrderMessage(id, text);
                if (sent === false) {
                    U.toast("No se pudo enviar el mensaje. Intenta nuevamente.");
                    return;
                }
                if (input) input.value = "";
                U.toast("Mensaje enviado.");
                renderTracking(id);
            }
        });
    }

    // VALORACIONES EN DETALLE DE PRODUCTO (SOLO PROMEDIO Y CONTEO)
    function renderReviews(productId) {
        const section = $(".reviews-section");
        if (!section) return;

        const reviews = (U.get().reviews || []).filter(
            review => String(review.productId) === String(productId) && review.visible !== false
        );

        const average = reviews.length
            ? reviews.reduce((sum, review) => sum + Number(review.rating), 0) / reviews.length
            : 0;

        const score = $(".reviews-score", section);

        if (score) {
            score.innerHTML = `
                <strong>${average.toFixed(1)} / 5</strong>
                <span>${reviews.length} valoraciones</span>
            `;
        }
    }

    // CUENTA DEL COMPRADOR
    if (file === "cuenta.html") {
        const form = $("form");

        const user = (U.get().users || []).find(
            item => item.email === session.email
        );

        if (form && user) {
            const fields = $$("input", form);

            if (fields[0]) fields[0].value = user.name || "";
            if (fields[1]) fields[1].value = user.email || "";

            const saveButton = $('button[type="button"]', form);

            saveButton?.addEventListener("click", () => {
                const name = fields[0]?.value.trim() || "";
                const currentPassword = fields[2]?.value || "";
                const newPassword = fields[3]?.value || "";

                if (!name) {
                    U.toast("El nombre es obligatorio.");
                    return;
                }

                if (newPassword && currentPassword !== user.password) {
                    U.toast("La contraseña actual no coincide.");
                    return;
                }

                if (newPassword && newPassword.length < 8) {
                    U.toast("La nueva contraseña debe tener mínimo 8 caracteres.");
                    return;
                }

                const result = U.update(data => {
                    const account = (data.users || []).find(
                        item => item.email === session.email
                    );

                    if (!account) return;

                    account.name = name;

                    if (newPassword) account.password = newPassword;

                    if (data.session) data.session.name = name;
                });

                if (result === false) {
                    U.toast("No se pudieron guardar los cambios.");
                    return;
                }

                U.toast("Tu cuenta se actualizó correctamente.");
            });
        }
    }

    // DASHBOARD DEL COMPRADOR (inicio.html)
    if (file === "inicio.html") {
        const topbarUserName = $(".topbar-user span");
        const topbarAvatar = $(".topbar-user .user-avatar");
        if (topbarUserName && session?.name) {
            topbarUserName.textContent = session.name;
        }
        if (topbarAvatar && session?.name) {
            topbarAvatar.textContent = session.name.trim().charAt(0).toUpperCase() || "C";
        }

        const availableProducts = getProducts();
        const buyerOrders = typeof U.getBuyerOrders === "function" ? (U.getBuyerOrders() || []) : [];
        const favoriteIds = typeof U.getFavorites === "function" ? (U.getFavorites() || []) : [];

        const kpiProducts = $("#buyer-kpi-products");
        const kpiOrders = $("#buyer-kpi-orders");
        const kpiFavorites = $("#buyer-kpi-favorites");

        if (kpiProducts) kpiProducts.textContent = availableProducts.length;
        if (kpiOrders) kpiOrders.textContent = buyerOrders.length;
        if (kpiFavorites) kpiFavorites.textContent = favoriteIds.length;

        const orderListEl = $(".buyer-order-list");
        if (orderListEl) {
            if (!buyerOrders.length) {
                orderListEl.innerHTML = `<p class="muted mb-0">Aún no tienes pedidos registrados.</p>`;
            } else {
                orderListEl.innerHTML = buyerOrders.slice(0, 3).map(order => {
                    const delivered = isOrderDelivered(order.status);
                    const badgeClass = delivered ? "status-delivered" : "status-pending";
                    const formattedDate = formatDate(order.date);

                    return `
                        <div class="buyer-order-item">
                            <div class="buyer-order-info">
                                <strong>${escape(order.name || "Producto")}</strong>
                                <span>Pedido #${escape(order.id)} · ${escape(formattedDate)}</span>
                            </div>
                            <span class="buyer-order-status ${badgeClass}">${escape(order.status || "Pendiente")}</span>
                        </div>
                    `;
                }).join("");
            }
        }

        const activityListEl = $(".buyer-activity-list");
        if (activityListEl) {
            const db = U.get();
            const allActivity = Array.isArray(db.activity) ? db.activity : [];
            const userEmail = String(session?.email || "").toLowerCase();

            const buyerActivity = allActivity.filter(item => {
                const role = String(item?.role || "").toLowerCase();
                const actor = String(item?.user || item?.email || "").toLowerCase();
                return role === "comprador" || (userEmail && actor === userEmail);
            });

            if (buyerActivity.length) {
                activityListEl.innerHTML = buyerActivity.slice(0, 3).map(item => `
                    <div class="buyer-activity-item">
                        <span class="buyer-activity-dot"></span>
                        <div>
                            <strong>${escape(item.text || "Actividad registrada")}</strong>
                            <p>${escape(item.detail || "Movimiento en tu cuenta de comprador.")}</p>
                            <small>${escape(formatDateTime(item.date) || "Reciente")}</small>
                        </div>
                    </div>
                `).join("");
            } else {
                const items = [];

                if (buyerOrders[0]) {
                    items.push({
                        title: `Pedido ${buyerOrders[0].status || "registrado"}`,
                        desc: `${buyerOrders[0].name || "Producto"} (#${buyerOrders[0].id})`,
                        time: formatDate(buyerOrders[0].date)
                    });
                }

                if (favoriteIds.length) {
                    items.push({
                        title: "Productos en favoritos",
                        desc: `Tienes ${favoriteIds.length} producto(s) guardado(s).`,
                        time: "Actualizado"
                    });
                }

                if (!items.length) {
                    items.push({
                        title: "Bienvenido a Emprende+",
                        desc: "Explora el catálogo y realiza tu primer pedido.",
                        time: "Hoy"
                    });
                }

                activityListEl.innerHTML = items.slice(0, 3).map(act => `
                    <div class="buyer-activity-item">
                        <span class="buyer-activity-dot"></span>
                        <div>
                            <strong>${escape(act.title)}</strong>
                            <p>${escape(act.desc)}</p>
                            <small>${escape(act.time)}</small>
                        </div>
                    </div>
                `).join("");
            }
        }
    }

    console.info("UPN Emprende+ | Módulo comprador inicializado:", file);
});