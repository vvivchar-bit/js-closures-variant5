const TestModule = (() => {
    const assert = (condition, message) => {
        if (!condition) {
            throw new Error(message);
        }
    };

    const runTest = async (name, callback) => {
        try {
            await callback();

            return {
                name,
                status: "passed"
            };
        } catch (error) {
            return {
                name,
                status: "failed",
                error: error.message
            };
        }
    };

    const runAll = async () => {
        const { StateMachineModule, DecoratorModule } = window.AppModules;

        const results = [];

        results.push(await runTest("Початковий стан автомата", () => {
            const machine = StateMachineModule.createStateMachine({
                initialState: "closed",
                transitions: {
                    closed: { open: "open" },
                    open: { close: "closed" }
                }
            });

            assert(machine.getState() === "closed", "Початковий стан має бути closed.");
        }));

        results.push(await runTest("Успішний перехід стану", () => {
            const machine = StateMachineModule.createStateMachine({
                initialState: "closed",
                transitions: {
                    closed: { open: "open" },
                    open: { close: "closed" }
                }
            });

            machine.transition("open");

            assert(machine.getState() === "open", "Після transition('open') стан має бути open.");
        }));

        results.push(await runTest("Помилка при неможливому переході", () => {
            const machine = StateMachineModule.createStateMachine({
                initialState: "closed",
                transitions: {
                    closed: { open: "open" }
                }
            });

            let hasError = false;

            try {
                machine.transition("close");
            } catch (error) {
                hasError = true;
            }

            assert(hasError, "Неможливий перехід має викликати помилку.");
        }));

        results.push(await runTest("Виклик onEnter hook", () => {
            const machine = StateMachineModule.createStateMachine({
                initialState: "closed",
                transitions: {
                    closed: { open: "open" }
                }
            });

            let called = false;

            machine.onEnter("open", () => {
                called = true;
            });

            machine.transition("open");

            assert(called, "onEnter hook має бути викликаний.");
        }));

        results.push(await runTest("withValidation: успішна валідація", async () => {
            const fn = async (data) => data;
            const decorated = DecoratorModule.withValidation(fn, {
                amount: (value) => value > 0
            });

            const result = await decorated({ amount: 10 });

            assert(result.amount === 10, "Валідація має пройти для додатної суми.");
        }));

        results.push(await runTest("withValidation: помилка валідації", async () => {
            const fn = async (data) => data;
            const decorated = DecoratorModule.withValidation(fn, {
                amount: (value) => value > 0
            });

            let hasError = false;

            try {
                await decorated({ amount: -5 });
            } catch (error) {
                hasError = true;
            }

            assert(hasError, "Валідація має завершитися помилкою для від’ємної суми.");
        }));

        results.push(await runTest("withRetry: успішне виконання після повторів", async () => {
            const unstableTask = DecoratorModule.createUnstableTask(2);
            const decorated = DecoratorModule.withRetry(unstableTask, 3, 10);
            const result = await decorated({ test: true });

            assert(result.status === "успішно", "withRetry має завершитися успішно.");
        }));

        results.push(await runTest("withTimeout: помилка таймауту", async () => {
            const slowFunction = async () => {
                await DecoratorModule.wait(100);
                return "done";
            };

            const decorated = DecoratorModule.withTimeout(slowFunction, 10);

            let hasError = false;

            try {
                await decorated();
            } catch (error) {
                hasError = true;
            }

            assert(hasError, "withTimeout має завершитися помилкою для повільної функції.");
        }));

        return results;
    };

    return {
        runAll
    };
})();

const runTestsBtn = document.getElementById("runTestsBtn");
const testOutput = document.getElementById("testOutput");

runTestsBtn.addEventListener("click", async () => {
    testOutput.textContent = "Виконання тестів...\n";

    const results = await TestModule.runAll();

    const passed = results.filter((result) => result.status === "passed").length;
    const failed = results.filter((result) => result.status === "failed").length;

    testOutput.textContent = [
        "Результат unit тестів:",
        `Успішно: ${passed}`,
        `Помилки: ${failed}`,
        "",
        ...results.map((result) => {
            if (result.status === "passed") {
                return `✅ ${result.name}`;
            }

            return `❌ ${result.name}: ${result.error}`;
        })
    ].join("\n");
});