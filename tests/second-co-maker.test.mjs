import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const analystApp = readFileSync(
  new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
  "utf8",
);
const analystActions = readFileSync(
  new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
  "utf8",
);
const investigatorApp = readFileSync(
  new URL("../src/app/credit-investigator/credit-investigator-app.tsx", import.meta.url),
  "utf8",
);
const investigatorActions = readFileSync(
  new URL("../src/app/credit-investigator/actions.ts", import.meta.url),
  "utf8",
);
const investigatorPage = readFileSync(
  new URL("../src/app/credit-investigator/page.tsx", import.meta.url),
  "utf8",
);
const investigatorLoans = readFileSync(
  new URL("../src/app/credit-investigator/loans.ts", import.meta.url),
  "utf8",
);
const migration = readFileSync(
  new URL("../supabase/migrations/20261202093748_add_second_co_maker_workflow.sql", import.meta.url),
  "utf8",
);
const reopenMigration = readFileSync(
  new URL("../supabase/migrations/20261202095011_reopen_second_co_maker_requests.sql", import.meta.url),
  "utf8",
);
const reclaimMigration = readFileSync(
  new URL("../supabase/migrations/20261202101014_reuse_investigation_when_reclaiming.sql", import.meta.url),
  "utf8",
);

test("credit investigator confirms a second co-maker request", () => {
  assert.match(investigatorApp, /Request second co-maker/);
  assert.match(investigatorApp, /Request a second co-maker\?/);
  assert.match(investigatorApp, /Confirm request/);
  assert.match(investigatorApp, /requestSecondCoMaker\(loan\.databaseId\)/);
  assert.match(investigatorActions, /coborrowers_2: true,[\s\S]*claim_status: "open",[\s\S]*claimed_by: null/);
  assert.match(investigatorActions, /\.eq\("claimed_by", user\.id\)/);
  assert.match(investigatorActions, /\.eq\("claim_status", "claimed"\)/);
});

test("credit analyst can add or view the requested second co-maker", () => {
  assert.match(analystApp, /loan\.requiresSecondCoMaker/);
  assert.match(analystApp, /"Add second co-maker"/);
  assert.match(analystApp, /openSecondCoMaker\(loan, "dashboard"\)/);
  assert.match(analystApp, /createLoanCoMaker\(loan\.databaseId, form, activeCoMakerNumber\)/);
  assert.match(analystActions, /co_maker_number: coMakerNumber/);
  assert.match(analystActions, /coMakerNumber === 2 \? "co_maker_2_2x2" : "co_maker_2x2"/);
});

test("credit investigator waits for and displays the second co-maker", () => {
  assert.match(investigatorPage, /select\(numberedCoMakerColumns\)/);
  assert.match(investigatorPage, /row\.co_maker_number === 2/);
  assert.match(investigatorPage, /Boolean\(loan\.secondCoMaker\)/);
  assert.match(investigatorLoans, /secondCoMaker\?: CoMakerDetails/);
  assert.match(investigatorLoans, /kind === "co_maker_2_2x2"/);
  assert.match(investigatorApp, /title="Second co-maker"/);
  assert.match(investigatorApp, /loan\.secondCoMaker\.fullName/);
  assert.match(investigatorApp, /setAvailableLoans\(current => current\.filter/);
  assert.doesNotMatch(investigatorApp, /\[reopenedLoan, \.\.\.current\]/);
});

test("second co-maker migration preserves authorization and row identity", () => {
  assert.match(migration, /add column if not exists co_maker_number smallint/);
  assert.match(migration, /unique index if not exists loan_co_makers_loan_number_key/);
  assert.match(migration, /grant update \(coborrowers_2, claim_status, claimed_by\) on table public\.loans to authenticated/);
  assert.match(migration, /claimed_by = \(select auth\.uid\(\)\)/);
  assert.match(migration, /profile\.roles = 'Credit Investigator'/);
  assert.match(migration, /loan\.coborrowers_2 is true/);
  assert.match(migration, /co_maker_number = 2/);
  assert.match(reopenMigration, /grant update \(coborrowers_2, claim_status, claimed_by\)/);
  assert.match(reopenMigration, /claimed_by is null/);
  assert.match(reopenMigration, /claim_status = 'open'/);
  assert.doesNotMatch(reopenMigration, /and status = 'open'/);
});

test("reclaiming reuses the existing loan investigation", () => {
  assert.match(reclaimMigration, /on conflict \(loan_id\) do update/);
  assert.match(reclaimMigration, /credit_investigator_id = excluded\.credit_investigator_id/);
  assert.match(reclaimMigration, /co_maker\.co_maker_number = 2/);
  assert.match(reclaimMigration, /profile\.roles = 'Credit Investigator'/);
  assert.match(reclaimMigration, /security definer[\s\S]*private\.claim_loan_submission/);
  assert.match(reclaimMigration, /create function public\.claim_loans\(p_loan_id uuid\)[\s\S]*security invoker/);
  assert.match(reclaimMigration, /revoke all on function public\.claim_loans\(uuid\) from public/);
});
