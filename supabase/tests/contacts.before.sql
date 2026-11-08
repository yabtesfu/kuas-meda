\set ON_ERROR_STOP on
-- A phone saved on the profile before contacts moved to their own table.
do $$
declare keeper uuid := test.player('Phone Keeper');
begin
  update public.profiles set phone_number = '+251911000001' where id = keeper;
end $$;
