import { ownerEmail } from "@/lib/auth/supabase";
import { getPeriodFigures, getTrend } from "@/lib/dashboard";
import { latestReport } from "@/lib/db/reports";
import { PERIOD } from "@/lib/db/statements";
import { buildReportMarkdown } from "@/lib/report";

/** One month's report as a Markdown download. Owner only. Figures are computed by code; saved commentary is labelled as Claude's. */
export async function GET(request: Request): Promise<Response> {
  if (!(await ownerEmail())) return new Response("Not found", { status: 404 });
  const period = new URL(request.url).searchParams.get("period") ?? "";
  if (!PERIOD.test(period)) return new Response("Choose a month, as ?period=YYYY-MM.", { status: 400 });
  try {
    const [figures, trend, report] = await Promise.all([getPeriodFigures(period), getTrend(period), latestReport(period)]);
    const commentary = report?.commentary ? { text: report.commentary, createdAt: report.created_at.toISOString().slice(0, 10) } : null;
    return new Response(buildReportMarkdown(figures, trend, commentary), {
      headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="financial-report-${period}.md"`, "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("report export failed", e);
    return new Response("The report could not be built. Check the database connection.", { status: 500 });
  }
}
