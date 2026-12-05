begin;

-- Champion Futsal
update public.fields set area = 'stadium' where id = 'a9fe30f0-1606-4a3f-87f1-d684d92513ef' and area is null;
-- Eyuel, Fikru and Friends Construction Partnership (sub city was Yeka)
update public.fields set area = 'summit', sub_city = 'Lemi Kura' where id = 'ed6660b4-d513-4705-82eb-278af4906d87' and area is null;
-- Friends Football Arena
update public.fields set area = 'gerji' where id = 'aa000000-0000-4000-8000-000000000002' and area is null;
-- Goro Futsal Court (sub city was Yeka)
update public.fields set area = 'goro', sub_city = 'Lemi Kura' where id = 'f7560a99-ad65-464e-9460-4064ba28064a' and area is null;
-- GREEN FUTSAL
update public.fields set area = 'lebu' where id = 'e918103d-f55a-4bf6-a914-6df2107e537f' and area is null;
-- Hawariat Football Field
update public.fields set area = 'zenebework' where id = '2153d055-4f97-454a-97fc-a61317ca25b1' and area is null;
-- Japan | Bole | Football Court
update public.fields set area = 'bole-area' where id = 'aa000000-0000-4000-8000-000000000003' and area is null;
-- KickZone Futsal (sub city was Arada)
update public.fields set area = 'hayahulet', sub_city = 'Bole' where id = 'e4ad191d-1936-4206-bb7b-4e59881354fe' and area is null;
-- Seven Futsal
update public.fields set area = 'gerji' where id = '42feccae-23b2-44a8-b30e-550ea37ef670' and area is null;
-- Ultimate Futsal (sub city was Yeka)
update public.fields set area = 'summit-72', sub_city = 'Lemi Kura' where id = 'f4e91c55-e9b9-4f1d-a8e4-911b92226147' and area is null;
-- UU Fustal (Unity University Futsal)
update public.fields set area = 'gerji' where id = '1e020ce7-3e26-40da-8c25-abb87668c326' and area is null;

commit;
