alter table support_staff drop constraint if exists support_staff_role_check;
alter table support_staff add constraint support_staff_role_check check (role in ('admin','agent','viewer'));
