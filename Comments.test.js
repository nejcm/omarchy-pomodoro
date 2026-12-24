var assert = require("assert");
var fs = require("fs");
var execFileSync = require("child_process").execFileSync;

var ALLOWED = {
    ".github/workflows/release.yml": 1,
    "BarWidget.qml": 4,
    "Model.test.js": 2,
    "Panel.qml": 4,
    "Service.qml": 7
};

var LITERAL_OR_COMMENT = /"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`|(?<=(?:^|[=(,:;!&|?{}[+]|\breturn)\s*)\/(?![/*])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/|(\/\/.*|\/\*[\s\S]*?\*\/)/g;

function commentLines(path, text) {
    if (/\.ya?ml$/.test(path)) return (text.match(/^\s*#/gm) || []).length;
    var count = 0;
    for (var m of text.matchAll(LITERAL_OR_COMMENT)) if (m[1]) count += m[1].split("\n").length;
    return count;
}

function violations(counts, allowed) {
    var out = [];
    Object.keys(Object.assign({}, allowed, counts)).sort().forEach(function (path) {
        var found = counts[path] || 0;
        var limit = allowed[path] || 0;
        if (found > limit) out.push(path + ": " + found + " comment lines, " + limit + " allowed. Remove the new ones; see Comments in CONTRIBUTING.md");
        if (found < limit) out.push(path + ": " + found + " comment lines, " + limit + " allowed. Lower the number in Comments.test.js");
    });
    return out;
}

assert.strictEqual(commentLines("a.js", 'var u = "http://x"; // real'), 1);
assert.strictEqual(commentLines("a.qml", 'source: "file://x"\ntext: \'/* no */\'\nfont: `//${a}`'), 0);
assert.strictEqual(commentLines("a.qml", 'text: "a \\" // no"\n/* one\n two */ x: 1 // three'), 3);
assert.strictEqual(commentLines("a.js", "s.replace(/[\"/]/g, x) // one\nreturn /https?:\\/\\//.test(s)"), 1);
assert.strictEqual(commentLines("a.js", "var x = a / b; // one\nvar y = c / d;"), 1);
assert.strictEqual(commentLines("a.yml", "# one\non: push\n  # two\nrun: echo '#'"), 2);
assert.deepStrictEqual(violations({ a: 1 }, { a: 1 }), []);
assert.strictEqual(violations({ a: 2, b: 1 }, { a: 1 }).length, 2);
assert.strictEqual(violations({ a: 0 }, { a: 1, gone: 1 }).length, 2);

var counts = {};
execFileSync("git", ["ls-files", "-co", "--exclude-standard", "--", "*.js", "*.mjs", "*.cjs", "*.qml", "*.yml", "*.yaml"],
    { cwd: __dirname, encoding: "utf8" }).split("\n").forEach(function (path) {
    if (path && fs.existsSync(__dirname + "/" + path))
        counts[path] = commentLines(path, fs.readFileSync(__dirname + "/" + path, "utf8"));
});
assert.ok(counts["Service.qml"] !== undefined, "no source files found");
assert.deepStrictEqual(violations(counts, ALLOWED), []);

console.log("Comments.test.js: all assertions passed");
