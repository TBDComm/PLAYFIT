-- A cold read of the full Steam catalog can exceed the normal REST timeout.
-- Limit this override to the server-only refresh; keep the runner's 30s outer bound.
alter function public.refresh_search_catalog() set statement_timeout to '24s';
notify pgrst, 'reload schema';
