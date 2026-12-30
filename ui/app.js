import {
    uiCtx,
    importReuseModule,
    translations,
    describe,
} from "./reuse/resources.js";
import {
    dashboard,
    boosterSelect,
    queueControls,
    renderRewards,
} from "./reuse/progression.js";
import {
    renderRoom,
    renderRoomRoster,
    renderRoomStrategy,
    roomConnection,
} from "./reuse/room.js";
import { pauseDialog } from "./reuse/pause.js";
import { createClock } from "./reuse/clock.js";
import { button } from "./reuse/controls.js";
import { fire, aimWithKeys } from "./games/orbit.js";
import { editTiles } from "./games/boards.js";
import {
    filterCatalog,
    renderCatalog,
    renderGame,
    renderSetup,
} from "./games/render.js";
import {
    announceTransition,
    participantTutorial,
    tutorial,
} from "./games/tutorial.js";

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

export async function mount(root, { signal: parent, shareContext } = {}) {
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
    const shared = shareContext?.resourceType === "minigamesRoom";
    const key = !shared && pack ? pack + "/" + gameId : null;
    const i18n = await translations();
    const translate = (name) => i18n.translate("module.minigames." + name);
    if (signal.aborted) return;
    let payload;
    try {
        payload = shared
            ? []
            : await client.load({ key, signal, locale: i18n.locale });
    } catch (error) {
        if (signal.aborted) return;
        throw error;
    }
    if (signal.aborted) return;
    const games =
        key || shared ? null : payload.map((game) => describe(game, i18n));
    let game = key && payload?.modes.includes(mode) ? payload : null;
    let stats;
    let queue;
    let queueFailed = false;
    let dismissReadyNotice;
    let timer;
    let generation = 0;
    signal.addEventListener(
        "abort",
        () => {
            clearTimeout(timer);
            dismissReadyNotice?.();
        },
        { once: true },
    );
    let current = null;
    let rounds = game?.rounds;
    let difficulty = "standard";
    let filter = "";
    let pending = false;
    let sharedJoinAttempted = false;
    let pendingPlan;
    let recoveringSolo = false;
    let recoveryDeadline;
    let closePause;
    const connection = roomConnection({
        client,
        shared,
        signal,
        render,
        report,
        recover: recoverConnectivity,
        renderRoundControls() {
            const panel = root.querySelector(".minigames-panel");
            if (!signal.aborted && panel) {
                renderRoomStrategy(panel, connection.current(), translate);
                renderRoomRoster(panel, connection.current(), translate);
            }
        },
        renderRoster() {
            const panel = root.querySelector(".minigames-panel");
            if (!signal.aborted && panel)
                renderRoomRoster(panel, connection.current(), translate);
        },
        onBoost(remaining) {
            const panel = root.querySelector(".minigames-panel");
            const counter = panel?.querySelector(".minigames-timer");
            if (!counter) return;
            counter.dataset.deadline = Date.now() + remaining;
            counter.setAttribute("title", translate("boosted"));
            const wave = panel.querySelector(".minigames-wave");
            if (wave)
                wave.style.animationDuration =
                    parseFloat(wave.style.animationDuration) + 5000 + "ms";
            watch(panel);
        },
    });
    const watch = createClock(signal, act);

    async function joinShared() {
        sharedJoinAttempted = true;
        return await connection.send({
            action: "join",
            code: shareContext.payload.code,
            invitation: shareContext.payload.invitation,
            shareId: shareContext.shareId,
        });
    }

    async function recoverConnectivity() {
        if (signal.aborted || globalThis.navigator?.onLine === false) return;
        const { isOffline, recheckConnectivity } =
            await importReuseModule("offline-state.js");
        if (!signal.aborted && isOffline()) await recheckConnectivity();
    }

    function showPause(panel) {
        closePause = pauseDialog(panel, translate, () => void act("resume"));
    }

    function scheduleSoloRecovery() {
        clearTimeout(timer);
        if (!signal.aborted) timer = setTimeout(() => void recoverSolo(), 3000);
    }

    async function recoverSolo() {
        if (signal.aborted || !recoveringSolo) return;
        try {
            await recoverConnectivity();
            if (signal.aborted) return;
            const previous = current;
            current = await client.play({
                signal,
                game: { ...game, rounds },
                session: previous.session,
                action: "state",
            });
            if (signal.aborted) return;
            recoveringSolo = false;
            const panel = root.querySelector(".minigames-panel");
            if (
                previous.session.revision === current.session.revision &&
                !current.state.rewards
            ) {
                const counter = panel.querySelector(".minigames-timer");
                if (counter)
                    counter.dataset.deadline =
                        current.state.previewUntil ||
                        current.state.feedbackUntil ||
                        current.state.deadline;
                watch(panel, current.state);
            } else {
                closePause?.();
                closePause = null;
                render();
                if (current.state.paused) showPause(panel);
                else
                    panel
                        .querySelector(
                            ".minigames-input,.minigames-answer:not(:disabled),.minigames-next,.minigames-review,.minigames-restart,.minigames-select,.minigames-target,.minigames-piece,.minigames-spot",
                        )
                        ?.focus();
            }
            if (
                document.hidden &&
                !closePause &&
                (current.state.board || current.state.feedback)
            )
                void act("pause");
        } catch (error) {
            if (signal.aborted) return;
            report(error, false);
            if (
                error.roomCode === "unavailable" ||
                Date.now() >= recoveryDeadline
            ) {
                recoveringSolo = false;
                closePause?.();
                closePause = null;
                current = null;
                render();
                report(new Error("solo_recovery_failed"));
            } else scheduleSoloRecovery();
        }
    }

    function report(error, notify = true) {
        if (signal.aborted) return;
        if (error.code === "missing_translation") throw error;
        uiCtx.capabilities.get("ui:log")("error", "minigames.play.failed", {
            operation: "play",
        });
        const key = [
            "capacity",
            "waiting",
            "unavailable",
            "invalid",
            "share.unavailable",
        ].includes(error.roomCode)
            ? error.roomCode
            : "error";
        if (notify)
            uiCtx.capabilities.get("ui:showToast")(translate(key), {
                variant: "error",
            });
    }

    async function refreshStats(command = { action: "dashboard" }) {
        stats = await client.progression({ signal, command });
        for (const entry of games ?? []) entry.best = stats.best[entry.key];
    }

    function scheduleQueue(delay) {
        clearTimeout(timer);
        if (signal.aborted || connection.current()) return;
        timer = setTimeout(
            () => void queueAction("queue").catch(report),
            delay,
        );
    }

    async function queueAction(action, format) {
        const request = ++generation;
        clearTimeout(timer);
        try {
            const status = await client.progression({
                signal,
                command: { action, format },
            });
            if (request !== generation || signal.aborted) return;
            const readyCheck =
                status.confirm &&
                !status.ready &&
                (!queue?.confirm || queue.ready);
            queue = status;
            if (!status.confirm || status.ready || readyCheck) {
                dismissReadyNotice?.();
                dismissReadyNotice = null;
            }
            if (status.code) {
                await connection.send({ action: "join", code: status.code });
                if (request !== generation || signal.aborted) return;
                queue = null;
                queueFailed = false;
                return;
            }
            queueFailed = false;
            queueControls(root, status, translate);
            if (readyCheck)
                dismissReadyNotice = uiCtx.capabilities.get("ui:showToast")(
                    translate("rank.ready.notice"),
                    { variant: "info", duration: status.remaining * 1000 },
                );
            if (status.format) scheduleQueue(1500);
        } catch (error) {
            if (request !== generation || signal.aborted) return;
            if (error.code === "missing_translation") throw error;
            const firstFailure = !queueFailed;
            queueFailed = true;
            if (firstFailure) queueControls(root, queue, translate, true);
            // Read current server state after an uncertain action or poll.
            // Never replay a mutation (enqueue, ready, cancel).
            scheduleQueue(3000);
            if (action !== "queue" || firstFailure) throw error;
            report(error, false);
        }
    }

    let hostingRejected = false;
    function canHost() {
        return (
            !hostingRejected &&
            typeof uiCtx.capabilities.get("share:uiGateway")?.mountTrigger ===
                "function" &&
            typeof uiCtx.capabilities.get("share:openPopup") === "function"
        );
    }

    let trigger;
    function render() {
        if (signal.aborted) return;
        const panel = root.querySelector(".minigames-panel");
        if (!panel) return;
        const room = connection.current();
        announceTransition(panel, room, current?.state);
        trigger?.destroy();
        if (room) {
            renderRoom(panel, room, translate, i18n.locale);
            const container = panel.querySelector(".minigames-share");
            if (container && canHost()) {
                trigger = uiCtx.capabilities
                    .get("share:uiGateway")
                    ?.mountTrigger(container, {
                        signal,
                        onActivate: async () => {
                            try {
                                await uiCtx.capabilities.get("share:openPopup")(
                                    {
                                        resourceType: "minigamesRoom",
                                        resourceId: room.invitation,
                                        contentUrl: "/games",
                                        grantedCapabilities: [
                                            "minigames:participate",
                                        ],
                                        supportsReadOnly: true,
                                        allowedPermissions: ["read"],
                                        title:
                                            room.title[i18n.locale] ||
                                            room.title.en,
                                    },
                                );
                            } catch (error) {
                                report(error);
                            }
                        },
                    });
            } else container?.remove();
        } else if (shared) {
            panel.replaceChildren(
                ...(sharedJoinAttempted
                    ? [button("rejoin", translate("join"))]
                    : []),
            );
        } else if (games) {
            renderCatalog(panel, games, filter, translate);
            if (stats) {
                dashboard(panel, stats, games, i18n.locale, translate);
                queueControls(panel, queue, translate, queueFailed);
            }
        } else if (game && !current)
            renderSetup(
                panel,
                mode,
                difficulty,
                translate,
                { ...game, key },
                rounds,
                canHost(),
            );
        else renderGame(panel, current?.state, translate);
        if (game && !game.soloOnly && !current && !room)
            boosterSelect(panel, stats, translate);
        renderRewards(
            panel,
            room?.rewards ?? current?.state.rewards,
            i18n.locale,
            translate,
        );
        watch(panel, current?.state);
        if (room?.board)
            panel
                .querySelector(
                    ".minigames-input,.minigames-target,.minigames-answer:not(:disabled),.minigames-piece,.minigames-spot",
                )
                ?.focus();
    }

    async function act(action, value, target) {
        // A player can choose a strategy and immediately submit an answer.
        // Keep only the first answer until the server confirms that plan.
        if (pending && pendingPlan && action === "answer" && !signal.aborted) {
            pendingPlan.answer ??= value;
            return;
        }
        if (
            pending ||
            recoveringSolo ||
            signal.aborted ||
            (closePause && !["restart", "resume"].includes(action))
        )
            return;
        pending = true;
        try {
            const room = connection.current();
            if (["enqueue", "ready", "cancel"].includes(action))
                return await queueAction(action, value);
            if (action === "visibility") {
                await refreshStats({ action, visible: value === "true" });
                render();
                const details = root.querySelector(".minigames-history");
                if (details) details.open = true;
                return;
            }
            if (action === "piece" || action === "undo") {
                editTiles(
                    root,
                    action,
                    value,
                    (room ?? current.state).board.pieces,
                );
                return;
            }
            const shot = target?.classList.contains("minigames-target")
                ? fire(target, signal)
                : null;
            if (action === "level") {
                difficulty = value;
                render();
                root.querySelector(
                    ".minigames-level[aria-pressed=true]",
                )?.focus();
                return;
            }
            if (shared && action === "rejoin") return await joinShared();
            if (action === "join" && queue?.format) await queueAction("cancel");
            if (action === "join")
                return await connection.send({
                    action,
                    code: value.trim().toUpperCase(),
                });
            if (action === "launch" && value !== "solo") {
                if (!canHost()) {
                    render();
                    uiCtx.capabilities.get("ui:showToast")(
                        translate("share.unavailable"),
                        {
                            variant: "error",
                        },
                    );
                    return;
                }
                return await connection.send({
                    action: "create",
                    style: value,
                    difficulty,
                    key,
                    rounds,
                    mode,
                });
            }
            if (
                room &&
                action === "leave" &&
                stats &&
                room.phase === "finished"
            ) {
                await connection.send({ action });
                await refreshStats();
                render();
                return;
            }
            if (room) {
                if (action === "plan" && room.phase === "playing") {
                    const plan = { code: room.code, round: room.round };
                    pendingPlan = plan;
                    await connection.send({
                        action,
                        value: room.map ? Number(value) : value,
                    });
                    const updated = connection.current();
                    if (
                        plan.answer !== undefined &&
                        !signal.aborted &&
                        updated?.code === plan.code &&
                        updated.round === plan.round &&
                        updated.phase === "playing" &&
                        !updated.submitted
                    )
                        await connection.send({
                            action: "answer",
                            value: plan.answer,
                        });
                    return;
                }
                return await connection.send({ action, value });
            }
            if (
                game?.soloOnly &&
                ["launch", "restart", "review"].includes(action)
            ) {
                const fresh = await client.load({
                    key,
                    signal,
                    locale: i18n.locale,
                });
                if (signal.aborted) return;
                if (!fresh?.soloOnly || !fresh.modes.includes(mode)) {
                    game = null;
                    current = null;
                    render();
                    uiCtx.capabilities.get("ui:showToast")(
                        translate("missing"),
                        { variant: "error" },
                    );
                    return;
                }
                game = fresh;
                rounds = Math.min(rounds, fresh.rounds);
                if (action !== "review") current = null;
            }
            current = await client.play({
                signal,
                key,
                booster: root.querySelector(".minigames-booster")?.value,
                game: { ...game, rounds },
                mode,
                difficulty,
                session: current?.session,
                action,
                value,
            });
            if (signal.aborted) return;
            if (action === "review" && !current.state) {
                current = null;
                render();
                uiCtx.capabilities.get("ui:showToast")(
                    translate("practice.review.unavailable"),
                    { variant: "info" },
                );
                return;
            }
            if (shot) await shot;
            if (signal.aborted) return;
            const panel = root.querySelector(".minigames-panel");
            if (action === "pause" && current.state.paused) {
                watch(panel, current.state);
                showPause(panel);
                return;
            }
            if (closePause) {
                closePause();
                closePause = null;
                if (action === "resume") {
                    const counter = panel.querySelector(".minigames-timer");
                    const state = current.state;
                    if (counter)
                        counter.dataset.deadline =
                            state.previewUntil ||
                            state.feedbackUntil ||
                            state.deadline;
                    watch(panel, state);
                    return;
                }
            }
            render();
            if (signal.aborted) return;
            root.querySelector(
                action === "select"
                    ? ".minigames-answer"
                    : ".minigames-input,.minigames-answer:not(:disabled),.minigames-next,.minigames-review,.minigames-restart,.minigames-select,.minigames-target,.minigames-piece,.minigames-spot",
            )?.focus();
        } catch (error) {
            if (error.roomCode === "share.unavailable") {
                hostingRejected = true;
                render();
            }
            if (
                game?.verified &&
                current &&
                !connection.current() &&
                [
                    "select",
                    "answer",
                    "next",
                    "pause",
                    "resume",
                    "hide",
                    "timeout",
                ].includes(action)
            ) {
                if (signal.aborted) return;
                report(error, false);
                uiCtx.capabilities.get("ui:showToast")(
                    translate("reconnecting"),
                    {
                        variant: "info",
                    },
                );
                recoveringSolo = true;
                recoveryDeadline = Date.now() + 60000;
                scheduleSoloRecovery();
            } else report(error);
        } finally {
            pendingPlan = undefined;
            pending = false;
            if (
                document.hidden &&
                !signal.aborted &&
                action !== "pause" &&
                !closePause &&
                (current?.state.board || current?.state.feedback)
            )
                void act("pause");
        }
    }

    document.addEventListener(
        "visibilitychange",
        () => {
            if (
                document.hidden &&
                !closePause &&
                (current?.state.board || current?.state.feedback)
            )
                void act("pause");
        },
        { signal },
    );
    root.addEventListener(
        "keydown",
        (event) => {
            if (closePause) return;
            if (
                event.key === "Escape" &&
                (current?.state.board || current?.state.feedback)
            )
                void act("pause");
            else aimWithKeys(root, event);
        },
        {
            signal,
        },
    );
    root.addEventListener(
        "click",
        (event) => {
            const control = event.target.closest(
                ".minigames-panel button[data-action]",
            );
            if (control)
                void act(control.dataset.action, control.value, control);
        },
        { signal },
    );
    root.addEventListener(
        "submit",
        (event) => {
            if (event.target.matches(".minigames-join")) {
                event.preventDefault();
                void act(
                    "join",
                    event.target.querySelector(".minigames-code").value,
                );
                return;
            }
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
    root.addEventListener(
        "change",
        (event) => {
            if (event.target.matches(".minigames-roundcount"))
                rounds = Number(event.target.value);
            if (event.target.matches(".minigames-facet"))
                filterCatalog(root, filter);
        },
        { signal },
    );
    const title = escapeHtml(game?.title ?? translate("name"));
    const composer = createPageComposer(root, {
        i18n,
        allowCustomization: false,
        ...(shared
            ? {
                  requireAccountSession: false,
                  enableAccountEnhancements: false,
                  showNavbar: false,
                  persistLayoutPreferences: false,
              }
            : {}),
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
            trigger?.destroy();
            closePause?.();
            composer.destroy();
            root.querySelector(".minigames-panel")?.replaceChildren();
        },
        { once: true },
    );
    try {
        if (game?.verified || payload?.[0]?.verified) {
            try {
                await refreshStats();
            } catch (error) {
                report(error);
            }
        }
        if (signal.aborted) return;
        await composer.init();
        if (!signal.aborted)
            uiCtx.capabilities.get("offline:registerLiveView")?.(root, {
                signal,
                active: () =>
                    Boolean(
                        (connection.current() &&
                            connection.current().phase !== "finished") ||
                        (game?.verified &&
                            current &&
                            (current.state.board ||
                                current.state.feedback ||
                                recoveringSolo)),
                    ),
                view: () => root.querySelector(".minigames-panel"),
            });
        if (games && stats?.ranked) await queueAction("queue").catch(report);
        if (signal.aborted) return;
        if (shared) {
            try {
                await joinShared();
            } catch (error) {
                render();
                report(error);
            }
            if (signal.aborted) return;
        }
        const dispose = await uiCtx.capabilities.get("ui:tutorials").mountPage({
            owner: "minigames",
            root,
            signal,
            i18n,
            ...(shared
                ? {
                      allowGuest: true,
                      definitions: [
                          participantTutorial(
                              pathname,
                              () => connection.current()?.host === true,
                          ),
                      ],
                  }
                : {
                      minRole: "user",
                      definitions: [tutorial(pathname, game ? mode : null)],
                  }),
        });
        if (signal.aborted) dispose();
        else signal.addEventListener("abort", dispose, { once: true });
    } catch (error) {
        controller.abort();
        throw error;
    }
}

await mountWhenDirect(mount);
