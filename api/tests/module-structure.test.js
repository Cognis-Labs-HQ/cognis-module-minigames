import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validateModuleStructure } from "../../scripts/module-structure.js";

test("module layout follows the template concern paths", async () => {
    assert.deepEqual(
        await validateModuleStructure(resolve(import.meta.dirname, "../..")),
        [],
    );
});

test("structure validation rejects misplaced CSS, artwork and flat route handlers", async (context) => {
    const root = await mkdtemp(join(tmpdir(), "module-structure-"));
    context.after(() => rm(root, { recursive: true, force: true }));
    for (const file of [
        "manifest.json",
        "package.json",
        "routes.json",
        "bootstrap.js",
    ])
        await writeFile(join(root, file), "{}");
    await mkdir(join(root, "ui/styles"), { recursive: true });
    await mkdir(join(root, "api/routes/example"), { recursive: true });
    await writeFile(join(root, "ui/styles/example.css"), "");
    await writeFile(join(root, "api/routes/example/index.js"), "");
    assert.deepEqual(await validateModuleStructure(root), []);
    await writeFile(join(root, "ui/example.css"), "");
    await writeFile(join(root, "api/example-routes.js"), "");
    await mkdir(join(root, "ui/art"));
    await writeFile(join(root, "ui/art/example.svg"), "");
    assert.equal((await validateModuleStructure(root)).length, 3);
});

test("module locale keys use period-delimited segments", async () => {
    for (const locale of ["de", "en", "id", "ja"]) {
        const xml = await readFile(
            new URL(
                `../../ui/languages/${locale}/strings.xml`,
                import.meta.url,
            ),
            "utf8",
        );
        for (const match of xml.matchAll(/<string name="(module\.[^"]+)"/g))
            assert.match(match[1], /^module(?:\.[a-z0-9]+)+$/);
    }
});

test("declared routes use explicit path and access descriptors", async () => {
    const routes = JSON.parse(
        await readFile(new URL("../../routes.json", import.meta.url), "utf8"),
    );
    assert.ok(Array.isArray(routes));
    for (const route of routes) {
        assert.ok(route && typeof route === "object" && !Array.isArray(route));
        assert.equal(typeof route.path, "string");
        assert.ok(route.path.startsWith("/"));
        assert.ok(
            route.access &&
                typeof route.access === "object" &&
                !Array.isArray(route.access),
        );
        assert.ok(
            route.access.public === true ||
                (typeof route.access.minRole === "string" &&
                    route.access.minRole.length > 0),
        );
    }
});
