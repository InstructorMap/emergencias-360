-- Enable after worker deployment and successful security checks.
select cron.schedule('emp-vida360-daily-digest','*/5 * * * *',$job$select emp_vida360_private.schedule_reports();$job$);
