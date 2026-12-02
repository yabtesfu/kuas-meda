alter type group_status add value if not exists 'recruiting';
alter type group_status add value if not exists 'closed';
alter type group_status add value if not exists 'deleted';

-- `captain` stays the owner; admins are members the owner promotes.
alter type group_role add value if not exists 'admin';

-- `removed` is someone else taking a member out; `left` is the member's own.
alter type member_status add value if not exists 'left';

alter type application_status add value if not exists 'withdrawn';
