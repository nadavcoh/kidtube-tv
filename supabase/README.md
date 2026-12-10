# supabase

Database, auth rules and tests. Project ref `kehshwvkdnfuoyocoduq` (eu-central-1). **Migrations are applied by the Supabase GitHub integration on push to `main`; never run them by hand or through a connector.** Add new migrations as new timestamped files; don't edit applied ones.

## Migrations (`migrations/`)
| File | What |
|---|---|
| `20261207000000_init.sql` | Tables, helper functions, RLS policies, sign-up gate |
| `20261208000000_pairing_tv_session.sql` | `pairing_sessions.tv_session` (holds the TV's tokens until it collects them once) |
| `20261209000000_owner_and_one_partner.sql` | Owner-only invites; at most one partner |

## Tables
| Table | Purpose |
|---|---|
| `households` | One per family. |
| `household_members` | `(household_id, user_id, role)`; role is `owner`, `parent` or `tv`; a user belongs to one household. |
| `invites` | Pending partner invite (email, unique). Only the owner can read or write it. |
| `items` | What a parent approved: `video`, `channel` or `playlist`, with title, thumbnail, `playable` and `unavailable_reason`. |
| `videos` | Videos of approved items. `added_at` is approval or discovery time; `show_in_recent` is false for the old backlog of a newly approved channel. Written only by server routes. |
| `pairing_sessions` | Short-lived TV pairing codes. Server-only. |
| `app_settings` | Server-only settings. `bootstrap_owner_email` is set by hand (never committed). |

## Access rules
- **RLS everywhere.** Members read their household's `items` and `videos` (the TV is a member with role `tv`); parents write `items`; the owner removes the partner and manages `invites`.
- **Sign-up gate** (`guard_new_user`, before insert on `auth.users`): only an invited email, the bootstrap owner while no household exists, or a server-created TV user (`app_metadata.kidtube_tv`). It applies to every provider.
- **`handle_new_user`** (after insert): joins an invited email as `parent`, or creates the household for the owner.
- **`limit_partners`** (before insert on `invites`): joined parents plus pending invites can never exceed one.
- `app_settings` and `pairing_sessions` have RLS on and no policies, and no grants for `anon`/`authenticated`.

## Tests (`tests/database/rls.test.sql`)
pgTAP, 13 tests: anon and cross-household isolation, TV read-only, partner can write items but not remove the owner, owner can remove the partner, uninvited sign-up rejected, invite accepted as parent, second partner rejected, partner cannot invite. CI runs them (`.github/workflows/deploy-ci.yml`: `supabase start`, `supabase test db`); locally you need Docker and the Supabase CLI.

## One-off manual step
```sql
insert into public.app_settings (key, value) values ('bootstrap_owner_email', '<owner google email>');
```
(already done for this project).
