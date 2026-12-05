# Chatvardage — Serveur MCP des rôles personnalisés

Serveur [MCP](https://modelcontextprotocol.io) qui permet à un assistant IA (Claude Desktop, Claude Code ou tout client MCP) de consulter et de gérer les **rôles personnalisés** d'un serveur Chatvardage, **au nom de l'utilisateur connecté**.

Le MCP est un client de Chatvardage, comme Electron ou Mobile : il passe uniquement par Serveur-API (`/api/*`) avec le jeton de l'utilisateur. Room-Service applique toutes les règles de permission (hiérarchie des rôles, « on n'accorde que ce qu'on possède », surcharges de salon). Un assistant ne peut donc jamais faire plus que la personne qui l'a connecté. Les règles de travail sont dans [AGENTS.md](AGENTS.md).

## Prérequis

- Node.js 22 ou plus récent.
- Une pile Chatvardage joignable (par défaut le Gateway local `http://localhost:3000`, voir le dépôt Infra).
- Un compte Chatvardage dont le courriel est vérifié.

## Installation

```bash
npm ci
npm run build
```

## Connexion

Le mode stdio a besoin d'une session. Elle s'ouvre une fois, dans un terminal :

```bash
npm run login
```

Le pseudo (ou le courriel) et le mot de passe sont demandés au terminal ; le mot de passe n'est jamais affiché, ni passé en argument ou en variable d'environnement. Seul le **jeton de rafraîchissement** est conservé, dans `~/.config/chatvardage-mcp/session.json` (dossier 0700, fichier 0600). Le jeton d'accès reste en mémoire et se renouvelle seul ; la session expire 30 jours après la connexion, comme dans les autres clients.

`login` sort avec le code 0 une fois connecté, et sinon avec un code qui dit pourquoi, pour qu'une application l'affiche dans sa langue sans lire le texte : 5 (identifiant ou mot de passe refusé), 7 (trop de tentatives), 8 (Chatvardage injoignable ou en erreur), 1 (tout autre refus, par exemple courriel non vérifié ou saisie interrompue).

`node dist/main.js status` indique si une session est enregistrée (code 0) ou non (code 3). Son seul appel réseau éventuel est la révocation d'un jeton laissé en attente (voir ci-dessous).

Pour fermer la session et révoquer le jeton :

```bash
npm run logout
```

La session locale est effacée tout de suite : un serveur MCP déjà lancé refuse alors d'agir. Si Chatvardage est injoignable, `logout` répond avec le code 4 et garde le jeton dans `revocations.json` (0600) ; chaque lancement suivant (`serve`, `login`, `status`) réessaie sa révocation.

## Utiliser avec un assistant

Remplacer `/chemin/vers` par le chemin du dépôt.

**Claude Code**

```bash
claude mcp add chatvardage -- node /chemin/vers/A26_5A6_01-MCP/dist/main.js
```

**Claude Desktop** (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "chatvardage": {
      "command": "node",
      "args": ["/chemin/vers/A26_5A6_01-MCP/dist/main.js"],
      "env": { "CHATVARDAGE_API_URL": "http://localhost:3000" }
    }
  }
}
```

Exemples de demandes : « Liste les rôles du serveur Projet », « Crée un rôle Animateur qui peut gérer les messages », « Donne le rôle VIP à bob », « Cache #staff à tout le monde sauf aux Modérateurs ».

## Dans l'application de bureau

Les utilisateurs n'ont pas besoin de ce dépôt : l'application Electron embarque le serveur MCP et le lance avec son propre Node (`ELECTRON_RUN_AS_NODE=1`). Sa section **Profil › Assistant IA** ouvre la session (commande `login`, identifiants passés sur stdin), ajoute l'entrée à Claude Desktop et affiche la configuration pour les autres clients. Voir le [README du Frontend](https://github.com/Chatvardage/A26_5A6_01-Frontend#assistant-ia-mcp).

Pour mettre à jour la copie embarquée :

```bash
npm run bundle                                   # ici : dist/chatvardage-mcp.cjs, un seul fichier sans dépendance
node scripts/importer-mcp.mjs ../A26_5A6_01-MCP  # dans A26_5A6_01-Frontend
```

## Configuration

| Variable                      | Défaut                       | Rôle                                                 |
| ----------------------------- | ---------------------------- | ---------------------------------------------------- |
| `CHATVARDAGE_API_URL`         | `http://localhost:3000`      | Origine du Gateway (http ou https, sans chemin)      |
| `CHATVARDAGE_MCP_SESSION_DIR` | `~/.config/chatvardage-mcp/` | Dossier du jeton de rafraîchissement (hors du dépôt) |

Voir [.env.example](.env.example).

## Outils

Les serveurs, rôles, salons et membres s'indiquent par **nom ou identifiant** (`@everyone` pour le rôle de base, salon avec ou sans `#`, membre par pseudo). Les permissions s'écrivent par **nom** : `VOIR_SALON`, `ECRIRE`, `GERER_MESSAGES`, `GERER_SALONS`, `EXPULSER`, `BANNIR`, `INVITER`, `GERER_ROLES`, `GERER_SERVEUR`, `ADMINISTRATEUR`.

| Outil                     | Effet                                                                                               | Annotations            |
| ------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------- |
| `list_servers`            | Mes serveurs, mon rôle affiché et mes permissions                                                   | lecture                |
| `get_server_roles`        | Rôles du plus haut au plus bas, permissions, gérables ou non                                        | lecture                |
| `get_my_permissions`      | Mes permissions dans un serveur, et dans un salon si demandé                                        | lecture                |
| `list_members`            | Membres et leurs rôles, par pages de 100                                                            | lecture                |
| `create_role`             | Crée un rôle juste au-dessus de @everyone                                                           | —                      |
| `update_role`             | Nom, couleur ou liste complète des permissions                                                      | —                      |
| `reorder_roles`           | Nouvel ordre, du plus haut au plus bas, sans @everyone                                              | idempotent             |
| `delete_role`             | Supprime un rôle (ni @everyone, ni le Modérateur protégé), toujours après confirmation              | destructif             |
| `assign_role`             | Donne un rôle à un membre                                                                           | idempotent             |
| `remove_role`             | Retire un rôle à un membre                                                                          | idempotent, destructif |
| `set_channel_override`    | Autorise ou refuse `VOIR_SALON`, `ECRIRE`, `GERER_MESSAGES` dans un salon pour un rôle ou un membre | idempotent             |
| `remove_channel_override` | Retire une surcharge de salon                                                                       | destructif             |

### Règles appliquées par Room-Service

- Le rôle **Modérateur** créé avec chaque serveur est protégé : il peut être renommé ou modifié, mais `delete_role` est refusé, et `remove_role` ne peut pas le retirer au propriétaire, qui le reçoit aussi à chaque transfert de propriété.
- Les surcharges de salon s'appliquent aussi aux **salons vocaux** : `VOIR_SALON` permet de rejoindre l'appel, `ECRIRE` d'y parler (micro, caméra, écran).

### Confirmation

Une confirmation est demandée avant :

- toute suppression de rôle ;
- la création, la modification ou l'attribution d'un rôle qui accorde `ADMINISTRATEUR`, `GERER_ROLES` ou `BANNIR` ;
- un refus de `VOIR_SALON` à `@everyone` (salon caché à tous).

Si le client MCP sait poser une question à l'utilisateur (_elicitation_), c'est lui qui demande et la réponse de l'utilisateur fait foi. Sinon, l'outil répond « Confirmation requise » et ne s'exécute qu'une fois relancé avec `confirm: true`, que l'assistant ne doit envoyer qu'après l'accord explicite de l'utilisateur.

### Erreurs

Un refus de Chatvardage (rôle au-dessus du sien, permission non possédée, élément introuvable) revient comme une erreur d'outil lisible, sans adresse interne ni trace. Une session absente ou expirée demande de relancer `npm run login`.

## Vérifications

```bash
npm audit --audit-level=high
npm run lint
npm run format:check
npm test
npm run test:cov
npm run build
npm run bundle
```

`npm run test:cov` exige 100 % de couverture (instructions, branches, fonctions, lignes). Les tests simulent `fetch` et l'API ; les outils sont testés à travers une vraie session MCP en mémoire (client et serveur du SDK). Seul `src/main.ts`, qui branche le processus, est exclu.

## CI, CD et revue

- **CI** (`.github/workflows/ci.yml`) : sur les PR, les push vers `main` et `develop` et les tags `v*`. Elle lance `npm ci`, l'audit npm (bloquant dès `high`, rapport JSON conservé 7 jours), le lint, Prettier, `build`, `bundle`, un démarrage du bundle (`status` sans session doit répondre 3) et les tests avec 100 % de couverture.
- **CD** (`.github/workflows/cd.yml`) : après une CI réussie sur un push vers `develop`, publie `chatvardage-mcp.cjs`, `version.json` (version, commit, SHA-256, même format que `ressources/mcp/version.json` du Frontend) et `SHA256SUMS.txt` dans la pré-release `beta-<commit>`. Sur un tag `v*`, le tag doit correspondre à `package.json` et à un commit de `develop` ou `main` ; le bundle est conservé 30 jours en artefact du workflow, sans release GitHub. Le Frontend importe le bundle avec `node scripts/importer-mcp.mjs <dossier du dépôt MCP>`.
- **Revue** (`.github/workflows/claude-review.yml`) : Claude Code commente chaque PR (sauf `develop` vers `main` et Dependabot), avec le secret `CLAUDE_CODE_OAUTH_TOKEN`.
- **Discord** (`.github/workflows/discord.yml`) : annonce les push et les PR vers `develop` si le secret `DISCORD_WEBHOOK` existe.

Les jobs tournent sur les runners auto-hébergés désignés par la variable de dépôt `RUNNER_CI` (sinon `ubuntu-latest`), voir le [guide Infra](https://github.com/Chatvardage/A26_5A6_01-Infra/blob/develop/docs/runners-auto-heberges.md).

## Structure

```text
src/
├── main.ts                  # point d'entrée (sans logique)
├── cli.ts                   # commandes serve / login / logout / status
├── serveur.ts               # création du serveur MCP et liste des outils
├── config.ts                # variables d'environnement
├── permissions.ts           # noms ↔ bits (alignés sur Room-Service)
├── resolution.ts            # noms → identifiants
├── confirmation.ts          # elicitation ou confirm: true
├── terminal.ts              # saisie masquée du mot de passe
├── api/                     # HTTP, session, authentification, routes Chatvardage
└── outils/                  # un outil MCP par fichier
```

## Limites connues

- **Transport stdio seulement.** Le transport HTTP (`/mcp` derrière Serveur-API, service `mcp-service` du Compose) reste à faire.
- **En-tête `X-Client: mcp`** : envoyé à chaque appel, mais Room-Service ne l'enregistre pas encore dans son journal d'audit.
- **Pas de notifications en direct** : un changement fait ailleurs n'est vu qu'au prochain appel d'outil.
- **Membres du serveur par défaut** : Room-Service n'en liste que ceux qui ont un rôle ; un membre se retrouve toujours par son pseudo.
- **Rôle Modérateur non signalé** : `get_server_roles` n'indique pas encore quel rôle est le Modérateur protégé (champ `moderateur` de Room-Service) ; une suppression refusée revient comme erreur d'outil.

## Documentation centrale

Infra est la référence du démarrage complet, des architectures et des contrats. Le guide du service est [`docs/services/MCP.md`](https://github.com/Chatvardage/A26_5A6_01-Infra/blob/feature/role-serveur-custom/docs/services/MCP.md). Le contrat des rôles est décrit dans [`docs/services/Room-Service.md`](https://github.com/Chatvardage/A26_5A6_01-Infra/blob/feature/role-serveur-custom/docs/services/Room-Service.md) (branche `feature/role-serveur-custom` tant qu’elle n’est pas fusionnée).
