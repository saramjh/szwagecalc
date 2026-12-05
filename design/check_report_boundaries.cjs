// Enforce the reporting module's dependency direction without another dependency.
const fs = require("fs")
const path = require("path")
const parser = require("@babel/parser")
const root = path.resolve(__dirname, "../src")
const folder = path.join(root, "features/reports")
const modules = fs.readdirSync(folder).filter(f => f.endsWith(".js") && !f.endsWith(".test.js"))
const imports = file => parser.parse(fs.readFileSync(file, "utf8"), {
  sourceType: "module", plugins: ["jsx"]
}).program.body.filter(n => n.type === "ImportDeclaration").map(n => n.source.value)
const graph = new Map()
for (const file of modules) {
  const deps = imports(path.join(folder, file))
  if (/Model\.js$|Repository\.js$/.test(file)) {
    for (const dep of deps) {
      if (/react|supabaseClient|contexts\/|components\/|incubator\/|use[A-Z]/i.test(dep))
        throw Error(file + " has a UI or concrete-client dependency: " + dep)
    }
  }
  graph.set(file, deps.filter(d => d.startsWith("./")).map(d => d.slice(2).replace(/\.js$/, "") + ".js").filter(d => modules.includes(d)))
}
function visit(file, active = new Set(), seen = new Set()) {
  if (active.has(file)) throw Error("Report dependency cycle: " + file)
  if (seen.has(file)) return
  active.add(file)
  for (const dep of graph.get(file)) visit(dep, active, seen)
  active.delete(file)
  seen.add(file)
}
for (const file of modules) visit(file)
for (const file of ["MonthlyReportModal.js", "AnalyticsModal.js"]) {
  const deps = imports(path.join(root, "components", file))
  if (deps.some(d => /supabaseClient|rateLookup|reportRepository|ReportCacheContext/.test(d)))
    throw Error(file + " must access report data through its hook")
}
console.log("PASS reporting boundary:", modules.length, "modules, no internal dependency cycle, no concrete DB access in views or models")
