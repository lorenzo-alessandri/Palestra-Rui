# Account facoltativo con Supabase

Senza configurazione l'app funziona come sempre: progressi nel browser, nessun account.
Con le chiavi di Supabase compare il riquadro **Account**: accesso con Google o con un link via email (oppure il codice a 6 cifre contenuto nella stessa email), progressi salvati online e uniti tra dispositivi.

Tempo stimato: 30–45 minuti, una volta sola.

## 1. Crea il progetto Supabase

1. Registrati su [supabase.com](https://supabase.com) e crea un progetto (piano Free).
2. **Region: Central EU (Frankfurt)**, così i dati restano nell'Unione europea.
3. Salva la password del database in un posto sicuro (non serve all'app).

## 2. Crea tabella e regole

SQL Editor → New query → incolla tutto [`supabase/schema.sql`](supabase/schema.sql) → **Run**.

Crea la tabella `progressi`, le regole per cui ogni utente vede solo i propri dati e la funzione per eliminare l'account.

## 3. Indirizzi del sito

Authentication → URL Configuration:

- **Site URL**: `https://lorenzo-alessandri.github.io/Palestra-Rui/`
- **Redirect URLs**: aggiungi `https://lorenzo-alessandri.github.io/Palestra-Rui/` e, per provare in locale, `http://localhost:5173/`

## 4. Email: serve un servizio di invio

Il servizio email integrato di Supabase manda messaggi solo ai membri del tuo team Supabase e pochissimi all'ora: va bene per provare, non per gli utenti.

1. Crea un account gratuito su un servizio SMTP, per esempio **Brevo** (300 email al giorno gratis).
2. In Brevo verifica l'indirizzo mittente (meglio ancora un dominio tuo) e crea una chiave SMTP.
3. In Supabase: Authentication → Emails → **SMTP Settings** → attiva *Custom SMTP* e inserisci host, porta, utente e chiave di Brevo, nome mittente «Palestra RUI».
4. Authentication → Rate Limits: alza il limite di email all'ora se serve (per esempio 100).
5. Authentication → Emails → Templates: nei modelli **Magic Link** e **Confirm signup** incolla [`supabase/email-link.html`](supabase/email-link.html). Contiene sia il link sia il codice a 6 cifre (utile se l'email si apre sul telefono e l'app sul computer).

## 5. Accesso con Google

1. [Google Cloud Console](https://console.cloud.google.com) → crea un progetto → **Google Auth Platform** (schermata di consenso): tipo *Esterno*, nome «Palestra RUI», email di supporto, ambiti solo `email`, `profile`, `openid`.
2. Clients → **Crea client OAuth** → *Applicazione web*.
   - Origini JavaScript autorizzate: `https://lorenzo-alessandri.github.io`
   - URI di reindirizzamento autorizzati: quello che Supabase mostra in Authentication → Sign In / Providers → Google (ha la forma `https://<progetto>.supabase.co/auth/v1/callback`).
3. Copia Client ID e Client secret in Supabase → Providers → **Google** → attiva.
4. Pubblica l'app nella schermata di consenso (da «Test» a «In produzione»), altrimenti possono entrare solo gli utenti di prova.

## 6. Collega il sito

Supabase → Project Settings → **API Keys**: copia *Project URL* e la chiave **anon / publishable**.

> La chiave anon/publishable è pubblica per progetto: finisce nel sito ed è protetta dalle regole del punto 2.
> **Mai** usare o pubblicare la chiave `service_role` / secret.

GitHub → repository → Settings → Secrets and variables → Actions → scheda **Variables** → New repository variable:

| Nome | Valore |
|---|---|
| `SUPABASE_URL` | il Project URL |
| `SUPABASE_ANON_KEY` | la chiave anon/publishable |
| `CONTATTO_PRIVACY` | facoltativo: l'email da mostrare nell'informativa |

Poi Actions → «Pubblica su GitHub Pages» → **Run workflow** (o un qualsiasi push su `main`).

Per provare in locale crea un file `.env.local` (già escluso da Git):

```
VITE_SUPABASE_URL=https://<progetto>.supabase.co
VITE_SUPABASE_ANON_KEY=<chiave anon>
VITE_CONTATTO_PRIVACY=tuo@indirizzo.it
```

## 7. Il tuo database

- **Table Editor → progressi**: una riga per utente, con lo stato in JSON.
- **Authentication → Users**: gli iscritti.
- **SQL Editor**: incolla le interrogazioni di [`supabase/statistiche.sql`](supabase/statistiche.sql) (iscritti, attivi, domande più sbagliate, punteggi medi delle simulazioni).

## Da sapere

- **Piano Free**: i progetti senza attività per una settimana vengono messi in pausa; si riattivano dal pannello di Supabase. Con utenti attivi non succede.
- **Privacy**: l'informativa è nella pagina Account. Indica un contatto (`CONTATTO_PRIVACY`) e rileggila prima di aprire la palestra al pubblico; non è una consulenza legale.
- **Azzera tutti i progressi** con l'account aperto azzera anche i dati online; se la palestra è aperta su un altro dispositivo, conviene uscire prima da lì, altrimenti al primo salvataggio quel dispositivo li rimanda.

## Statistiche del sito e sveglia del database

Esegui una volta `docs/supabase/gestore.sql` nel SQL Editor di Supabase. Crea:

- la tabella `gestori`: gli indirizzi che vedono la pagina **Statistiche del sito** (pulsante nella pagina Account, indirizzo `#statistiche`). Per aggiungerne uno: `insert into public.gestori (email) values ('nome@esempio.it') on conflict do nothing;`
- la funzione `statistiche_gestore`, che restituisce solo numeri aggregati e risponde solo ai gestori;
- la funzione `sveglia`, chiamata ogni tre giorni da `.github/workflows/sveglia.yml` perché il progetto gratuito non vada in pausa. GitHub sospende le azioni programmate dopo 60 giorni senza modifiche al repository: in quel caso riattivala da *Actions › Sveglia Supabase*.

