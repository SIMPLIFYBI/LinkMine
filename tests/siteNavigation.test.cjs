const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const swc = require("next/dist/build/swc");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function load(file, dependencies = {}) {
  const { code } = swc.transformSync(fs.readFileSync(file, "utf8"), {
    jsc: {
      parser: { syntax: "ecmascript", jsx: true },
      transform: { react: { runtime: "automatic" } },
      target: "es2022",
    },
    module: { type: "commonjs" },
  });
  const exports = {};
  vm.runInNewContext(code, { exports, require: name => dependencies[name] ?? require(name) });
  return exports;
}

const nav = load("app/components/navTabs.js");
const hrefs = tabs => Array.from(tabs, tab => tab.href);

test("desktop and mobile expose the same six core destinations, with Talent Hub first in More", () => {
  const { mainTabs, mobileTabs, moreTabs, careerTabs } = nav;
  assert.deepEqual(hrefs(mainTabs), ["/vault", "/consultants", "/jobs", "/talenthub", "/whats-on", "/intelligence"]);
  assert.deepEqual(hrefs(mobileTabs), ["/", "/vault", "/jobs", "/consultants"]);
  assert.equal(moreTabs[0].href, "/talenthub");
  assert.deepEqual(hrefs(careerTabs), ["/jobs", "/talenthub"]);
  const allMobile = hrefs([...mobileTabs, ...moreTabs]);
  assert.deepEqual(allMobile.sort(), [...hrefs(mainTabs), "/", "/about"].sort());
});

test("home, detail pages and legacy URLs highlight only their own section", () => {
  const tabs = [...nav.mobileTabs, ...nav.moreTabs];
  for (const [path, section] of [
    ["/", "/"], ["/jobs/123", "/jobs"], ["/consultants/new", "/consultants"],
    ["/vault/account", "/vault"], ["/marketplace/resources", "/vault"],
    ["/talenthub", "/talenthub"], ["/training/course", "/whats-on"],
    ["/reports/archive", "/intelligence"], ["/intelligence/reserves", "/intelligence"],
    ["/jobs-extra", null], ["/account", null],
  ]) {
    const matches = tabs.filter(tab => nav.isCurrentSection(path, tab));
    assert.deepEqual(hrefs(matches), section ? [section] : [], path);
  }
});

test("Vault menus retain the public, member and administrator boundaries", () => {
  const { VaultSidebar } = load("app/marketplace/VaultNavigation.client.jsx", {
    "next/link": ({ href, ...props }) => createElement("a", { href, "aria-current": props["aria-current"] }, props.children),
    "@/app/components/NavigationDialog": () => null,
    "@/app/components/VaultLogo": () => null,
  });
  function links(props) {
    const html = renderToStaticMarkup(createElement(VaultSidebar, { activeKey: "discover", ...props }));
    assert.match(html, /href="\/vault" aria-current="page"/);
    return Array.from(html.matchAll(/href="([^"]+)"/g), match => match[1]);
  }
  const publicRoutes = ["/vault", "/vault/resources", "/vault/creators"];
  const memberRoutes = [...publicRoutes, "/vault/submit", "/vault/requests", "/vault/account"];
  assert.deepEqual(links({}), publicRoutes);
  assert.deepEqual(links({ signedIn: false, onRequireAuth() {} }), publicRoutes);
  assert.deepEqual(links({ signedIn: true }), memberRoutes);
  assert.deepEqual(links({ signedIn: true, isAdmin: true }), [...memberRoutes, "/vault/admin"]);
});
