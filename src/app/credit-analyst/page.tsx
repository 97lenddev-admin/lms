import type { Metadata } from "next";
import CreditAnalystApp from "./credit-analyst-app";
import { requireUserRole } from "@/lib/supabase/require-user";
import { loanColumns, loanRowToSubmission, type LoanRow } from "./loans";
import {
  coMakerColumns,
  coMakerRowToDetails,
  numberedCoMakerColumns,
  type LoanCoMakerRow,
} from "./co-makers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Credit Analyst | LMS",
  description: "Create, review, and manage loan applications.",
};

export default async function CreditAnalystPage() {
  const { profile, supabase } = await requireUserRole("Credit Analyst");
  const [{ data, error }, initialCoMakersResult] = await Promise.all([
    supabase
      .from("loans")
      .select(loanColumns)
      .order("created_at", { ascending: false }),
    supabase
      .from("loan_co_makers")
      .select(numberedCoMakerColumns)
      .order("co_maker_number", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);
  let coMakersResult = initialCoMakersResult;
  if (
    coMakersResult.error &&
    ["42703", "PGRST204"].includes(coMakersResult.error.code ?? "")
  ) {
    coMakersResult = await supabase.from("loan_co_makers").select(coMakerColumns);
  }
  const coMakersByLoanId = new Map<string, ReturnType<typeof coMakerRowToDetails>[]>();
  for (const row of (coMakersResult.data ?? []) as LoanCoMakerRow[]) {
    const coMakers = coMakersByLoanId.get(row.loan_id) ?? [];
    coMakers.push(coMakerRowToDetails(row));
    coMakersByLoanId.set(row.loan_id, coMakers);
  }
  return (
    <CreditAnalystApp
      userProfile={profile}
      initialSubmissions={((data ?? []) as LoanRow[]).map(row => {
        const coMakers = coMakersByLoanId.get(row.id) ?? [];
        return {
          ...loanRowToSubmission(row, coMakers[0]),
          secondCoMaker: coMakers[1],
        };
      })}
      loadError={error || coMakersResult.error ? "Unable to load all loan applications or co-maker details right now." : undefined}
    />
  );
}
