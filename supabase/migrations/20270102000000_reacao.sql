-- "No fim das contas…": a reação da pessoa, escolhida à parte da nota.
-- Só acrescenta: nada do que já está registrado muda. Pode ser executado mais de uma vez.
alter table experiences add column if not exists reaction text;

create or replace function register_experience(p_work uuid, p_status work_status, p_exp jsonb,
                                    p_scores jsonb default '{}', p_manual numeric default null,
                                    p_tags text[] default '{}') returns uuid
language plpgsql security invoker set search_path = public as $$
declare x uuid; t text;
begin
  insert into user_works (work_id, status) values (p_work, p_status)
  on conflict (user_id, work_id) do update set status = excluded.status;

  insert into experiences (work_id, season_number, outcome, started_on, finished_on, at_time, company, place,
                           platform, mood, impressions, comments, quotes, photos, reaction)
  select p_work, e.season_number, coalesce(e.outcome, 'concluida'), e.started_on, e.finished_on, e.at_time, e.company, e.place,
         e.platform, e.mood, e.impressions, e.comments, coalesce(e.quotes, '{}'), coalesce(e.photos, '{}'), e.reaction
  from jsonb_populate_record(null::experiences, p_exp) e
  returning id into x;

  if p_manual is not null or coalesce(p_scores, '{}') <> '{}' then
    perform rate_experience(x, p_scores, p_manual);
  end if;

  foreach t in array coalesce(p_tags, '{}') loop
    perform tag_work(p_work, t);
  end loop;
  return x;
end $$;

notify pgrst, 'reload schema';
