/* Fail closed on absent/malformed audit evidence or a high/critical finding
 * in an emitted browser package. Build-tool advisories are separately visible. */
const fs=require("node:fs")
const [bundleFile,auditFile]=process.argv.slice(2)
try{
 const bundle=JSON.parse(fs.readFileSync(bundleFile,"utf8")),audit=JSON.parse(fs.readFileSync(auditFile,"utf8"))
 if(!Number.isSafeInteger(bundle.chunks)||bundle.chunks<1||!Array.isArray(bundle.packages)||!bundle.packages.length||bundle.packages.some(p=>typeof p!=="string")||!audit.vulnerabilities||!audit.metadata?.vulnerabilities||audit.error)throw Error("Incomplete bundle security audit")
 const emitted=new Set(bundle.packages),all=Object.entries(audit.vulnerabilities)
 const included=all.filter(([name])=>emitted.has(name))
 const blockers=included.filter(([,v])=>["critical","high"].includes(v.severity))
 console.log(JSON.stringify({emittedPackages:emitted.size,auditedFindings:all.length,browserFindings:included.map(([name,v])=>({name,severity:v.severity})),buildOrNonEmittedFindings:all.length-included.length},null,2))
 if(blockers.length)throw Error("High/critical advisory in browser bundle: "+blockers.map(([name])=>name).join(", "))
}catch(error){console.error(error.message);process.exitCode=1}
