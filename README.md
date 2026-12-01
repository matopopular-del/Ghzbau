# GHZ Bau – firemní aplikace

Aplikace pro dělníky a vedení GHZ Bau GmbH (Android, později i iPhone). Postavená v Expo (React Native) + Supabase.

## Co umí
- **Dělník:** stavby podle oboru s PDF plány, týdenní docházka (oprava jen 1× a jen v ten samý den), stavební deník s fotkami, zprávy od vedení.
- **Vedení:** správa webu (projekty, aktuality – DE/CZ), stavby a plány, týdenní výpis docházky do Excelu (celkem i za každého), zprávy pro tým, role uživatelů.

## Nastavení (jednou)
1. **Supabase** → SQL Editor → vlož celý `supabase/schema.sql` → Run.
2. **Authentication → Users → Add user** → založ svůj účet (zaškrtni *Auto Confirm User*).
3. V SQL Editoru spusť (se svým e-mailem):
   `update public.profiles set role = 'admin', full_name = 'Jméno Příjmení' where email = 'tvuj@email.cz';`
4. Spusť i `supabase/accounts.sql` – pak vedení zakládá účty (vedení i dělníky) přímo v aplikaci: **Přehled → Správa účtů**.
5. Připojení k Supabase je v `app/src/config.ts` (nebo GitHub → Settings → Variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`).

## Sestavení APK
Každý push do `main` spustí GitHub Actions (záložka **Actions**). Hotové APK je v **Releases** – v telefonu otevři stránku repozitáře → Releases → stáhni `.apk` a nainstaluj.

## Vývoj
```bash
cd app
npm install
npx tsc --noEmit
```
