import {
    uiCtx,
    importReuseModule,
    translations,
    describe,
} from "./reuse/resources.js";
import { filterCatalog, renderCatalog, renderGame } from "./games/render.js";
import { tutorial } from "./games/tutorial.js";

const [{ createPageComposer }, { mountWhenDirect }, { escapeHtml }] =
    await Promise.all([
        importReuseModule("page-composer/index.js"),
        importReuseModule("page-entry.js"),
        importReuseModule("escape-html.js"),
    ]);
const controllers = new WeakMap();

export function unmount(root) {
    controllers.get(root)?.abort();
    controllers.delete(root);
}

export async function mount(root, { signal: parent } = {}) {
    if (parent?.aborted) return;
    unmount(root);
    const controller = new AbortController();
    controllers.set(root, controller);
    const client = uiCtx.capabilities.get("minigames:client");
    if (!client) throw new Error("missing_game_client");
    const signal = AbortSignal.any([
        controller.signal,
        client.signal,
        ...(parent ? [parent] : []),
    ]);
    const pathname = window.location.pathname;
    const [, , pack, gameId, mode] = pathname.split("/");
    const key = pack ? pack + "/" + gameId : null;
    const i18n = await translations();
    const translate = (name) => i18n.t("module.minigames." + name);
    if (signal.aborted) return;
    let payload;
    try {
        payload = await client.load({ key, signal, locale: i18n.locale });
    } catch (error) {
        if (signal.aborted) return;
        throw error;
    }
    if (signal.aborted) return;
    const games = key ? null : payload.map((game) => describe(game, i18n));
    const game = key && payload?.modes.includes(mode) ? payload : null;
    let current = game ? await client.play({ game, mode }) : null;
    if (signal.aborted) return;
    let filter = "";
    let pending = false;

    function render() {
        if (signal.aborted) return;
        const panel = root.querySelector(".minigames-panel");
        if (!panel) return;
        if (games) renderCatalog(panel, games, filter, translate);
        else renderGame(panel, current?.state, translate);
    }

    async function act(action, value) {
        if (pending || !current || signal.aborted) return;
        pending = true;
        try {
            current = await client.play({
                session: current.session,
                action,
                value,
            });
            if (signal.aborted) return;
            render();
            root.querySelector(
                action === "select"
                    ? ".minigames-answer"
                    : ".minigames-input,.minigames-answer:not(:disabled),.minigames-next,.minigames-restart,.minigames-select",
            )?.focus();
        } catch (error) {
            if (error.code === "missing_translation") throw error;
            if (signal.aborted) return;
            uiCtx.capabilities.get("ui:log")("error", "minigames.play.failed", {
                operation: "play",
            });
            uiCtx.capabilities.get("ui:showToast")(translate("error"), {
                variant: "error",
            });
        } finally {
            pending = false;
        }
    }

    root.addEventListener(
        "click",
        (event) => {
            const control = event.target.closest(
                ".minigames-panel button[data-action]",
            );
            if (control) void act(control.dataset.action, control.value);
        },
        { signal },
    );
    root.addEventListener(
        "submit",
        (event) => {
            if (!event.target.matches(".minigames-form")) return;
            event.preventDefault();
            void act(
                "answer",
                event.target.querySelector(".minigames-input").value,
            );
        },
        { signal },
    );
    root.addEventListener(
        "input",
        (event) => {
            if (!event.target.matches(".minigames-filter")) return;
            filter = event.target.value;
            filterCatalog(root, filter);
        },
        { signal },
    );
    const title = escapeHtml(game?.title ?? translate("name"));
    const composer = createPageComposer(root, {
        i18n,
        allowCustomization: false,
        pageContext: {
            title,
            subtitle: escapeHtml(translate(game ? mode + ".help" : "summary")),
        },
        elements: [
            {
                id: "minigames",
                label: title,
                pinned: true,
                gridSize: { default: [12, 6], min: [4, 3], max: "full" },
                render: () => '<section class="minigames-panel"></section>',
            },
        ],
        onRender: render,
    });
    signal.addEventListener(
        "abort",
        () => {
            composer.destroy();
            root.querySelector(".minigames-panel")?.replaceChildren();
        },
        { once: true },
    );
    try {
        await composer.init();
        if (signal.aborted) return;
        const dispose = await uiCtx.capabilities.get("ui:tutorials").mountPage({
            owner: "minigames",
            root,
            signal,
            i18n,
            minRole: "user",
            definitions: [tutorial(pathname, game ? mode : null)],
        });
        if (signal.aborted) dispose();
        else signal.addEventListener("abort", dispose, { once: true });
    } catch (error) {
        controller.abort();
        throw error;
    }
}

await mountWhenDirect(mount);
