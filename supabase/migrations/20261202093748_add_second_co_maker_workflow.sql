-- Track first and second co-makers explicitly. Existing rows remain co-maker 1.
alter table public.loan_co_makers
  add column if not exists co_maker_number smallint;

update public.loan_co_makers
set co_maker_number = 1
where co_maker_number is null;

alter table public.loan_co_makers
  alter column co_maker_number set default 1,
  alter column co_maker_number set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.loan_co_makers'::regclass
      and conname = 'loan_co_makers_co_maker_number_check'
  ) then
    alter table public.loan_co_makers
      add constraint loan_co_makers_co_maker_number_check
      check (co_maker_number in (1, 2));
  end if;
end
$$;

-- Remove a legacy one-row-per-loan unique constraint, if present. The new
-- composite index still prevents duplicate first or second co-makers.
do $$
declare
  constraint_record record;
begin
  for constraint_record in
    select constraint_row.conname
    from pg_constraint as constraint_row
    join pg_attribute as attribute_row
      on attribute_row.attrelid = constraint_row.conrelid
     and attribute_row.attnum = constraint_row.conkey[1]
    where constraint_row.conrelid = 'public.loan_co_makers'::regclass
      and constraint_row.contype = 'u'
      and cardinality(constraint_row.conkey) = 1
      and attribute_row.attname = 'loan_id'
  loop
    execute format(
      'alter table public.loan_co_makers drop constraint %I',
      constraint_record.conname
    );
  end loop;
end
$$;

do $$
declare
  index_record record;
begin
  for index_record in
    select namespace_row.nspname as schema_name, index_class.relname as index_name
    from pg_index as index_row
    join pg_class as index_class on index_class.oid = index_row.indexrelid
    join pg_namespace as namespace_row on namespace_row.oid = index_class.relnamespace
    join pg_attribute as attribute_row
      on attribute_row.attrelid = index_row.indrelid
     and attribute_row.attnum = index_row.indkey[0]
    left join pg_constraint as constraint_row
      on constraint_row.conindid = index_row.indexrelid
    where index_row.indrelid = 'public.loan_co_makers'::regclass
      and index_row.indisunique
      and not index_row.indisprimary
      and index_row.indnkeyatts = 1
      and attribute_row.attname = 'loan_id'
      and constraint_row.oid is null
  loop
    execute format(
      'drop index %I.%I',
      index_record.schema_name,
      index_record.index_name
    );
  end loop;
end
$$;

create unique index if not exists loan_co_makers_loan_number_key
  on public.loan_co_makers (loan_id, co_maker_number);

-- Credit Investigators may request a second co-maker only for a loan they
-- currently own. The request also returns the workflow status to open.
grant update (coborrowers_2, claim_status, claimed_by) on table public.loans to authenticated;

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

-- Keep co-maker inserts role-scoped, and allow row 2 only after an
-- investigator has explicitly requested it on the parent loan.
drop policy if exists "Credit analysts add loan co-makers"
  on public.loan_co_makers;

create policy "Credit analysts add loan co-makers"
on public.loan_co_makers
for insert
to authenticated
with check (
  exists (
    select 1
    from public.user_profiles as profile
    where profile.id = (select auth.uid())
      and profile.roles = 'Credit Analyst'
  )
  and (
    co_maker_number = 1
    or (
      co_maker_number = 2
      and exists (
        select 1
        from public.loans as loan
        where loan.id = loan_co_makers.loan_id
          and loan.coborrowers_2 is true
      )
    )
  )
);
