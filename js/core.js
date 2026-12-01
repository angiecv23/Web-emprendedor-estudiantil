(() => {
    "use strict";

    const KEY = "upn_emprende_data_v1";
    const ACCESS_KEY = "upn_access_mode";

    const defaults = {
        users: [{
                id: "USR-COMP-001",
                name: "Comprador",
                email: "comprador@upn.pe",
                password: "prueba123",
                role: "comprador",
                active: true
            },
            {
                id: "USR-EMP-001",
                name: "Emprendedor",
                email: "emprendedor@upn.pe",
                password: "prueba123",
                role: "emprendedor",
                active: true
            },
            {
                id: "USR-EMP-002",
                name: "Arte UPN",
                email: "arte@upn.pe",
                password: "prueba123",
                role: "emprendedor",
                active: true
            },
            {
                id: "ADM-001",
                name: "Administrador",
                email: "admin@upn.pe",
                password: "prueba123",
                role: "administrador",
                code: "ADM-001",
                active: true
            }],
        sellers: {
            "emprendedor@upn.pe": {
                businessName: "Dulce Campus",
                category: "Repostería",
                description: "Postres y tortas caseras preparadas para estudiantes UPN.",
                contactEmail: "emprendedor@upn.pe",
                phone: "987654321",
                yapeNumber: "987654321",
                campus: "Los Olivos",
                meetingPoint: "Cafetería principal",
                meetingReference: "Cerca de las mesas centrales"
            },
            "arte@upn.pe": {
                businessName: "Arte UPN",
                category: "Artesanías",
                description: "Piezas artesanales y decorativas hechas a mano.",
                contactEmail: "arte@upn.pe",
                phone: "912345678",
                yapeNumber: "912345678",
                campus: "Los Olivos",
                meetingPoint: "Pabellón A",
                meetingReference: "Entrada principal"
            }
        },
        products: [
            {
                id: "p1",
                name: "Brownies artesanales",
                category: "Postres",
                description: "Brownies de chocolate preparados artesanalmente.",
                price: 12,
                image: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=85",
                seller: "Dulce Campus",
                sellerEmail: "emprendedor@upn.pe",
                stock: 20,
                active: true
            },
            {
                id: "p2",
                name: "Torta de chocolate",
                category: "Repostería",
                description: "Torta casera de chocolate.",
                price: 45,
                image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=85",
                seller: "Dulce Campus",
                sellerEmail: "emprendedor@upn.pe",
                stock: 8,
                active: true
            },
            {
                id: "p3",
                name: "Cerámica decorativa",
                category: "Artesanías",
                description: "Pieza decorativa artesanal.",
                price: 35,
                image: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=900&q=85",
                seller: "Arte UPN",
                sellerEmail: "arte@upn.pe",
                stock: 5,
                active: true
            }
        ],
        orders: [],
        favoritesByUser: {},
        reviews: [],
        reports: [],
        activity: [],
        session: null
    };

    const clone = value => JSON.parse(JSON.stringify(value));

    const createId = prefix => {
        return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    };

    const read = () => {
        try {
            const saved = JSON.parse(localStorage.getItem(KEY) || "{}");

            const data = {
                ...clone(defaults),
                ...saved
            };

            [
                "users",
                "products",
                "orders",
                "reviews",
                "reports",
                "activity"
            ].forEach(key => {
                if (!Array.isArray(data[key])) {
                    data[key] = clone(defaults[key]);
                }
            });

            defaults.users.forEach(defaultUser => {
                const exists = data.users.some(
                    u => String(u.email || "").toLowerCase() === String(defaultUser.email).toLowerCase() &&
                         u.role === defaultUser.role
                );
                if (!exists) {
                    data.users.push(clone(defaultUser));
                }
            });

            if (!data.sellers || typeof data.sellers !== "object") {
                data.sellers = {};
            }

            Object.entries(defaults.sellers || {}).forEach(([sellerEmail, defaultSeller]) => {
                data.sellers[sellerEmail] = {
                    ...clone(defaultSeller),
                    ...(data.sellers[sellerEmail] || {})
                };
            });

            if (!data.favoritesByUser || typeof data.favoritesByUser !== "object") {
                data.favoritesByUser = {};
            }

            if (Array.isArray(data.favorites)) {
                const email = data.session?.email;

                if (email) {
                    data.favoritesByUser[email] ||= [];

                    data.favorites.forEach(id => {
                        if (!data.favoritesByUser[email].includes(id)) {
                            data.favoritesByUser[email].push(id);
                        }
                    });
                }

                delete data.favorites;
            }

            return data;

        } catch (error) {
            console.error("Error leyendo los datos:", error);
            return clone(defaults);
        }
    };

    const write = data => {
        try {
            localStorage.setItem(KEY, JSON.stringify(data));
            return true;
        } catch (error) {
            console.error("Error guardando los datos:", error);
            toast("No se pudo guardar. Revisa el almacenamiento disponible.");
            return false;
        }
    };

    const get = () => read();

    const update = callback => {
        const data = read();

        callback(data);

        if (!write(data)) {
            return false;
        }

        return data;
    };

    const current = () => read().session;

    const isRole = role => {
        const session = current();
        return Boolean(session && session.role === role);
    };

    const requireRole = role => {
        const session = current();

        if (!session || session.role !== role) {
            toast("No tienes permiso para acceder a esta sección.");

            setTimeout(() => {
                location.href = base + "index.html";
            }, 700);

            return false;
        }

        return true;
    };

    const setSession = user => {
        if (!user || !user.email || !user.role) {
            toast("Los datos de sesión no son válidos.");
            return false;
        }

        return update(data => {
            data.session = user;
        });
    };

    const logout = () => {
        update(data => {
            data.session = null;
        });

        location.href = base + "index.html";
    };

    const getProduct = id => {
        return read().products.find(product => product.id === id);
    };

    const saveProduct = product => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            toast("Solo un emprendedor puede gestionar productos.");
            return false;
        }

        if (!product || !product.name?.trim() || !product.description?.trim()) {
            toast("Los datos del producto están incompletos.");
            return false;
        }

        const price = Number(product.price);
        const stock = Number(product.stock);

        if (!Number.isFinite(price) || price <= 0) {
            toast("El precio del producto no es válido.");
            return false;
        }

        if (!Number.isInteger(stock) || stock < 0) {
            toast("El stock del producto no es válido.");
            return false;
        }

        const data = read();

        const existing = product.id
            ? data.products.find(p => p.id === product.id)
            : null;

        if (product.id && !existing) {
            toast("El producto que intentas modificar no existe.");
            return false;
        }

        if (existing && existing.sellerEmail !== session.email) {
            toast("No puedes modificar productos de otro emprendedor.");
            return false;
        }

        const profile = data.sellers[session.email] || {};

        const productData = {
            ...product,
            name: product.name.trim(),
            description: product.description.trim(),
            category: product.category || "Otros",
            price,
            stock,
            seller: profile.businessName || session.businessName || session.name,
            sellerEmail: session.email,
            active: true
        };

        if (existing) {
            Object.assign(existing, productData);
        } else {
            data.products.unshift({
                ...productData,
                id: createId("PROD"),
                createdAt: new Date().toISOString()
            });
        }

        return write(data);
    };

    const deleteProduct = id => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            toast("Solo un emprendedor puede retirar productos.");
            return false;
        }

        const data = read();
        const product = data.products.find(p => p.id === id);

        if (!product || product.sellerEmail !== session.email) {
            toast("No puedes retirar este producto.");
            return false;
        }

        product.active = false;

        return write(data);
    };

    const getFavorites = () => {
        const session = current();

        if (!session || session.role !== "comprador") {
            return [];
        }

        return read().favoritesByUser[session.email] || [];
    };

    const toggleFavorite = productId => {
        const session = current();

        if (!session || session.role !== "comprador") {
            toast("Inicia sesión como comprador.");
            return false;
        }

        const data = read();

        const product = data.products.find(
            p => p.id === productId && p.active !== false
        );

        if (!product) {
            toast("El producto ya no está disponible.");
            return false;
        }

        data.favoritesByUser[session.email] ||= [];

        const list = data.favoritesByUser[session.email];
        const index = list.indexOf(productId);

        if (index >= 0) {
            list.splice(index, 1);
        } else {
            list.push(productId);
        }

        return write(data);
    };

    const removeFavorite = productId => {
        const session = current();

        if (!session || session.role !== "comprador") {
            return false;
        }

        const data = read();

        const list = data.favoritesByUser[session.email] || [];

        data.favoritesByUser[session.email] = list.filter(
            id => id !== productId
        );

        return write(data);
    };

    const currentSeller = () => {
        const session = current();

        if (!session) {
            return null;
        }

        const data = read();

        return data.sellers[session.email] || {
            businessName: session.businessName || session.name,
            category: "Otros",
            description: "",
            contactEmail: session.email,
            phone: "",
            yapeNumber: "",
            campus: session.campus || "",
            meetingPoint: "",
            meetingReference: ""
        };
    };

    const getSeller = email => {
        const data = read();

        const user = data.users.find(u => u.email === email);
        const profile = data.sellers[email] || {};

        return {
            ...profile,
            name: user?.name || "Emprendedor",
            email
        };
    };

    const saveSellerProfile = profileData => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            toast("Solo un emprendedor puede actualizar su negocio.");
            return false;
        }

        if (!profileData || !profileData.businessName?.trim()) {
            toast("Ingresa el nombre de tu emprendimiento.");
            return false;
        }

        const data = read();

        const profile = {
            businessName: profileData.businessName.trim(),
            category: profileData.category || "Otros",
            description: (profileData.description || "").trim(),
            contactEmail: (profileData.contactEmail || session.email).trim(),
            phone: (profileData.phone || "").trim(),
            yapeNumber: (profileData.yapeNumber || "").trim(),
            campus: profileData.campus || "",
            meetingPoint: profileData.meetingPoint || "",
            meetingReference: (profileData.meetingReference || "").trim(),
            updatedAt: new Date().toISOString()
        };

        data.sellers[session.email] = profile;

        const user = data.users.find(u => u.email === session.email);

        if (user) {
            user.businessName = profile.businessName;
        }

        data.products.forEach(product => {
            if (product.sellerEmail === session.email) {
                product.seller = profile.businessName;
            }
        });

        if (!write(data)) {
            return false;
        }

        const updatedSession = {
            ...session,
            businessName: profile.businessName
        };

        data.session = updatedSession;
        write(data);

        toast("Perfil del emprendimiento actualizado.");
        return true;
    };

    const createOrder = orderData => {
        const session = current();

        if (!session || session.role !== "comprador") {
            toast("Inicia sesión como comprador.");
            return null;
        }

        if (!orderData || !orderData.paymentConfirmed || !orderData.proof) {
            toast("Debes confirmar el pago y adjuntar el comprobante.");
            return null;
        }

        const quantity = Number(orderData.quantity);

        if (!Number.isInteger(quantity) || quantity < 1) {
            toast("La cantidad no es válida.");
            return null;
        }

        const data = read();

        const product = data.products.find(
            p => p.id === orderData.productId && p.active !== false
        );

        if (!product) {
            toast("El producto ya no está disponible.");
            return null;
        }

        if (product.sellerEmail === session.email) {
            toast("No puedes comprar tus propios productos.");
            return null;
        }

        if (quantity > Number(product.stock)) {
            toast("No hay suficiente stock disponible.");
            return null;
        }

        const seller = data.sellers[product.sellerEmail] || {};

        const createdOrder = {
            id: createId("PED"),
            productId: product.id,
            name: product.name,
            image: product.image || "",
            quantity,
            price: Number(product.price),
            total: Number(product.price) * quantity,
            buyer: session.email,
            buyerName: session.name || session.email,
            seller: seller.businessName || product.seller || "Emprendimiento",
            sellerEmail: product.sellerEmail,
            sellerPhone: seller.phone || "",
            yapeNumber: seller.yapeNumber || "",
            paymentMethod: "Yape",
            paymentProof: orderData.proof,
            paymentStatus: "Pendiente de validación",
            status: "Pendiente de validación",
            meetingPoint: "",
            meetingReference: "",
            deliveryDate: "",
            deliveryTime: "",
            meetingStatus: "Sin coordinación",
            meetingHistory: [],
            messages: [],
            stockReserved: true,
            deliveryConfirmedByBuyer: false,
            date: new Date().toISOString()
        };

        product.stock -= quantity;
        data.orders.unshift(createdOrder);

        if (!write(data)) {
            return null;
        }

        log("Nuevo pedido: " + createdOrder.id, "Comprador");

        return createdOrder;
    };

    const updatePayment = (orderId, decision) => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            toast("Solo el vendedor puede validar el pago.");
            return false;
        }

        if (!["Aprobado", "Rechazado"].includes(decision)) {
            return false;
        }

        const data = read();
        const order = data.orders.find(o => o.id === orderId);

        if (!order ||
            order.sellerEmail !== session.email ||
            order.paymentStatus !== "Pendiente de validación") {
            toast("No se puede actualizar este pago.");
            return false;
        }

        if (decision === "Aprobado") {
            order.paymentStatus = "Aprobado";
            order.status = "Pago validado";
        } else {
            order.paymentStatus = "Rechazado";
            order.status = "Pago rechazado";

            if (order.stockReserved) {
                const product = data.products.find(
                    p => p.id === order.productId
                );

                if (product) {
                    product.stock += order.quantity;
                }

                order.stockReserved = false;
            }
        }

        order.paymentUpdatedAt = new Date().toISOString();

        if (!write(data)) {
            return false;
        }

        log("Validación de pago: " + orderId + " - " + decision, "Emprendedor");

        return true;
    };

    const proposeMeeting = (orderId, details = {}) => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            toast("Solo el emprendedor puede proponer la coordinación.");
            return false;
        }

        const meetingPoint = (details.meetingPoint || "").trim();
        const meetingReference = (details.meetingReference || "").trim();
        const deliveryDate = details.deliveryDate || "";
        const deliveryTime = details.deliveryTime || "";

        if (!meetingPoint || !deliveryDate || !deliveryTime) {
            toast("Completa el lugar, la fecha y la hora de encuentro.");
            return false;
        }

        const selectedDate = new Date(`${deliveryDate}T${deliveryTime}`);

        if (Number.isNaN(selectedDate.getTime()) || selectedDate < new Date()) {
            toast("La fecha y hora propuestas deben ser futuras.");
            return false;
        }

        const data = read();
        const order = data.orders.find(o => o.id === orderId);

        if (!order ||
            order.sellerEmail !== session.email ||
            order.paymentStatus !== "Aprobado" ||
            ["Entregado", "Completado", "Pago rechazado", "Cancelado"].includes(order.status)) {
            toast("No puedes coordinar este pedido.");
            return false;
        }

        const proposal = {
            meetingPoint,
            meetingReference,
            deliveryDate,
            deliveryTime,
            proposedAt: new Date().toISOString()
        };

        order.meetingPoint = meetingPoint;
        order.meetingReference = meetingReference;
        order.deliveryDate = deliveryDate;
        order.deliveryTime = deliveryTime;
        order.meetingStatus = "Pendiente de respuesta";
        order.status = "Coordinación pendiente";
        order.meetingHistory ||= [];
        order.meetingHistory.push(proposal);

        if (!write(data)) {
            return false;
        }

        log("Nueva propuesta de encuentro para " + orderId, "Emprendedor");

        return true;
    };

    const respondMeeting = (orderId, decision, comment = "") => {
        const session = current();

        if (!session || session.role !== "comprador") {
            toast("Solo el comprador puede responder a la propuesta.");
            return false;
        }

        if (!["Aceptado", "Solicitar cambios"].includes(decision)) {
            return false;
        }

        const data = read();
        const order = data.orders.find(o => o.id === orderId);

        if (!order ||
            order.buyer !== session.email ||
            order.meetingStatus !== "Pendiente de respuesta") {
            toast("No puedes responder a esta coordinación.");
            return false;
        }

        if (decision === "Aceptado") {
            order.meetingStatus = "Aceptado";
            order.status = "Listo para recoger";
        } else {
            order.meetingStatus = "Cambio solicitado";
            order.status = "Cambio de coordinación solicitado";
            order.meetingChangeComment = comment.trim();
        }

        order.meetingResponseAt = new Date().toISOString();

        if (!write(data)) {
            return false;
        }

        log("Respuesta de coordinación: " + orderId + " - " + decision, "Comprador");

        return true;
    };

    const updateOrderStatus = (orderId, status, details = {}) => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            toast("Solo el vendedor puede actualizar pedidos.");
            return false;
        }

        if (status === "Coordinación pendiente" || status === "Listo para recoger") {
            return proposeMeeting(orderId, details);
        }

        if (status === "Entregado") {
            return markOrderDelivered(orderId);
        }

        if (status !== "En preparación") {
            toast("El estado solicitado no es válido.");
            return false;
        }

        const data = read();
        const order = data.orders.find(o => o.id === orderId);

        if (!order ||
            order.sellerEmail !== session.email ||
            order.paymentStatus !== "Aprobado" ||
            !["Pago validado", "En preparación"].includes(order.status)) {
            toast("No puedes actualizar este pedido.");
            return false;
        }

        order.status = "En preparación";

        if (!write(data)) {
            return false;
        }

        log("Pedido en preparación: " + orderId, "Emprendedor");

        return true;
    };

    const markOrderDelivered = orderId => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            toast("Solo el emprendedor puede registrar la entrega.");
            return false;
        }

        const data = read();
        const order = data.orders.find(o => o.id === orderId);

        if (!order || order.sellerEmail !== session.email) {
            toast("No se encontró el pedido.");
            return false;
        }

        if (order.paymentStatus !== "Aprobado") {
            toast("Primero confirma que te llegó el pago.");
            return false;
        }

        if (["Entregado", "Completado"].includes(order.status)) {
            toast("Este pedido ya fue marcado como entregado.");
            return false;
        }

        order.status = "Entregado";
        order.deliveredAt = new Date().toISOString();

        if (!write(data)) {
            return false;
        }

        log("Pedido marcado como entregado: " + orderId, "Emprendedor");

        return true;
    };

    const confirmOrderReceipt = orderId => {
        const session = current();

        if (!session || session.role !== "comprador") {
            toast("Solo el comprador puede confirmar la recepción.");
            return false;
        }

        const data = read();
        const order = data.orders.find(o => o.id === orderId);

        if (!order ||
            order.buyer !== session.email ||
            !["Entregado", "Pendiente de confirmación"].includes(order.status)) {
            toast("No puedes confirmar este pedido.");
            return false;
        }

        order.status = "Completado";
        order.deliveryConfirmedByBuyer = true;
        order.confirmedAt = new Date().toISOString();
        order.stockReserved = false;

        if (!write(data)) {
            return false;
        }

        log("Pedido recibido y confirmado: " + orderId, "Comprador");

        return true;
    };

    const sendOrderMessage = (orderId, message) => {
        const session = current();
        const content = String(message || "").trim();

        if (!session || !["comprador", "emprendedor"].includes(session.role)) {
            toast("Inicia sesión para enviar mensajes.");
            return false;
        }

        if (!content) {
            toast("Escribe un mensaje antes de enviarlo.");
            return false;
        }

        if (content.length > 1000) {
            toast("El mensaje no puede superar los 1000 caracteres.");
            return false;
        }

        const data = read();
        const order = data.orders.find(o => o.id === orderId);

        if (!order) {
            toast("El pedido no existe.");
            return false;
        }

        const isBuyer = session.role === "comprador" && order.buyer === session.email;
        const isSeller = session.role === "emprendedor" && order.sellerEmail === session.email;

        if (!isBuyer && !isSeller) {
            toast("No tienes permiso para escribir en este pedido.");
            return false;
        }

        order.messages ||= [];

        order.messages.push({
            id: createId("MSG"),
            sender: session.email,
            senderName: session.name || session.email,
            senderRole: session.role,
            content,
            date: new Date().toISOString(),
            read: false
        });

        if (!write(data)) {
            return false;
        }

        return true;
    };

    const getOrderMessages = orderId => {
        const session = current();

        if (!session) {
            return [];
        }

        const data = read();
        const order = data.orders.find(o => o.id === orderId);

        if (!order) {
            return [];
        }

        const authorized =
            (session.role === "comprador" && order.buyer === session.email) ||
            (session.role === "emprendedor" && order.sellerEmail === session.email);

        if (!authorized) {
            return [];
        }

        return order.messages || [];
    };

    const markOrderMessagesRead = orderId => {
        const session = current();

        if (!session) {
            return false;
        }

        const data = read();
        const order = data.orders.find(o => o.id === orderId);

        if (!order) {
            return false;
        }

        const authorized =
            (session.role === "comprador" && order.buyer === session.email) ||
            (session.role === "emprendedor" && order.sellerEmail === session.email);

        if (!authorized) {
            return false;
        }

        order.messages ||= [];

        order.messages.forEach(message => {
            if (message.sender !== session.email) {
                message.read = true;
            }
        });

        return write(data);
    };

    const getBuyerOrders = () => {
        const session = current();

        if (!session || session.role !== "comprador") {
            return [];
        }

        return read().orders.filter(
            order => order.buyer === session.email
        );
    };

    const getSellerOrders = () => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            return [];
        }

        return read().orders.filter(
            order => order.sellerEmail === session.email
        );
    };

    const getSellerProducts = () => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            return [];
        }

        return read().products.filter(
            product => product.sellerEmail === session.email
        );
    };

    const getSellerDashboard = () => {
        const session = current();

        if (!session || session.role !== "emprendedor") {
            return null;
        }

        const data = read();

        const products = data.products.filter(
            product => product.sellerEmail === session.email
        );

        const orders = data.orders.filter(
            order => order.sellerEmail === session.email
        );

        const completedOrders = orders.filter(
            order => order.status === "Completado"
        );

        const totalSales = completedOrders.reduce(
            (total, order) => total + Number(order.total || 0),
            0
        );

        return {
            totalProducts: products.filter(p => p.active !== false).length,
            totalOrders: orders.length,
            pendingPayments: orders.filter(
                o => o.paymentStatus === "Pendiente de validación"
            ).length,
            pendingDeliveries: orders.filter(
                o => [
                    "Pago validado",
                    "En preparación",
                    "Coordinación pendiente",
                    "Cambio de coordinación solicitado",
                    "Listo para recoger",
                    "Entregado",
                    "Pendiente de confirmación"
                ].includes(o.status)
            ).length,
            totalSales,
            recentOrders: orders.slice(0, 5),
            recentActivity: data.activity.slice(0, 5)
        };
    };

    const log = (message, role = "Sistema") => {
        const data = read();

        data.activity.unshift({
            id: createId("ACT"),
            text: message,
            role,
            date: new Date().toLocaleString("es-PE")
        });

        data.activity = data.activity.slice(0, 500);

        return write(data);
    };

    const escapeHTML = value => {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    };

    const money = value => {
        return `S/ ${Number(value || 0).toFixed(2)}`;
    };

    const toast = message => {
        if (typeof document === "undefined") {
            return;
        }

        let element = document.querySelector(".app-toast");

        if (!element) {
            element = document.createElement("div");
            element.className = "app-toast";
            element.setAttribute("role", "status");
            element.setAttribute("aria-live", "polite");
            document.body.append(element);
        }

        element.textContent = message;
        element.classList.add("show");

        clearTimeout(element._timer);

        element._timer = setTimeout(() => {
            element.classList.remove("show");
        }, 3000);
    };

    const path = location.pathname;

    const base = /\/(comprador|emprendedor|administrador)\//.test(path)
        ? "../"
        : "";

    document.addEventListener("DOMContentLoaded", () => {
        document.body.classList.add("app-ready");

        const savedMode = localStorage.getItem(ACCESS_KEY) || "normal";
        document.body.dataset.accessMode = savedMode;

        document.querySelectorAll(".mobile-menu-check").forEach(check => {
            check.addEventListener("change", () => {
                document.body.classList.toggle("menu-open", check.checked);
            });
        });

        document.querySelectorAll(".sidebar-bottom a").forEach(link => {
            link.addEventListener("click", event => {
                event.preventDefault();
                logout();
            });
        });
    });

    window.UPN = {
        KEY,
        get,
        update,
        current,
        setSession,
        logout,
        requireRole,
        getProduct,
        saveProduct,
        deleteProduct,
        getFavorites,
        toggleFavorite,
        removeFavorite,
        currentSeller,
        getSeller,
        saveSellerProfile,
        createOrder,
        updatePayment,
        updateOrderStatus,
        proposeMeeting,
        respondMeeting,
        markOrderDelivered,
        confirmOrderReceipt,
        sendOrderMessage,
        getOrderMessages,
        markOrderMessagesRead,
        getBuyerOrders,
        getSellerOrders,
        getSellerProducts,
        getSellerDashboard,
        log,
        toast,
        escapeHTML,
        money,
        base
    };
})();