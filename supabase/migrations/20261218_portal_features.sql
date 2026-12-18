-- Support Center: private attachments bucket, operator sign in switch (off until go-live)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 10485760,
  array['image/png','image/jpeg','image/gif','image/webp','application/pdf','text/csv','text/plain','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;
insert into support_settings (key, value) values ('operator_login', 'off') on conflict (key) do nothing;
