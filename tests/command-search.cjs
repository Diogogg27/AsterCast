// Run after npm run build with electron tests/command-search.cjs.
const { app, clipboard, globalShortcut } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const temp = fs.mkdtempSync(path.join(process.env.TEMP || app.getPath("temp"), "commands-"));
app.setPath("userData", temp);
const appearance = { homeLayout: process.env.TEST_LAYOUT || "arc", muted: true, colorFlow: 0 };
if (process.env.TEST_THEME) {
  const config = JSON.parse(fs.readFileSync(process.env.TEST_THEME, "utf8")).appearance;
  for (const key of ["accent","surface","theme","density","size","weight","font","hints","icons","texture","opacity"]) {
    appearance[key] = config[key];
  }
}
fs.writeFileSync(path.join(temp, "settings.json"), JSON.stringify({appearance}));
fs.writeFileSync(path.join(temp, "local-cards.json"), JSON.stringify([
  {id: "local:test", title: "Pasta de ilustrações", path: temp, folder: true}
]));
clipboard.readText = async () => "";
let showPalette;
globalShortcut.register = (_,fn) => {showPalette=fn;return true};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
setTimeout(() => { console.error("Test timed out"); app.exit(1); }, 65000);

app.once("browser-window-created", (_, win) => win.webContents.once("did-finish-load", async () => {
  const web = win.webContents;
  const run = expr => web.executeJavaScript(expr);
  const check = async (expr, attempts = 40) => {
    for (let i = 0; i < attempts; i++) {
      if (await run(expr)) return;
      await wait(60);
    }
    throw Error(expr);
  };
  const key = async (keyCode, modifiers = []) => {
    for (const type of ["keyDown", "keyUp"]) web.sendInputEvent({type, keyCode, modifiers});
    await wait(110);
  };
  const input = 'document.querySelector(".search-row input")';
  const current = 'document.querySelector(".command-search .selected span")';
  const type = async text => {
    await web.insertText(text);
    await wait(130);
  };
  const home = '!!document.querySelector(".day-home") && !document.querySelector(".command-search") && document.activeElement === ' + input;
  try {
    await wait(2500);
    await check(home);
    win.focus();
    await wait(180);
    await key("K", ["control"]);
    await check('document.querySelectorAll("[role=rowgroup]").length >= 5', 500);
    await wait(450);
    console.log("results", await run('document.querySelectorAll("[role=row]").length'));
    if (process.env.TEST_SCREENSHOT) fs.writeFileSync(process.env.TEST_SCREENSHOT, (await web.capturePage()).toPNG());
    await key("Up");
    await check('document.querySelector("[role=rowgroup]:last-child [role=row]:last-child").ariaSelected === "true"');
    await key("Down");
    await check('document.getElementById("command-0").ariaSelected === "true"');
    await key("PageDown");
    await check(input + '.getAttribute("aria-activedescendant") === "command-6"');
    await key("PageUp");
    await type("pasta ilustracoes");
    await check(current + '.textContent === "Pasta de ilustrações"');
    await key("K", ["control"]);
    await type("sistema");
    await check('document.querySelector("[role=rowgroup]").ariaLabel === "Sistema"');
    await key("K", ["control"]);
    await type("historico transfer");
    await check(current + '.textContent.includes("Histórico")');
    await key("K", ["control"]);
    await type("zzzzzzzzz-nenhum");
    await check('!!document.querySelector(".search-empty") && !' + input + '.hasAttribute("aria-activedescendant")');
    await key("Escape");
    await check(home);
    await type("produtividade");
    await check(current + '.textContent === "Tradutor"');
    await key("Down");
    await check(current + '.textContent === "Meus favoritos"');
    await key("Up");
    await key("D", ["control"]);
    await check('document.querySelector("[aria-selected=true] .bookmark").ariaPressed === "true"');
    await key("Enter");
    await check('!!document.querySelector(".translator")');
    await key("Escape");
    await check(current + '.textContent === "Tradutor" && document.activeElement === ' + input);
    await key("Escape");
    await check(home);
    await type("=12+2");
    await check('document.querySelector(".selected span").textContent === "14"');
    await key("Escape");
    await type("/");
    await check('!!document.querySelector(".drive-scope")');
    await key("Escape");
    await check(home);
    await run('document.querySelector(".home-go").click()');
    await check('!!document.querySelector(".command-search")');
    const mouse = async selector => {
      const point = await run('(() => {const rect = document.querySelector(' + JSON.stringify(selector) + ').getBoundingClientRect(); return {x: Math.round(rect.x+16), y: Math.round(rect.y+12)}})()');
      web.sendInputEvent({type: "mouseMove", ...point});
      await wait(180);
      for (const type of ["mouseDown", "mouseUp"]) web.sendInputEvent({type, ...point, button:"left", clickCount:1});
      await wait(250);
    };
    const apps = '.command:has(span[title="Abrir aplicativo"])';
    await run('document.querySelector('+JSON.stringify(apps)+').scrollIntoView({block:"center"})');
    await wait(150);
    await mouse(apps);
    await check('!!document.querySelector(".applications-results")');
    await key("Escape");
    await check('!!document.querySelector(".command-search")');
    await mouse(".command-toggle");
    await check(home);
    await type("traducao");
    await check(current + '.textContent === "Tradutor"');
    win.hide();
    await wait(200);
    showPalette();
    await check(home);
    console.log("passed", appearance.homeLayout);
    app.exit(0);
  } catch (error) {
    console.error(error, "focused", win.isFocused(), "groups", await run('Array.from(document.querySelectorAll("[role=rowgroup]"), el => el.ariaLabel)'));
    app.exit(1);
  }
}));
require("../dist-electron/main.js");
