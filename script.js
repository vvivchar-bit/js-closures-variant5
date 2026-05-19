/**
 * Модуль скінченного автомата, створений через IIFE та module pattern.
 * Приватний стан зберігається у замиканні та недоступний напряму ззовні.
 */
const StateMachineModule = (() => {
    /**
     * Створює скінченний автомат.
     * @param {Object} config - Конфігурація автомата.
     * @param {string} config.initialState - Початковий стан.
     * @param {Object} config.transitions - Таблиця переходів.
     * @returns {Object} Публічний API для роботи з автоматом.
     */
    const createStateMachine = ({ initialState, transitions }) => {
        let currentState = initialState;
        const transitionTable = { ...transitions };
        const enterHooks = {};
        const exitHooks = {};
        const history = [];

        const runHooks = (hooks, state, payload) => {
            (hooks[state] || []).forEach((handler) => handler(payload));
        };

        const getAvailableEvents = () => {
            return Object.keys(transitionTable[currentState] || {});
        };

        const transition = (event, payload = {}) => {
            const availableTransitions = transitionTable[currentState] || {};
            const nextState = availableTransitions[event];

            if (!nextState) {
                throw new Error(`Перехід "${event}" неможливий зі стану "${currentState}".`);
            }

            const previousState = currentState;

            runHooks(exitHooks, previousState, {
                event,
                from: previousState,
                to: nextState,
                payload
            });

            currentState = nextState;

            const record = {
                event,
                from: previousState,
                to: nextState,
                createdAt: new Date().toISOString()
            };

            history.push(record);

            runHooks(enterHooks, nextState, {
                event,
                from: previousState,
                to: nextState,
                payload
            });

            return { ...record };
        };

        const onEnter = (state, handler) => {
            if (typeof handler !== "function") {
                throw new Error("Обробник onEnter має бути функцією.");
            }

            enterHooks[state] = [...(enterHooks[state] || []), handler];
        };

        const onExit = (state, handler) => {
            if (typeof handler !== "function") {
                throw new Error("Обробник onExit має бути функцією.");
            }

            exitHooks[state] = [...(exitHooks[state] || []), handler];
        };

        return {
            transition,
            getState: () => currentState,
            getAvailableEvents,
            getHistory: () => history.map((item) => ({ ...item })),
            onEnter,
            onExit
        };
    };

    return {
        createStateMachine
    };
})();

/**
 * Модуль декораторів функцій, створений через IIFE та замикання.
 */
const DecoratorModule = (() => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    /**
     * Додає логування до функції.
     * @param {Function} fn - Початкова функція.
     * @param {Function} logger - Функція логування.
     * @returns {Function} Декорована функція.
     */
    const withLogging = (fn, logger = console.log) => {
        return async (...args) => {
            logger(`Логування: виклик з аргументами ${JSON.stringify(args)}`);

            const result = await fn(...args);

            logger(`Логування: результат ${JSON.stringify(result)}`);

            return result;
        };
    };

    /**
     * Додає валідацію аргументів перед виконанням функції.
     * @param {Function} fn - Початкова функція.
     * @param {Object} schema - Схема валідації.
     * @returns {Function} Декорована функція.
     */
    const withValidation = (fn, schema) => {
        return async (data) => {
            Object.entries(schema).forEach(([field, validator]) => {
                const isValid = validator(data[field], data);

                if (!isValid) {
                    throw new Error(`Помилка валідації поля "${field}".`);
                }
            });

            return fn(data);
        };
    };

    /**
     * Повторює виконання функції у разі помилки.
     * @param {Function} fn - Початкова функція.
     * @param {number} attempts - Кількість спроб.
     * @param {number} delay - Затримка між спробами.
     * @returns {Function} Декорована функція.
     */
    const withRetry = (fn, attempts = 3, delay = 300) => {
        return async (...args) => {
            let lastError = null;

            for (let attempt = 1; attempt <= attempts; attempt += 1) {
                try {
                    return await fn(...args);
                } catch (error) {
                    lastError = error;

                    if (attempt < attempts) {
                        await wait(delay);
                    }
                }
            }

            throw lastError;
        };
    };

    /**
     * Скасовує виконання функції, якщо вона працює довше заданого часу.
     * @param {Function} fn - Початкова функція.
     * @param {number} ms - Ліміт часу в мілісекундах.
     * @returns {Function} Декорована функція.
     */
    const withTimeout = (fn, ms = 1000) => {
        return async (...args) => {
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => {
                    reject(new Error(`Перевищено час очікування: ${ms} мс.`));
                }, ms);
            });

            return Promise.race([fn(...args), timeoutPromise]);
        };
    };

    const createUnstableTask = (failuresBeforeSuccess = 2) => {
        let attempts = 0;

        return async (data) => {
            attempts += 1;
            await wait(250);

            if (attempts <= failuresBeforeSuccess) {
                throw new Error(`Тимчасова помилка під час спроби ${attempts}.`);
            }

            return {
                status: "успішно",
                attempts,
                orderId: `ORD-${Date.now()}`,
                data
            };
        };
    };

    return {
        withLogging,
        withValidation,
        withRetry,
        withTimeout,
        createUnstableTask,
        wait
    };
})();

const stateLabels = {
    closed: "зачинено",
    opening: "відкривається",
    open: "відкрито",
    closing: "зачиняється",
    locked: "заблоковано"
};

const eventLabels = {
    open: "відкрити",
    finishOpening: "завершити відкриття",
    close: "зачинити",
    finishClosing: "завершити зачинення",
    lock: "заблокувати",
    unlock: "розблокувати"
};

const stateDescriptions = {
    closed: "Двері зачинені. Їх можна відкрити або заблокувати.",
    opening: "Двері відкриваються. Можна завершити відкриття або почати зачинення.",
    open: "Двері відкриті. Їх можна зачинити.",
    closing: "Двері зачиняються. Можна завершити зачинення або знову відкрити.",
    locked: "Двері заблоковані. Спочатку потрібно розблокувати."
};

const currentStateElement = document.getElementById("currentState");
const doorVisual = document.getElementById("doorVisual");
const stateDescription = document.getElementById("stateDescription");
const stateLog = document.getElementById("stateLog");
const decoratorLog = document.getElementById("decoratorLog");
const transitionButtons = document.querySelectorAll("[data-event]");

const emailInput = document.getElementById("emailInput");
const amountInput = document.getElementById("amountInput");
const failuresInput = document.getElementById("failuresInput");
const timeoutInput = document.getElementById("timeoutInput");

const loggingBtn = document.getElementById("loggingBtn");
const validationBtn = document.getElementById("validationBtn");
const retryBtn = document.getElementById("retryBtn");
const timeoutBtn = document.getElementById("timeoutBtn");
const fullDemoBtn = document.getElementById("fullDemoBtn");
const clearStateLogBtn = document.getElementById("clearStateLogBtn");
const clearDecoratorLogBtn = document.getElementById("clearDecoratorLogBtn");

const addLog = (container, message, type = "info") => {
    const item = document.createElement("div");
    item.className = `log-item ${type}`;
    item.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    container.prepend(item);
};

const doorMachine = StateMachineModule.createStateMachine({
    initialState: "closed",
    transitions: {
        closed: {
            open: "opening",
            lock: "locked"
        },
        opening: {
            finishOpening: "open",
            close: "closing"
        },
        open: {
            close: "closing"
        },
        closing: {
            finishClosing: "closed",
            open: "opening"
        },
        locked: {
            unlock: "closed"
        }
    }
});

Object.keys(stateDescriptions).forEach((state) => {
    doorMachine.onEnter(state, ({ from, to, event }) => {
        addLog(
            stateLog,
            `onEnter: вхід у стан "${stateLabels[to]}" після події "${eventLabels[event]}" зі стану "${stateLabels[from]}".`,
            "success"
        );
    });

    doorMachine.onExit(state, ({ from, event }) => {
        addLog(
            stateLog,
            `onExit: вихід зі стану "${stateLabels[from]}" перед подією "${eventLabels[event]}".`,
            "warning"
        );
    });
});

const updateStateUI = () => {
    const state = doorMachine.getState();
    const availableEvents = doorMachine.getAvailableEvents();

    currentStateElement.textContent = stateLabels[state];
    stateDescription.textContent = stateDescriptions[state];
    doorVisual.className = `door-area state-${state}`;

    transitionButtons.forEach((button) => {
        button.disabled = !availableEvents.includes(button.dataset.event);
    });
};

transitionButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const event = button.dataset.event;

        try {
            const result = doorMachine.transition(event);
            addLog(
                stateLog,
                `Перехід "${eventLabels[event]}" виконано: ${stateLabels[result.from]} → ${stateLabels[result.to]}.`,
                "success"
            );
        } catch (error) {
            addLog(stateLog, error.message, "error");
        }

        updateStateUI();
    });
});

const getOrderData = () => ({
    email: emailInput.value.trim(),
    amount: Number(amountInput.value)
});

const orderSchema = {
    email: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    amount: (value) => Number.isFinite(value) && value > 0
};

const saveOrder = async (order) => {
    await DecoratorModule.wait(350);

    return {
        status: "збережено",
        order,
        savedAt: new Date().toLocaleTimeString()
    };
};

loggingBtn.addEventListener("click", async () => {
    const decorated = DecoratorModule.withLogging(saveOrder, (message) => {
        addLog(decoratorLog, message, "success");
    });

    const result = await decorated(getOrderData());
    addLog(decoratorLog, `Готово: ${JSON.stringify(result)}`, "success");
});

validationBtn.addEventListener("click", async () => {
    try {
        const decorated = DecoratorModule.withValidation(saveOrder, orderSchema);
        const result = await decorated(getOrderData());

        addLog(decoratorLog, `Валідацію пройдено: ${JSON.stringify(result)}`, "success");
    } catch (error) {
        addLog(decoratorLog, error.message, "error");
    }
});

retryBtn.addEventListener("click", async () => {
    try {
        const unstableTask = DecoratorModule.createUnstableTask(Number(failuresInput.value));
        const decorated = DecoratorModule.withRetry(unstableTask, 4, 300);
        const result = await decorated(getOrderData());

        addLog(decoratorLog, `Повторні спроби успішні: ${JSON.stringify(result)}`, "success");
    } catch (error) {
        addLog(decoratorLog, `Помилка після повторних спроб: ${error.message}`, "error");
    }
});

timeoutBtn.addEventListener("click", async () => {
    try {
        const slowFunction = async (order) => {
            await DecoratorModule.wait(1600);
            return { status: "повільно, але успішно", order };
        };

        const decorated = DecoratorModule.withTimeout(slowFunction, Number(timeoutInput.value));
        const result = await decorated(getOrderData());

        addLog(decoratorLog, `Результат обмеження часу: ${JSON.stringify(result)}`, "success");
    } catch (error) {
        addLog(decoratorLog, error.message, "error");
    }
});

fullDemoBtn.addEventListener("click", async () => {
    try {
        const unstableTask = DecoratorModule.createUnstableTask(Number(failuresInput.value));

        const decorated = DecoratorModule.withLogging(
            DecoratorModule.withValidation(
                DecoratorModule.withRetry(
                    DecoratorModule.withTimeout(unstableTask, Number(timeoutInput.value)),
                    4,
                    300
                ),
                orderSchema
            ),
            (message) => addLog(decoratorLog, message, "success")
        );

        const result = await decorated(getOrderData());

        addLog(decoratorLog, `Повний приклад виконано: ${JSON.stringify(result)}`, "success");
    } catch (error) {
        addLog(decoratorLog, `Повний приклад завершився помилкою: ${error.message}`, "error");
    }
});

clearStateLogBtn.addEventListener("click", () => {
    stateLog.innerHTML = "";
});

clearDecoratorLogBtn.addEventListener("click", () => {
    decoratorLog.innerHTML = "";
});

updateStateUI();
addLog(stateLog, "Скінченний автомат створено через замикання. Початковий стан: зачинено.", "success");
addLog(decoratorLog, "Фабрика декораторів готова до демонстрації.", "success");

window.AppModules = {
    StateMachineModule,
    DecoratorModule
};