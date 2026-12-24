# KnowMood Project Conventions

## 1. Database & Runtime (TanStack Start + Cloudflare Workers)

- **Database Driver**: Always use `@neondatabase/serverless` with `drizzle-orm/neon-http` in `src/db/index.ts`. Never use `drizzle-orm/node-postgres` (`pg`), because Node TCP sockets fail inside the Cloudflare Workers (`workerd`) SSR runtime.
- **Server Functions (`createServerFn`)**:
  - Always use `.validator(...)` for input validation (not `.inputValidator(...)`).
  - Always read session/auth state on the server using `getRequestHeaders()` from `@tanstack/react-start/server` (e.g., `getSessionUser()` in `src/lib/auth.functions.ts`). Never call `authClient.getSession()` in route `beforeLoad` or `loader`, as it lacks request cookies during SSR and causes redirect loops (`ERR_TOO_MANY_REDIRECTS`).
- **Drizzle + Better Auth**:
  - Keep Better Auth tables in `src/db/auth-schema.ts` and re-export them from `src/db/schema.ts`.
  - Use `npx drizzle-kit push` (`npm run db:push`) to apply schema changes to Neon Postgres.

## 2. Neon Realtime + TanStack React Query

- **Preload in Route Loaders**: Always preload sealed queries and initial data in route `loader`s using `context.queryClient.ensureQueryData(...)` (in parallel via `Promise.all`) and read them in components with `useSuspenseQuery(...)`. Never fetch sealed queries inside `useEffect` on mount (which causes UI pop-in).
- **Prevent Window-Focus Reconnects**: Set `staleTime: Infinity` and `refetchOnWindowFocus: false` on all sealed query `queryOptions` in `src/lib/queries.ts`. Neon Realtime's `useLiveQuery` manages token renewal via `refreshQuery`; refetching on window focus replaces the sealed query reference and tears down the WebSocket subscription.
- **Never Pass `null` to `useLiveQuery`**: Only mount components calling `useLiveQuery(sealedQuery, { refreshQuery })` when `sealedQuery` is non-null.
- **Drizzle Column Naming**: In `realtime.seal({ query })`, every selected key in Drizzle `.select({ ... })` must match its PostgreSQL column name (e.g., `user_id: notification.userId`, `created_at: notification.createdAt`).

## 3. UI & shadcn Components

- **Use Native shadcn Components**: Always compose UI using components from `src/components/ui/` (e.g., `Card`, `ItemGroup`/`Item`, `InputGroup`, `Empty`, `ScrollArea`, `Popover`, `Select`, `Badge`, `Button`, `Spinner`) rather than hand-rolling custom bordered divs.
- **No Custom `className` on shadcn Components**: Do not pass custom `className` props to shadcn components unless explicitly requested by the user. Use plain HTML wrapper elements (`<div>`, `<main>`, `<span>`) for layout positioning (centering, fixed corners, scroll container heights).
- **Component Independence**: Keep route files thin. Extract feature components into `src/components/space/` and let each component own its own local state, error handling, `useRouter()`, and server function calls rather than prop-drilling everything from the parent route.
