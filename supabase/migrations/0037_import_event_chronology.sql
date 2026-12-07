create or replace function record_contact_status()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    insert into status_events (user_id, contact_id, status, created_at)
    values (
      new.user_id, new.id, new.status,
      -- Historical imports use noon UTC. A new stage cannot start after insertion.
      least((new.stage_reached_on + time '12:00') at time zone 'UTC', new.created_at)
    );
  elsif new.status is distinct from old.status then
    insert into status_events (user_id, contact_id, status)
    values (new.user_id, new.id, new.status);
  end if;
  return new;
end;
$$;

-- Repair the synthetic noon event when it landed after the actual import.
update status_events e
set created_at = c.created_at
from contacts c
where e.contact_id = c.id
  and e.created_at = (c.stage_reached_on + time '12:00') at time zone 'UTC'
  and e.created_at > c.created_at;
