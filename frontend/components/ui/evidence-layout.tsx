import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
export interface EvidenceKpi {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
}
export interface RubricMatrixRow {
  criterion: string;
  evidence: ReactNode;
  score: ReactNode;
  action?: ReactNode;
}
export function EvidenceKpiStrip({
  items,
  className,
}: {
  items: EvidenceKpi[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "grid border-y border-border bg-background sm:grid-cols-2 lg:grid-cols-4",
        className,
      )}
    >
      
      {items.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            "px-5 py-5",
            index > 0 && "border-t border-border sm:border-l sm:border-t-0",
          )}
        >
          
          <dt className="text-[11px] font-medium uppercase text-muted-foreground">
            
            {item.label}
          </dt>
          <dd className="mt-2 text-3xl font-semibold tracking-tight text-foreground tabular-nums">
            
            {item.value}
          </dd>
          {item.detail ? (
            <p className="mt-2 max-w-[22rem] text-xs leading-5 text-muted-foreground">
              
              {item.detail}
            </p>
          ) : null}
        </div>
      ))}
    </dl>
  );
}
export function SupportModeBanner({
  label = "View-as Candidate",
  description,
  className,
}: {
  label?: string;
  description: ReactNode;
  className?: string;
}) {
  return (
    <aside
      className={cn(
        "flex flex-col gap-4 border-y border-border bg-muted/20 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      
      <div>
        
        <p className="font-medium text-foreground">{label}</p>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          {description}
        </p>
      </div>
      <div
        aria-readonly="true"
        className="inline-flex h-10 items-center border border-border bg-background px-3 font-mono text-xs uppercase text-muted-foreground"
      >
        
        Read only
      </div>
    </aside>
  );
}
export function HairlinePanel({
  title,
  meta,
  children,
  className,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-y border-border", className)}>
      
      <header className="flex flex-col gap-2 border-b border-border px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
        
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          
          {title}
        </h2>
        {meta ? (
          <div className="text-sm text-muted-foreground">{meta}</div>
        ) : null}
      </header>
      {children}
    </section>
  );
}
export function RubricMatrix({
  rows,
  empty,
}: {
  rows: RubricMatrixRow[];
  empty?: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      
      <table className="w-full min-w-[760px] border-collapse text-sm">
        
        <thead>
          
          <tr className="border-b border-border text-left text-[11px] font-medium uppercase text-muted-foreground">
            
            <th className="w-[22%] px-5 py-3">Criterion</th>
            <th className="px-5 py-3">Evidence</th>
            <th className="w-[14%] px-5 py-3">Score</th>
            <th className="w-[18%] px-5 py-3 text-right">Human check</th>
          </tr>
        </thead>
        <tbody>
          
          {rows.length > 0 ? (
            rows.map((row) => (
              <tr key={row.criterion} className="border-b border-border">
                
                <td className="px-5 py-4 align-top font-medium text-foreground">
                  
                  {row.criterion}
                </td>
                <td className="px-5 py-4 align-top text-muted-foreground">
                  
                  {row.evidence}
                </td>
                <td className="px-5 py-4 align-top font-mono text-sm text-foreground">
                  
                  {row.score}
                </td>
                <td className="px-5 py-4 text-right align-top text-xs text-muted-foreground">
                  
                  {row.action ?? "Reviewer required"}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              
              <td
                colSpan={4}
                className="px-5 py-12 text-center text-muted-foreground"
              >
                
                {empty ?? "No rubric evidence is available yet."}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
