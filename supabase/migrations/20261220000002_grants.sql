grant usage on schema public to anon, service_role;
grant all on tcr_characters, tcr_rooms, tcr_battle_logs, tcr_reports, tcr_announcements to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select on tcr_rooms, tcr_announcements to anon;
