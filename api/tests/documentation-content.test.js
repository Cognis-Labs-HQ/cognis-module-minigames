import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { referenceIssues } from "../../scripts/reuse/documentation/validate.js";
import { contentIssues } from "../../scripts/reuse/documentation/content.js";
import cases from "./fixtures/documentation-content.json" with { type: "json" };

const root = resolve(import.meta.dirname, "../..");
const manifest = JSON.parse(
    readFileSync(resolve(root, "manifest.json"), "utf8"),
);

for (const fixture of cases) {
    test(`${fixture.language} rejects stock documentation without rejecting concrete contracts`, () => {
        for (const prose of fixture.rejected) {
            assert.ok(contentIssues(prose).length > 0, prose);
        }
        for (const prose of fixture.accepted) {
            assert.deepEqual(contentIssues(prose), [], prose);
        }
    });
}

for (const language of ["en", "de", "id", "ja"]) {
    test(`${language} reference documents declared settings and route identities`, () => {
        const technical = readFileSync(
            resolve(root, `docs/TECHNICAL.${language}.md`),
            "utf8",
        );
        const routes = JSON.parse(
            readFileSync(resolve(root, "routes.json"), "utf8"),
        );
        const declared = [
            ...(manifest.ui?.preferences ?? []).map((field) => field.key),
            ...routes.map((route) =>
                typeof route === "string" ? route : route.path,
            ),
        ];
        for (const identifier of declared) {
            assert.ok(
                technical.includes(identifier),
                `Missing documented contract: ${identifier}`,
            );
        }
    });

    if (manifest.entrypoints?.cli) {
        test(`${language} reference covers command syntax from the real CLI registration`, async () => {
            const { registerCommands } = await import(
                pathToFileURL(resolve(root, manifest.entrypoints.cli))
            );
            const commands = [];
            registerCommands({
                register: (name, handler, metadata) =>
                    commands.push({ name, ...metadata }),
            });
            assert.ok(
                commands.length > 0,
                "The declared CLI registers usable commands",
            );
            const technical = readFileSync(
                resolve(root, `docs/TECHNICAL.${language}.md`),
                "utf8",
            );
            for (const command of commands) {
                assert.ok(
                    technical.includes(command.usage),
                    `Missing command syntax: ${command.usage}`,
                );
            }
        });
    }
}

for (const language of ["en", "de", "id", "ja"]) {
    test(`${language} marketplace README links resolve from the repository root`, () => {
        const markdown = readFileSync(
            resolve(root, `README.${language}.md`),
            "utf8",
        );
        assert.deepEqual(
            referenceIssues(markdown, root, manifest.repository, root),
            [],
        );
    });
}

test("all locale overview tables match the actual owned deck catalog and localized mode labels", () => {
    const games = ["builtin", "workshop"].flatMap(
        (name) =>
            JSON.parse(
                readFileSync(
                    resolve(root, "data/games", name + ".json"),
                    "utf8",
                ),
            ).games,
    );
    for (const language of ["en", "de", "id", "ja"]) {
        const overview = readFileSync(
            resolve(root, "docs", "README." + language + ".md"),
            "utf8",
        );
        const strings = new Map(
            [
                ...readFileSync(
                    resolve(root, "ui/languages", language, "strings.xml"),
                    "utf8",
                ).matchAll(
                    /<string name="module\.minigames\.([^"]+)">([^<]*)</g,
                ),
            ].map((match) => [match[1], match[2]]),
        );
        const rows = overview
            .split("\n")
            .filter((line) => line.startsWith("| "))
            .slice(2)
            .map((line) =>
                line
                    .slice(1, -1)
                    .split("|")
                    .map((cell) => cell.trim()),
            );
        assert.deepEqual(
            rows,
            games.map((game) => [
                game.title[language],
                game.modes.map((mode) => strings.get(mode)).join(", "),
            ]),
        );
        const technical = readFileSync(
            resolve(root, "docs", "TECHNICAL." + language + ".md"),
            "utf8",
        );
        for (const reference of [
            "ui/assets/",
            "share:uiGateway",
            "share:openPopup",
            "ui:navbarLinks",
        ])
            assert.ok(
                technical.includes(reference),
                language + " " + reference,
            );
    }
});
