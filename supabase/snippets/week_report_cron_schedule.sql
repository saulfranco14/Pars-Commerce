-- Schedules the Monday report. Run once per project in the SQL editor, with the real CRON_SECRET.
-- Mexico City has no daylight saving time: 13:00 UTC is 7:00 there. The tick repeats every
-- 10 minutes until 10:50 so every business is built in batches; a finished one is skipped.
select vault.create_secret('https://tlaco.app/api/ventas/week-reports/cron', 'week_report_cron_url');
select vault.create_secret('REEMPLAZA_CON_CRON_SECRET', 'week_report_cron_secret');
select cron.schedule('week-report', '*/10 13-16 * * 1', $$select public.week_report_cron_tick()$$);
