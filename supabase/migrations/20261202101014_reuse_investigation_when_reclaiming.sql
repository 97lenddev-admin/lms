-- Reclaiming a loan after a second co-maker is added must reuse the loan's
-- existing investigation. The loan_id column is unique, so inserting another
-- investigation would roll back the entire claim.

create schema if not exists private;

create or replace function private.claim_loan_submission(p_loan_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user_id uuid := auth.uid();
  v_claimed_loan_id uuid;
  v_investigation_id uuid;
begin
  if v_user_id is null or not exists (
    select 1
    from public.user_profiles as profile
    where profile.id = v_user_id
      and profile.roles = 'Credit Investigator'
  ) then
    raise exception 'Only Credit Investigators can claim loan submissions.'
      using errcode = '42501';
  end if;

  update public.loans as loan
  set claim_status = 'claimed',
      claimed_by = v_user_id
  where loan.id = p_loan_id
    and loan.claim_status = 'open'
    and loan.claimed_by is null
    and (
      coalesce(loan.coborrowers_2, false) is false
      or exists (
        select 1
        from public.loan_co_makers as co_maker
        where co_maker.loan_id = loan.id
          and co_maker.co_maker_number = 2
      )
    )
  returning loan.id into v_claimed_loan_id;

  if v_claimed_loan_id is null then
    raise exception 'This submission is no longer available to claim.'
      using errcode = 'P0001';
  end if;

  insert into public.loan_credit_investigations (
    loan_id,
    credit_investigator_id
  )
  values (
    p_loan_id,
    v_user_id
  )
  on conflict (loan_id) do update
  set credit_investigator_id = excluded.credit_investigator_id
  returning id into v_investigation_id;

  return v_investigation_id;
end;
$$;

revoke all on schema private from public;
revoke all on function private.claim_loan_submission(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.claim_loan_submission(uuid) to authenticated;

drop function if exists public.claim_loans(uuid);

create function public.claim_loans(p_loan_id uuid)
returns void
language plpgsql
security invoker
set search_path = pg_catalog, private
as $$
begin
  perform private.claim_loan_submission(p_loan_id);
end;
$$;

revoke all on function public.claim_loans(uuid) from public;
grant execute on function public.claim_loans(uuid) to authenticated;

notify pgrst, 'reload schema';
