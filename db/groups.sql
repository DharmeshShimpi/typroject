create table if not exists student_groups (
    id uuid default gen_random_uuid() primary key,
    organization_id uuid references organizations(id) on delete cascade not null,
    name text not null,
    created_by uuid references auth.users(id) on delete cascade not null,
    max_members int default 3,
    created_at timestamp with time zone default now()
);
alter table student_groups add column if not exists project_title text;
alter table student_groups add column if not exists description text;
create table if not exists group_members (
    id uuid default gen_random_uuid() primary key,
    group_id uuid references student_groups(id) on delete cascade not null,
    student_id uuid references auth.users(id) on delete cascade not null,
    joined_at timestamp with time zone default now(),
    unique (group_id, student_id)
);
alter table group_members add column if not exists organization_id uuid references organizations(id) on delete cascade ;
update group_members as members set organization_id=groups.organization_id from student_groups as groups where members.group_id=groups.id
and members.organization_id is null;
alter table group_members alter column organization_id set not null;
create unique index if not exists group_members_one_group_per_organization on group_members (organization_id,student_id);


create table if not exists group_invitations(id uuid default gen_random_uuid() primary key,
group_id uuid references student_groups(id) on delete cascade not null,
organization_id uuid references organizations(id) on delete cascade not null,
invited_student_id uuid references auth.users(id) on delete cascade not null,
invited_by uuid references auth.users(id) on delete cascade not null,
status text not null default 'pending' check (status in('pending','accepted','declined')),
created_at timestamp with time zone default now(),
responded_at timestamp with time zone );

create unique index if not exists group_invitation_one_pending_per_student on group_invitations (organization_id,invited_student_id) where status='pending';

create index if not exists group_invitations_pending_by_student on group_invitations(invited_student_id,created_at desc)
where status='pending';
