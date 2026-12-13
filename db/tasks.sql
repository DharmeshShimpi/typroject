-- ===================================================
-- TASKS TABLE FOR PROJECT KANBAN BOARD
-- ===================================================

create table if not exists project_tasks (
    id uuid default gen_random_uuid() primary key,
    group_id uuid references student_groups(id) on delete cascade not null,
    organization_id uuid references organizations(id) on delete cascade not null,
    title text not null,
    description text,
    status text not null default 'todo' check (status in ('todo', 'in_progress', 'completed')),
    assigned_to uuid references auth.users(id) on delete set null,
    created_by uuid references auth.users(id) on delete cascade not null,
    created_at timestamp with time zone default now(),
    updated_at timestamp with time zone default now()
);

-- Index for quickly fetching tasks of a project group
create index if not exists idx_project_tasks_group_id on project_tasks(group_id);

-- Enable Supabase Realtime events for project task changes.
do $$
begin
    if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'project_tasks'
    ) then
        alter publication supabase_realtime add table public.project_tasks;
    end if;
end
$$;

-- Disable RLS (matching existing tables so Express backend can query freely)
alter table project_tasks disable row level security;
