document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const STORAGE_KEY = "upn_access_mode";
    const DEFAULT_MODE = "normal";

    const validModes = [
        "normal",
        "deuteranopia",
        "protanopia",
        "tritanopia",
        "alto-contraste"
    ];

    const savedMode = localStorage.getItem(STORAGE_KEY);
    const initialMode = validModes.includes(savedMode)
        ? savedMode
        : DEFAULT_MODE;

    const applyMode = mode => {
        if (!validModes.includes(mode)) return;

        document.body.dataset.accessMode = mode;
        localStorage.setItem(STORAGE_KEY, mode);

        document.querySelectorAll('input[name="modo"]').forEach(radio => {
            radio.checked = radio.value === mode;
        });
    };

    document.querySelectorAll('input[name="modo"]').forEach(radio => {
        radio.addEventListener("change", () => {
            if (radio.checked) {
                applyMode(radio.value);
            }
        });
    });

    applyMode(initialMode);
});
