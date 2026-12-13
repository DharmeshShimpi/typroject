create table if not exists project_submissions (
    id uuid default gen_random_uuid() primary key,
    group_id uuid references student_groups(id) on delete cascade not null,
    organization_id uuid references organizations(id) on delete cascade not null,
    submitted_by uuid references auth.users(id) on delete cascade not null,
    repository_url text,
    demo_url text,
    document_url text,
    notes text,
    status text not null default 'pending'
        check (status in ('pending', 'approved', 'revision_requested', 'rejected')),
    feedback text,
    submitted_at timestamp with time zone default now(),
    reviewed_by uuid references auth.users(id) on delete set null,
    reviewed_at timestamp with time zone,
    updated_at timestamp with time zone default now(),
    unique (group_id)
);

create index if not exists idx_project_submissions_organization
    on project_submissions(organization_id, status, submitted_at desc);

alter table project_submissions disable row level security;
