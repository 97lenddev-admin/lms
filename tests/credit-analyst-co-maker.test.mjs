import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { coMakerRowToDetails } from "../src/app/credit-analyst/co-makers.ts";

test("maps a stored co-maker into read-only display details", () => {
  const coMaker = coMakerRowToDetails({
    loan_id: "loan-id",
    full_name: "Maria Santos",
    date_of_birth: "1990-01-02",
    civil_status: "Married",
    citizenship: "Filipino",
    gender: "Female",
    place_of_birth: "Manila",
    contact_number: "09170000000",
    email: "maria@example.com",
    relationship_to_borrower: "Sibling",
    home_address: "123 Main Street",
    present_address: "123 Main Street",
    present_address_status: "living_with_parents",
    barangay: "Central",
    city_town: "Manila",
    zip_code: "1000",
    region: "NCR",
    provincial_address: null,
    provincial_barangay: null,
    provincial_city_town: null,
    provincial_zip_code: null,
    provincial_region: null,
    number_of_children: 1,
    children: [{ Name: "Ana" }],
    businesses: [{ "Business name": "Santos Store" }],
    gross_monthly_income: 25000,
    overall_remarks: "Stable income",
  });

  assert.equal(coMaker.fullName, "Maria Santos");
  assert.equal(coMaker.presentAddressStatus, "Living with parents");
  assert.equal(coMaker.grossMonthlyIncome, "₱25,000.00");
  assert.deepEqual(coMaker.children, [{ Name: "Ana" }]);
});

test("credit analyst routes the Co-maker action to view or add", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /\? "Loading…" : loan\.coMaker \? "Co-maker" : "Add"/);
  assert.match(source, /loan\.coMaker \? "\/credit-analyst\/icons\/eye\.svg" : "\/credit-analyst\/icons\/user-plus\.svg"/);
  assert.match(source, /if \(loan\.coMaker\)/);
  assert.match(source, /type: "co-maker-view"/);
  assert.match(source, /desktopTitle="Co-maker details"/);
  assert.match(source, /loan\.coMaker \? "View co-maker" : "Add co-maker"/);
  assert.match(source, /getLoanCoMaker\(loan\.databaseId\)/);
  assert.match(source, /getLoanCoMakers\(loanIds\)/);
  assert.match(source, /result\.coMakers\[loan\.databaseId\]/);

  const detailsView = source.slice(
    source.indexOf("function CoMakerDetailsView"),
    source.indexOf("function DesktopSubmissionView"),
  );
  assert.match(detailsView, /ReadOnlyField/);
  assert.doesNotMatch(detailsView, /<FormField|<input|onValueChange/);

  const addForm = source.slice(
    source.indexOf("function DesktopCoMakerForm"),
    source.indexOf("function PaymentSchedule"),
  );
  assert.doesNotMatch(addForm, />Save draft</);
});

test("desktop dashboard expands before enabling horizontal table scroll", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /max-w-\[1240px\]/);
  assert.match(source, /min-w-\[1072px\]/);
});

test("credit analyst confirms irreversible submissions with action-specific copy", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /function SubmitConfirmationModal/);
  assert.match(source, /role="dialog" aria-modal="true"/);
  assert.match(source, /title="Submit this application\?"/);
  assert.match(source, /confirmLabel="Submit application"/);
  assert.match(source, /title="Add this co-maker\?"/);
  assert.match(source, /confirmLabel="Add co-maker"/);
  assert.match(source, /The saved co-maker details will be read-only\. This cannot be undone\./);
  assert.match(source, /bg-\[#0a0a0a\]\/70/);
});

test("application forms enforce adult ages while exempting child birthdays", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const actions = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /function latestBirthDate\(minimumAge/);
  assert.match(source, /minimumAge=\{\["Date of birth", "Age"\]\.includes\(label\) \? 18 : undefined\}/);
  assert.match(source, /max=\{new Date\(\)\.toISOString\(\)\.slice\(0, 10\)\}/);
  assert.match(actions, /The applicant must be at least 18 years old\./);
  assert.match(actions, /The co-maker must be at least 18 years old\./);
});

test("generated child rows are required only when the application has children", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const actions = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /const childrenRequired = numericValue\(childrenCount\) > 0/);
  assert.match(source, /required=\{childrenRequired && field !== "Age"\}/);
  assert.match(actions, /numberOfChildren > 0 && \(children\.length !== numberOfChildren/);
  assert.match(actions, /children\.some\(child => !childDetailsComplete\(child\)\)/);
  assert.match(actions, /Complete all generated child details before submitting the application/);
  assert.match(actions, /const submittedChildren = numberOfChildren > 0 \? children : \[\]/);
});

test("co-maker child rows are required when the co-maker has children", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const actions = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /required=\{childrenRequired && childField !== "Age"\}/);
  assert.match(actions, /childCount > 0 && \(children\.length !== childCount/);
  assert.match(actions, /children\.some\(child => !childDetailsComplete\(child\)\)/);
  assert.match(actions, /Complete all generated child details before submitting the co-maker/);
  assert.match(actions, /const submittedChildren = childCount > 0 \? children : \[\]/);
});

test("spouse details are required only for married applicants", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const actions = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /required=\{section\.id !== "household" \|\| values\.personal\?\.\["Civil status"\] === "Married"\}/);
  assert.match(source, /spouseRequired=\{applicationFormData\.personal\?\.\["Civil status"\] === "Married"\}/);
  assert.match(actions, /Complete all spouse details for a married applicant\./);
});

test("draft and cancel actions require confirmation", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /title=\{confirmationAction === "save-draft" \? "Save this draft\?" : "Cancel this application\?"\}/);
  assert.match(source, /title="Cancel this co-maker form\?"/);
  assert.match(source, /"discard-application" \? "Discard this application\?"/);
});

test("submitted application documents open through signed private URLs", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const actions = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );
  const migration = readFileSync(
    new URL("../supabase/migrations/20261106051143_create_loan_application_documents_bucket.sql", import.meta.url),
    "utf8",
  );

  assert.match(source, /window\.open\("about:blank", "_blank"\)/);
  assert.match(source, /createLoanDocumentViewUrl\(file\.path\)/);
  assert.match(source, /Open in new tab/);
  assert.match(actions, /\.createSignedUrl\(path, 60\)/);
  assert.match(actions, /export async function uploadLoanDocument/);
  assert.match(migration, /'loan-application-documents'/);
  assert.match(migration, /for insert\s+to authenticated/);
  assert.match(migration, /for select\s+to authenticated/);
});

test("new application attachments can be previewed before submission", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const actions = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );
  const config = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
  const limitMigration = readFileSync(
    new URL("../supabase/migrations/20261124102439_increase_loan_application_document_limit.sql", import.meta.url),
    "utf8",
  );

  assert.match(source, /URL\.createObjectURL\(uploadFile\)/);
  assert.match(source, /compressImageForUpload\(file, \{ maxDimension: 1600 \}\)/);
  assert.match(source, /uploadFile\.size > 10 \* 1024 \* 1024/);
  assert.match(source, /PDF, PNG, JPG \(max\. 10MB\)/);
  assert.match(source, /Preview ↗/);
  assert.match(source, /window\.open\(file\.previewUrl, "_blank", "noopener,noreferrer"\)/);
  assert.match(source, /URL\.revokeObjectURL\(file\.previewUrl\)/);
  assert.match(actions, /error\.statusCode === "404"/);
  assert.match(actions, /file\.size > 10 \* 1024 \* 1024/);
  assert.match(actions, /Document storage is not configured yet/);
  assert.match(config, /bodySizeLimit: "11mb"/);
  assert.match(limitMigration, /file_size_limit = 10485760/);
  assert.match(limitMigration, /id = 'loan-application-documents'/);
});

test("application and co-maker 2x2 pictures upload, persist, and preview", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const actions = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );
  const migration = readFileSync(
    new URL("../supabase/migrations/20261107143500_allow_credit_analysts_update_loan_id_pictures.sql", import.meta.url),
    "utf8",
  );

  assert.match(source, /function PhotoUpload/);
  assert.match(source, /compressImageForUpload\(file, \{ maxDimension: 800 \}\)/);
  assert.match(source, /uploadLoanIdPicture\(formData\)/);
  assert.match(source, /2x2 picture/);
  assert.match(source, /values\.personal\?\.__picture/);
  assert.match(source, /submittedValues\.__picture/);
  assert.match(source, /function ReadOnlyIdPicture/);
  assert.match(source, /kind === "applicant_2x2"/);
  assert.match(source, /picture=\{coMaker\.idPicture\}/);
  assert.match(actions, /idPictureFromSection\(personal, "applicant_2x2"\)/);
  assert.match(actions, /coMakerNumber === 2 \? "co_maker_2_2x2" : "co_maker_2x2"/);
  assert.match(actions, /id_pictures: JSON\.stringify/);
  assert.match(actions, /\.update\(\{ id_pictures:/);
  assert.match(migration, /grant update \(id_pictures\) on table public\.loans to authenticated/);
  assert.match(migration, /status = 'pending'/);
  assert.match(migration, /profile\.roles = 'Credit Analyst'/);
});

test("mobile and desktop add-co-maker pictures use the compressed upload path", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const mobileFields = source.slice(
    source.indexOf("function MobileApplicationFields"),
    source.indexOf("function SectionForm"),
  );
  const desktopCoMaker = source.slice(
    source.indexOf("function DesktopCoMakerForm"),
    source.indexOf("function ReadOnlyDocument"),
  );
  const photoUpload = source.slice(
    source.indexOf("function PhotoUpload"),
    source.indexOf("function DesktopApplicationForm"),
  );

  assert.match(mobileFields, /section\.id === "co-personal"[\s\S]*?<PhotoUpload/);
  assert.match(desktopCoMaker, /Co-maker personal information[\s\S]*?<PhotoUpload/);
  assert.match(photoUpload, /compressImageForUpload\(file, \{ maxDimension: 800 \}\)/);
  assert.match(photoUpload, /formData\.set\("file", uploadFile\)/);
  assert.match(photoUpload, /uploadLoanIdPicture\(formData\)/);
});

test("mobile additional fields are added to the same database payload as desktop fields", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const actions = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /additionalFields=\{applicationFormData\.__custom\}/);
  assert.match(source, /setApplicationFormData\(current => \(\{ \.\.\.current, __custom: fields \}\)\)/);
  assert.match(source, /\[`Additional field \$\{fieldNumber\}`\]: ""/);
  assert.match(actions, /additionalFields: form\.__custom \?\? \{\}/);
});

test("submitted application views display saved additional fields", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /function ReadOnlyAdditionalFields/);
  assert.equal((source.match(/<ReadOnlyAdditionalFields fields=\{details\?\.additionalFields\} \/>/g) ?? []).length, 2);
});

test("rejected submission views show the stored rejection note in an error alert", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/credit-analyst-app.tsx", import.meta.url),
    "utf8",
  );
  const loans = readFileSync(
    new URL("../src/app/credit-analyst/loans.ts", import.meta.url),
    "utf8",
  );

  assert.match(loans, /reason_for_rejection, rejection_additional_details/);
  assert.match(source, /function RejectionNotice/);
  assert.match(source, /loan\.status !== "Rejected"/);
  assert.match(source, /Reason for rejection/);
  assert.match(source, /border-\[#fca5a5\] bg-\[#fef2f2\].*text-\[#b91c1c\]/);
  assert.equal((source.match(/<RejectionNotice loan=\{loan\} \/>/g) ?? []).length, 2);
});

test("co-maker lookup matches the selected loan database id", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );

  const lookup = source.slice(
    source.indexOf("export async function getLoanCoMaker"),
    source.indexOf("export async function createLoanApplication"),
  );
  assert.match(lookup, /\.from\("loan_co_makers"\)/);
  assert.match(lookup, /\.eq\("loan_id", loanId\)/);
  assert.match(lookup, /\.maybeSingle\(\)/);
});

test("dashboard refreshes co-makers in one loan_id query", () => {
  const source = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );

  const lookup = source.slice(
    source.indexOf("export async function getLoanCoMakers"),
    source.indexOf("export async function createLoanApplication"),
  );
  assert.match(lookup, /\.from\("loan_co_makers"\)/);
  assert.match(lookup, /\.in\("loan_id", uniqueLoanIds\)/);
  assert.match(lookup, /row\.loan_id/);
});

test("credit analysts can select visible co-maker rows through RLS", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/20261021000000_allow_credit_analysts_read_loan_co_makers.sql", import.meta.url),
    "utf8",
  );

  assert.match(migration, /grant select on table public\.loan_co_makers to authenticated/);
  assert.match(migration, /for select\s+to authenticated/);
  assert.match(migration, /profile\.id = \(select auth\.uid\(\)\)/);
  assert.match(migration, /profile\.roles = 'Credit Analyst'/);
});

test("credit analysts can insert but not edit co-maker rows through RLS", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/20261021001000_allow_credit_analysts_insert_loan_co_makers.sql", import.meta.url),
    "utf8",
  );

  assert.match(migration, /grant select, insert on table public\.loan_co_makers to authenticated/);
  assert.match(migration, /for select\s+to authenticated\s+using/);
  assert.match(migration, /for insert\s+to authenticated\s+with check/);
  assert.match(migration, /profile\.id = \(select auth\.uid\(\)\)/);
  assert.match(migration, /profile\.roles = 'Credit Analyst'/);
  assert.doesNotMatch(migration, /grant\s+(?:update|delete)|for\s+(?:update|delete)/i);
});

test("credit analysts can insert loan applications through RLS", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/20261021002000_allow_credit_analysts_insert_loans.sql", import.meta.url),
    "utf8",
  );
  const action = readFileSync(
    new URL("../src/app/credit-analyst/actions.ts", import.meta.url),
    "utf8",
  );

  assert.match(migration, /grant select, insert on table public\.loans to authenticated/);
  assert.match(migration, /for insert\s+to authenticated\s+with check/);
  assert.match(migration, /profile\.id = \(select auth\.uid\(\)\)/);
  assert.match(migration, /profile\.roles = 'Credit Analyst'/);
  assert.doesNotMatch(migration, /grant\s+(?:update|delete)|for\s+(?:update|delete)/i);
  assert.match(action, /error\.code === "42501"/);
  assert.match(action, /database access policy is incomplete/);
});

test("credit analysts can read the loan row returned after insert", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/20261021003000_allow_credit_analysts_read_loans.sql", import.meta.url),
    "utf8",
  );

  assert.match(migration, /grant select on table public\.loans to authenticated/);
  assert.match(migration, /for select\s+to authenticated\s+using/);
  assert.match(migration, /profile\.id = \(select auth\.uid\(\)\)/);
  assert.match(migration, /profile\.roles = 'Credit Analyst'/);
  assert.doesNotMatch(migration, /grant\s+(?:insert|update|delete)|for\s+(?:insert|update|delete)/i);
});
