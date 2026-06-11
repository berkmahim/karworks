import { auth } from "@clerk/nextjs/server";
import { FileClock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fetchPlatformAudit } from "@/lib/api";
interface PageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}
function firstParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}
export default async function AdminAuditPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : {};
  const search = firstParam(params, "search") ?? "";
  const action = firstParam(params, "action") ?? "";
  const page = Number(firstParam(params, "page") ?? "1");
  const { getToken } = await auth();
  const token = await getToken();
  const data = token
    ? await fetchPlatformAudit(token, {
        search: search || undefined,
        action: action || undefined,
        page,
        pageSize: 50,
      })
    : { rows: [], total: 0, page: 1, pageSize: 50 };
  return (
    <div className="flex flex-col gap-7">
      {" "}
      <section className="border-b border-border pb-7">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
          {" "}
          Audit{" "}
        </p>{" "}
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {" "}
          Platform audit log{" "}
        </h1>{" "}
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          {" "}
          Cross-tenant audit feed for support, admin actions, exports, and
          operational changes.{" "}
        </p>{" "}
      </section>{" "}
      <form className="grid gap-3 rounded-sm border border-border bg-card/85 p-4 md:grid-cols-[1fr_280px_auto]">
        {" "}
        <Input
          name="search"
          defaultValue={search}
          placeholder="Search target, actor, org, or action"
        />{" "}
        <Input
          name="action"
          defaultValue={action}
          placeholder="Exact action, e.g. admin.credits.adjust"
        />{" "}
        <Button type="submit">Filter</Button>{" "}
      </form>{" "}
      <Card className="border-border bg-card/85">
        {" "}
        <CardContent className="p-0">
          {" "}
          <Table>
            
            <TableHeader>
              
              <TableRow>
                
                <TableHead>Action</TableHead> <TableHead>Actor</TableHead>
                <TableHead>Target</TableHead> <TableHead>Metadata</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              
              {data.rows.map((row) => (
                <TableRow key={row.id}>
                  
                  <TableCell>
                    {" "}
                    <div className="flex items-center gap-2">
                      {" "}
                      <FileClock className="h-4 w-4 text-muted-foreground" />{" "}
                      <span className="font-medium">{row.action}</span>{" "}
                    </div>{" "}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {" "}
                    {row.actorUserId}{" "}
                  </TableCell>
                  <TableCell>
                    {" "}
                    <div>
                      {" "}
                      <p>{row.targetType}</p>{" "}
                      <p className="font-mono text-xs text-muted-foreground">
                        {" "}
                        {row.targetId}{" "}
                      </p>{" "}
                    </div>{" "}
                  </TableCell>
                  <TableCell className="max-w-[360px] truncate font-mono text-xs text-muted-foreground">
                    {" "}
                    {row.metadata ? JSON.stringify(row.metadata) : "—"}{" "}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {" "}
                    {new Date(row.createdAt).toLocaleString("en-US")}{" "}
                  </TableCell>
                </TableRow>
              ))}
              {data.rows.length === 0 ? (
                <TableRow>
                  
                  <TableCell
                    colSpan={5}
                    className="py-12 text-center text-muted-foreground"
                  >
                    {" "}
                    No audit events matched this filter.{" "}
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>{" "}
        </CardContent>{" "}
      </Card>{" "}
    </div>
  );
}
