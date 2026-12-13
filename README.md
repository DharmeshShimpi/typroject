# typroject

# Supabase Realtime for project tasks

The project task board subscribes to changes in `public.project_tasks`. For an
existing Supabase database, run `db/tasks.sql` in the Supabase SQL Editor to add
the table to the `supabase_realtime` publication.

The backend must have `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` configured.
The app exposes only these public client settings through `/api/realtime-config`;
never expose a Supabase service-role key to the browser.

# project logs

1. Tanuja built register, login and landing pages. also wrote landing.css and style.css in frontend folder. push date: 9/8/2026

2. Comments by Dharmesh
- in dev Access-Control-Allow-Origin: * is by default which means any frontend can access our backend. But during prod. we will restrict it to https://our-project-name.vercel.app (this is the domain which we will deploy frontend on)

- code for it will be like this:
- `app.use(cors({origin: 'https://our-project-name.vercel.app'}));`
- this is basic browser level security. we should not only rely on this because anyone can use cURL or Postman to bypass CORS.

3. Tanuarated at ./controllers/authControllers keeping ja added modularity to code files. Clear separation of concern. Like backend auth controls are properly sepserver.js file clean and small. This way code in more maintainable and readable.