import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/supabase";
import { Loading, Shell } from "../_ui/shell";
import { AskForm } from "./ask-form";

export const metadata = { title: "Ask your data · Financial dashboard" };

async function Content() {
  await requireOwner();
  return (
    <>
      <p className="mt-4 text-sm text-zinc-700">Load a bank CSV and ask a question in plain English. Claude only picks how to chart it; your code adds up the rows. The file is read, charted and discarded.</p>
      <AskForm aiOn={Boolean(process.env.ANTHROPIC_API_KEY)} />
    </>
  );
}

export default function AskPage() {
  return (
    <Shell title="Ask your data">
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </Shell>
  );
}
