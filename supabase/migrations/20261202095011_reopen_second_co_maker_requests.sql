-- "Open" is the claim workflow state, not a loans.status decision value.
-- Reopen and unassign the loan while preserving its existing Pending status.
grant update (coborrowers_2, claim_status, claimed_by)
  on table public.loans to authenticated;

drop policy if exists "Credit investigators request second co-maker"
  on public.loans;

create policy "Credit investigators request second co-maker"
on public.loans
for update
to authenticated
using (
  claimed_by = (select auth.uid())
  and claim_status = 'claimed'
  and exists (
    select 1
    from public.user_profiles as profile
    where profile.id = (select auth.uid())
      and profile.roles = 'Credit Investigator'
  )
)
with check (
  claimed_by is null
  and claim_status = 'open'
  and coborrowers_2 is true
  and exists (
    select 1
    from public.user_profiles as profile
    where profile.id = (select auth.uid())
      and profile.roles = 'Credit Investigator'
  )
);
