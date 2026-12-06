# Multifunction Discord Bot

A multifunction Discord bot built with Node.js and discord.js v14. The recommended mode is the **persistent Discord Gateway client**, which makes the bot show as online and supports a custom presence.

## Run as an online bot (Windows / Node.js)

1. Install Node.js 20 or newer from https://nodejs.org/.
2. Download or clone this repository to your computer.
3. Open a terminal in the repository folder and run:
   `npm install`
4. Copy `.env.example` to a file named `.env`.
5. Fill in `DISCORD_TOKEN` and `CLIENT_ID` in `.env`. Never share or commit this file.
6. In the Discord Developer Portal → your application → **General Information**, clear the **Interactions Endpoint URL** field and save. This makes Discord deliver slash-command interactions through the Gateway connection instead of the old Cloudflare HTTP endpoint.
7. In the terminal, run:
   `npm run deploy`
8. Start the bot:
   `npm start`

When it connects, the bot logs in and sets its presence to **Watching Westhaven RP**. Keep the terminal window and computer running to keep it online. If the computer sleeps, shuts down, or loses internet, the bot goes offline.

## Commands

### General
- `/ping` — Check bot response
- `/help` — Show the command list
- `/serverinfo` — Show server details
- `/userinfo [user]` — Show member information
- `/avatar [user]` — Display an avatar

### Moderation
- `/kick user [reason]`
- `/ban user [reason]`
- `/timeout user minutes [reason]`
- `/warn user reason`
- `/warnings user`
- `/purge amount`

Moderation commands require the relevant moderator permissions. The bot itself must also have the required permissions and a role high enough to moderate the target.


## Embed and application management commands

- `/embed` — send a Components V2 message using one `content` field and a destination channel. Put all of the message text in that single field; there are no separate title, author, footer, or field options.
- `/rolebutton` — post a button that adds, removes, or toggles a selected Discord role.
- `/replybutton` — post a button that sends a configured private response to the person clicking it.
- `/approveapplication` — approve an applicant and post a Components V2 application card with a Roblox group link and an applicant-only **Accept Me** button.
- `/denyapplication` — post a Components V2 denial card.
- The Online Support ticket panel is posted automatically on startup and updated in place on later restarts/deployments.

Both application commands ask for division, optional sub-division, Discord user, reason, Roblox group ID, and Roblox username. The optional sub-division choices are validated against the selected division. Discord slash-command choices cannot dynamically hide/show another option based on a previous choice, so all sub-division choices are visible; an incompatible selection is rejected.

## Private ticket system

The Online Support panel is managed automatically by the bot. Set `TICKET_PANEL_CHANNEL_ID` to the text channel where the first panel should be posted. The bot updates that same panel on later restarts/deployments instead of posting duplicates. Members choose one of eight ticket types; the bot opens the corresponding required/optional modal and creates a private text channel visible only to the ticket owner, Ticket Staff, and the bot. All command responses, bot announcements, ticket notifications, and ticket controls use Components V2 containers; buttons and select menus are nested inside their containers. The optional Worker handler follows the same Components V2 format. Staff can claim tickets or send a closure request. The Close button can be used by the ticket owner or staff. Closing creates a ZIP containing an HTML transcript and eligible downloaded attachments, DMs it to the ticket owner when possible, then deletes the ticket channel. If transcript delivery fails, the channel is still deleted and the person closing it receives an ephemeral warning. Attachments that cannot be safely downloaded are listed as skipped and retain their original Discord links in the transcript.

Set `TICKET_STAFF_ROLE_ID` to the Ticket Staff role (defaults to `1579018101968871494`). Every new ticket channel is explicitly moved to and verified under category `1578604032086245576`; ticket creation fails visibly if that category cannot be found or set. On startup, existing ticket channels are also moved into that category when it exists in their server. The bot needs **Manage Channels**, **View Channels**, **Send Messages**, **Read Message History**, and **Attach Files** permissions. Ticket transcripts save up to 8 MB of attachments and the ZIP is capped at 9 MB for DM delivery; larger/unavailable attachments are marked as skipped.

### Roblox group acceptance setup (optional)

1. In the Roblox Creator Dashboard, create an Open Cloud API key at https://create.roblox.com/dashboard/credentials.
2. Give the key the `group:read` and `group:write` scopes and access to the specific group(s) you intend the bot to manage. Only grant the access it needs.
3. Add this line to your local `.env` file:
   `ROBLOX_OPEN_CLOUD_API_KEY=your_key_here`
4. Restart the bot. Never paste the key into Discord or ChatGPT, and never use/share your `.ROBLOSECURITY` cookie.

When an applicant is approved, they should click **Request the Roblox Group** first, submit the join request on Roblox, then return to Discord and click **Accept Me**. The bot looks up that applicant's pending request and accepts it through Roblox Open Cloud. The bot only accepts the request for the Discord account named in the approval. Roblox API key permissions and group role hierarchy still apply.

The application sub-division menu includes:
- Executive Staff: UD, TD
- Department of State: DSS, OFA, BDA, OCI
- National Guard: 372nd Military Police Company, 34th Infantry Division, RTI, 113th Air Wing

## Environment variables

See `.env.example`:
- `DISCORD_TOKEN` — bot token (secret)
- `CLIENT_ID` — Discord application ID
- `GUILD_ID` — optional test server ID for faster command updates
- `TICKET_STAFF_ROLE_ID` — optional Ticket Staff role ID (defaults to `1579018101968871494`)
- `TICKET_PANEL_CHANNEL_ID` — text channel ID for the first Online Support panel post; existing panels are updated in place on later starts

If the bot token was ever exposed, reset it in the Discord Developer Portal before using it again.

## Optional Cloudflare Worker mode

The repository also retains `src/worker.js` and `wrangler.jsonc` for HTTP-interaction deployments. That mode can respond to slash commands but **does not maintain a Gateway connection or show the bot as online**. Do not set the Discord Interactions Endpoint URL to the Worker if you want to use the online Gateway mode above.

Cloudflare Workers have platform limits and are not a general-purpose always-on Node.js host. See the [official limits](https://developers.cloudflare.com/workers/platform/limits/).

## Project layout

```
src/
  commands/
    general.js
    management.js
    moderation.js
    tickets.js
  lib/
    components-v2.js
    storage.js
    tickets.js
  worker.js                # optional Cloudflare HTTP interactions handler
  index.js                 # persistent discord.js Gateway entry point
  deploy-commands.js       # one-time slash-command registration
migrations/
  0001_create_warnings.sql # used by optional Cloudflare D1 mode
wrangler.jsonc
```
