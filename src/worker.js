const DISCORD_API = "https://discord.com/api/v10";
const EPHEMERAL = 64;
const COMPONENTS_V2 = 1 << 15;
const DAY = 24 * 60 * 60 * 1000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" }
  });
}

function splitText(value, limit = 3900) {
  const chunks = [];
  let current = "";
  for (let line of String(value ?? "").split("\n")) {
    while (line.length > limit) {
      if (current) chunks.push(current);
      current = "";
      chunks.push(line.slice(0, limit));
      line = line.slice(limit);
    }
    const next = current ? current + "\n" + line : line;
    if (next.length > limit) {
      if (current) chunks.push(current);
      current = line;
    } else {
      current = next;
    }
  }
  if (current || !chunks.length) chunks.push(current || " ");
  return chunks;
}

function componentsV2(text, flags = 0) {
  return {
    flags: COMPONENTS_V2 | flags,
    components: [{
      type: 17,
      components: splitText(text).map(content => ({ type: 10, content }))
    }]
  };
}

function hexToBytes(hex) {
  if (!/^[0-9a-f]{64}$/i.test(hex || "")) throw new Error("Invalid Discord public key.");
  return Uint8Array.from(hex.match(/.{2}/g), byte => parseInt(byte, 16));
}

function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function verifyDiscordRequest(request, body, publicKey) {
  const signature = request.headers.get("x-signature-ed25519");
  const timestamp = request.headers.get("x-signature-timestamp");
  if (!signature || !timestamp || !publicKey) return false;

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      hexToBytes(publicKey),
      { name: "Ed25519" },
      false,
      ["verify"]
    );
    return await crypto.subtle.verify(
      { name: "Ed25519" },
      key,
      base64ToBytes(signature),
      new TextEncoder().encode(timestamp + body)
    );
  } catch (error) {
    console.error("Discord signature verification failed:", error);
    return false;
  }
}

async function discord(env, path, options = {}) {
  const response = await fetch(\`\${DISCORD_API}\${path}\`, {
    ...options,
    headers: {
      Authorization: \`Bot \${env.DISCORD_TOKEN}\`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message || \`Discord API returned HTTP \${response.status}\`;
    throw new Error(message);
  }
  return data;
}

async function editOriginal(env, interaction, text) {
  const payload = componentsV2(text, EPHEMERAL);
  const response = await fetch(
    \`\${DISCORD_API}/webhooks/\${env.DISCORD_APPLICATION_ID}/\${interaction.token}/messages/@original\`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.message || \`Could not update interaction response (HTTP \${response.status})\`);
  }
}

function optionsOf(interaction) {
  const result = {};
  for (const option of interaction.data?.options || []) result[option.name] = option.value;
  return result;
}

function hasPermission(interaction, bit) {
  try {
    const permissions = BigInt(interaction.member?.permissions || "0");
    const administrator = (permissions & 8n) === 8n;
    return administrator || (permissions & bit) === bit;
  } catch {
    return false;
  }
}

function userTag(user) {
  return user.discriminator && user.discriminator !== "0"
    ? \`\${user.username}#\${user.discriminator}\`
    : user.username;
}

function avatarUrl(user, size = 1024) {
  const extension = user.avatar?.startsWith("a_") ? "gif" : "png";
  return user.avatar
    ? \`https://cdn.discordapp.com/avatars/\${user.id}/\${user.avatar}.\${extension}?size=\${size}\`
    : \`https://cdn.discordapp.com/embed/avatars/\${Number(BigInt(user.id) >> 22n) % 6}.png\`;
}

async function runCommand(interaction, env) {
  const name = interaction.data.name;
  const options = optionsOf(interaction);
  const guildId = interaction.guild_id;
  const actor = interaction.member?.user || interaction.user;
  const userId = options.user;

  if (name === "ping") {
    return "## 🏓 Pong!";
  }

  if (name === "help") {
    return [
      "## Multifunction Bot — Commands",
      "",
      "**General**",
      "\`/ping\` — Check bot response",
      "\`/help\` — Show this help menu",
      "\`/serverinfo\` — Show server details",
      "\`/userinfo [user]\` — Show member information",
      "\`/avatar [user]\` — Display an avatar",
      "",
      "**Moderation**",
      "\`/kick user [reason]\` — Kick a member",
      "\`/ban user [reason]\` — Ban a member",
      "\`/timeout user minutes [reason]\` — Timeout a member",
      "\`/warn user reason\` — Record a warning",
      "\`/warnings user\` — View recorded warnings",
      "\`/purge amount\` — Delete recent messages"
    ].join("\n");
  }

  if (!guildId) return "This command can only be used inside a server.";

  if (name === "serverinfo") {
    const guild = await discord(env, \`/guilds/\${guildId}?with_counts=true\`);
    const created = Math.floor(Number(BigInt(guildId) >> 22n) / 1000 + 1420070400000 / 1000);
    return [
      "## " + guild.name,
      "**Server ID:** \`" + guild.id + "\`",
      "**Members:** \`" + String(guild.approximate_member_count ?? "Unavailable") + "\`",
      "**Created:** <t:" + created + ":D>",
      guild.icon ? "[Server icon](https://cdn.discordapp.com/icons/" + guild.id + "/" + guild.icon + ".png?size=256)" : ""
    ].filter(Boolean).join("\n");
  }

  if (name === "avatar") {
    const user = options.user
      ? await discord(env, \`/users/\${options.user}\`)
      : interaction.user;
    return "## " + user.username + "'s avatar\n" + avatarUrl(user);
  }

  if (name === "userinfo") {
    const user = options.user
      ? await discord(env, \`/users/\${options.user}\`)
      : interaction.user;
    const member = await discord(env, \`/guilds/\${guildId}/members/\${user.id}\`).catch(() => null);
    const created = Math.floor(Number(BigInt(user.id) >> 22n) / 1000 + 1420070400000 / 1000);
    const joined = member?.joined_at ? Math.floor(Date.parse(member.joined_at) / 1000) : null;
    return [
      "## " + userTag(user),
      "**User ID:** \`" + user.id + "\`",
      "**Account created:** <t:" + created + ":D>",
      "**Joined server:** " + (joined ? "<t:" + joined + ":D>" : "Not available"),
      "[Avatar](" + avatarUrl(user, 256) + ")"
    ].join("\n");
  }

  if (name === "kick") {
    if (!hasPermission(interaction, 2n)) return "You need the **Kick Members** permission.";
    const reason = options.reason || "No reason provided";
    await discord(env, \`/guilds/\${guildId}/members/\${userId}\`, {
      method: "DELETE",
      headers: { "X-Audit-Log-Reason": encodeURIComponent(\`\${reason} | Moderator: \${userTag(actor)}\`) }
    });
    return \`## 👢 Member kicked\n**User:** <@\${userId}>\n**Reason:** \${reason}\`;
  }

  if (name === "ban") {
    if (!hasPermission(interaction, 4n)) return "You need the **Ban Members** permission.";
    const reason = options.reason || "No reason provided";
    await discord(env, \`/guilds/\${guildId}/bans/\${userId}\`, {
      method: "PUT",
      headers: { "X-Audit-Log-Reason": encodeURIComponent(\`\${reason} | Moderator: \${userTag(actor)}\`) },
      body: JSON.stringify({ delete_message_seconds: 0 })
    });
    return \`## 🔨 Member banned\n**User:** <@\${userId}>\n**Reason:** \${reason}\`;
  }

  if (name === "timeout") {
    if (!hasPermission(interaction, 1099511627776n)) return "You need the **Moderate Members** permission.";
    const minutes = options.minutes;
    const reason = options.reason || "No reason provided";
    const until = new Date(Date.now() + minutes * 60 * 1000).toISOString();
    await discord(env, \`/guilds/\${guildId}/members/\${userId}\`, {
      method: "PATCH",
      headers: { "X-Audit-Log-Reason": encodeURIComponent(\`\${reason} | Moderator: \${userTag(actor)}\`) },
      body: JSON.stringify({ communication_disabled_until: until })
    });
    return \`## ⏱️ Member timed out\n**User:** <@\${userId}>\n**Duration:** \${minutes} minute(s)\n**Reason:** \${reason}\`;
  }

  if (name === "warn") {
    if (!hasPermission(interaction, 1099511627776n)) return "You need the **Moderate Members** permission.";
    const reason = options.reason;
    await env.DB.prepare(
      "INSERT INTO warnings (guild_id, user_id, reason, moderator_id, created_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(guildId, userId, reason, actor.id, new Date().toISOString()).run();
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM warnings WHERE guild_id = ? AND user_id = ?"
    ).bind(guildId, userId).first();
    return \`## ⚠️ Warning recorded\n**User:** <@\${userId}>\n**Total warnings:** \${row.total}\n**Reason:** \${reason}\`;
  }

  if (name === "warnings") {
    if (!hasPermission(interaction, 1099511627776n)) return "You need the **Moderate Members** permission.";
    const rows = await env.DB.prepare(
      "SELECT reason, moderator_id, created_at FROM warnings WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT 10"
    ).bind(guildId, userId).all();
    const count = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM warnings WHERE guild_id = ? AND user_id = ?"
    ).bind(guildId, userId).first();
    const lines = (rows.results || []).reverse().map((row, index) =>
      \`**\${Math.max(0, count.total - rows.results.length) + index + 1}.** \${row.reason} — <@!\${row.moderator_id}>\`
    );
    return \`## Warnings for <@\${userId}>\n**Total:** \${count.total}\n\n\${lines.length ? lines.join("\n") : "No warnings recorded."}\`;
  }

  if (name === "purge") {
    if (!hasPermission(interaction, 8192n)) return "You need the **Manage Messages** permission.";
    const channelId = interaction.channel_id;
    const messages = await discord(env, \`/channels/\${channelId}/messages?limit=\${options.amount}\`);
    const cutoff = Date.now() - 14 * DAY;
    const ids = messages.filter(message => Date.parse(message.timestamp) > cutoff).map(message => message.id);
    if (ids.length === 0) return "No messages within the last 14 days were eligible for bulk deletion.";
    if (ids.length === 1) {
      await discord(env, \`/channels/\${channelId}/messages/\${ids[0]}\`, { method: "DELETE" });
    } else {
      await discord(env, \`/channels/\${channelId}/messages/bulk-delete\`, {
        method: "POST",
        body: JSON.stringify({ messages: ids })
      });
    }
    return \`## 🧹 Messages deleted\nDeleted **\${ids.length}** message(s). Messages older than 14 days cannot be bulk-deleted.\`;
  }

  return "That command is not available.";
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return json({ status: "online", service: "Multifunction Discord Bot", mode: "Discord HTTP Interactions" });
    }

    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    if (!env.DISCORD_PUBLIC_KEY || !env.DISCORD_TOKEN || !env.DISCORD_APPLICATION_ID || !env.DB) {
      console.error("Missing one or more required Worker bindings/secrets.");
      return new Response("Worker is not configured.", { status: 503 });
    }

    const body = await request.text();
    const valid = await verifyDiscordRequest(request, body, env.DISCORD_PUBLIC_KEY);
    if (!valid) return new Response("Invalid request signature.", { status: 401 });

    let interaction;
    try {
      interaction = JSON.parse(body);
    } catch {
      return new Response("Invalid JSON.", { status: 400 });
    }

    if (interaction.type === 1) return json({ type: 1 });

    if (interaction.type !== 2) {
      return json({
        type: 4,
        data: componentsV2("Unsupported interaction type.", EPHEMERAL)
      });
    }

    // Acknowledge with the ephemeral flag only. Discord requires the Components
    // V2 flag to be applied when the deferred original response is edited.
    const started = Date.now();
    const deferred = json({ type: 5, data: { flags: EPHEMERAL } });
    const task = (async () => {
      try {
        let result = await runCommand(interaction, env);
        if (interaction.data.name === "ping") {
          result += "\nWorker processing: " + (Date.now() - started) + "ms";
        }
        await editOriginal(env, interaction, result);
      } catch (error) {
        console.error(\`Command /\${interaction.data?.name} failed:\`, error);
        await editOriginal(
          env,
          interaction,
          "⚠️ The command failed: " + (error.message || "Unknown error") +
          ". Check the bot's permissions and role hierarchy."
        ).catch(editError => console.error("Could not edit failed Worker response:", editError));
      }
    })();

    ctx.waitUntil(task);
    return deferred;
  }
};
