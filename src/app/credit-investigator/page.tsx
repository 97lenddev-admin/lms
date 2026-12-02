import type { Metadata } from "next";
import CreditInvestigatorApp from "./credit-investigator-app";
import { requireUserRole } from "@/lib/supabase/require-user";
import {
  attachInvestigation,
  investigatorLoanColumns,
  legacyInvestigatorLoanColumns,
  loanInvestigationColumns,
  loanRowToInvestigatorLoan,
  type InvestigatorLoanRow,
  type LoanInvestigationRow,
} from "./loans";
import {
  coMakerColumns,
  coMakerRowToDetails,
  numberedCoMakerColumns,
  type LoanCoMakerRow,
} from "../credit-analyst/co-makers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Credit Investigator | LMS",
  description: "Review, claim, and forward loan applications.",
};

export default async function CreditInvestigatorPage() {
  const { user, profile, supabase } = await requireUserRole("Credit Investigator");
  const loadLoans = (columns: string) =>
    supabase
      .from("loans")
      .select(columns)
      .or(
        `claim_status.eq.open,and(claim_status.eq.claimed,claimed_by.eq.${user.id})`,
      )
      .order("created_at", { ascending: false });

  const [initialLoansResult, investigationsResult, initialCoMakersResult] = await Promise.all([
    loadLoans(investigatorLoanColumns),
    supabase
      .from("loan_credit_investigations")
      .select(loanInvestigationColumns)
      .eq("credit_investigator_id", user.id),
    supabase
      .from("loan_co_makers")
      .select(numberedCoMakerColumns)
      .order("co_maker_number", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);
  let loansResult = initialLoansResult;
  let coMakersResult = initialCoMakersResult;

  if (
    coMakersResult.error &&
    ["42703", "PGRST204"].includes(coMakersResult.error.code ?? "")
  ) {
    coMakersResult = await supabase.from("loan_co_makers").select(coMakerColumns);
  }

  const submitterColumnUnavailable = Boolean(
    loansResult.error &&
    (loansResult.error.code === "42703" ||
      loansResult.error.code === "PGRST204" ||
      loansResult.error.message.includes("submitted_by_name")),
  );
  if (submitterColumnUnavailable) {
    loansResult = await loadLoans(legacyInvestigatorLoanColumns);
  }

  const investigationsByLoanId = new Map(
    ((investigationsResult.data ?? []) as LoanInvestigationRow[]).map(row => [row.loan_id, row]),
  );
  const coMakersByLoanId = new Map<string, ReturnType<typeof coMakerRowToDetails>>();
  const secondCoMakersByLoanId = new Map<string, ReturnType<typeof coMakerRowToDetails>>();
  for (const row of (coMakersResult.data ?? []) as LoanCoMakerRow[]) {
    const details = coMakerRowToDetails(row);
    if (row.co_maker_number === 2) secondCoMakersByLoanId.set(row.loan_id, details);
    else if (!coMakersByLoanId.has(row.loan_id)) coMakersByLoanId.set(row.loan_id, details);
  }
  const loans = ((loansResult.data ?? []) as unknown as InvestigatorLoanRow[])
    .filter(row => coMakersByLoanId.has(row.id))
    .map(row =>
      attachInvestigation(
        loanRowToInvestigatorLoan(
          row,
          coMakersByLoanId.get(row.id),
          secondCoMakersByLoanId.get(row.id),
        ),
        investigationsByLoanId.get(row.id),
      ),
    )
    .filter(loan =>
      loan.claimStatus !== "open" ||
      !loan.requiresSecondCoMaker ||
      Boolean(loan.secondCoMaker),
    );

  return (
    <CreditInvestigatorApp
      userProfile={profile}
      initialLoans={loans}
      loadError={loansResult.error || investigationsResult.error || coMakersResult.error ? "Unable to load all loan, co-maker, or investigation details right now." : undefined}
    />
  );
}
