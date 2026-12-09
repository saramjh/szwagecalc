import React from "react"

// The public and account workspace share the same actual grid, rail and column.
export const WorkspaceFrame=React.forwardRef(function WorkspaceFrame({sidebar,children,className=""},ref){
 return <main ref={ref} className={"v02-workspace"+(className?" "+className:"")}>
  <aside className="v02-sidebar">{sidebar}</aside>
  <section className="v02-content">{children}</section>
 </main>
})
