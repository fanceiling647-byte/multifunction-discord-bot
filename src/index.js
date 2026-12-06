
require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const { handleButton } = require("./commands/management");
const { handleTicketInteraction, repairTicketCategories, ensureTicketPanel } = require("./lib/tickets");
const { replyV2 } = require("./lib/components-v2");

const {
  Client,
  Collection,
  Events,
  ActivityType,
  GatewayIntentBits,
  Partials,
  REST,
  Routes
} = require("discord.js");

// Check required environment variables.
if (!process.env.DISCORD_TOKEN) {
  console.error("[STARTUP] Missing DISCORD_TOKEN.");
  process.exit(1);
}

if (!process.env.CLIENT_ID) {
  console.error("[STARTUP] Missing CLIENT_ID. Add your Discord Application ID.");
  process.exit(1);
}

// Discord client.
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.GuildMember,
    Partials.User
  ]
});

// Load command files.
client.commands = new Collection();

const commandDirectory = path.join(__dirname, "commands");
const commandFiles = fs.readdirSync(commandDirectory)
  .filter(file => file.endsWith(".js"));

for (const file of commandFiles) {
  const commandList = require(path.join(commandDirectory, file));

  for (const command of commandList) {
    client.commands.set(command.data.name, command);
  }
}

// Register slash commands automatically.
async function registerSlashCommands() {
  const commands = [];

  for (const file of commandFiles) {
    const commandList = require(path.join(commandDirectory, file));

    for (const command of commandList) {
      if (!command.data || typeof command.data.toJSON !== "function") {
        throw new Error(`Invalid command export in ${file}.`);
      }

      commands.push(command.data.toJSON());
    }
  }

  if (commands.length === 0) {
    throw new Error("No slash commands were found.");
  }

  const rest = new REST({ version: "10" })
    .setToken(process.env.DISCORD_TOKEN);

  const route = process.env.GUILD_ID
    ? Routes.applicationGuildCommands(
        process.env.CLIENT_ID,
        process.env.GUILD_ID
      )
    : Routes.applicationCommands(process.env.CLIENT_ID);

  console.log(`[COMMANDS] Registering ${commands.length} slash commands...`);

  await rest.put(route, { body: commands });

  console.log(`[COMMANDS] Successfully registered ${commands.length} slash commands.`);
}

// Bot ready.
client.once(Events.ClientReady, async readyClient => {
  console.log(`✅ Logged in as ${readyClient.user.tag}`);
  console.log(`📡 Connected to ${readyClient.guilds.cache.size} server(s)`);
  console.log(`🧩 Loaded ${client.commands.size} slash command(s)`);

  readyClient.user.setPresence({
    activities: [
      {
        name: "Westhaven RP",
        type: ActivityType.Watching
      }
    ],
    status: "online"
  });

  console.log("👀 Presence set to Watching Westhaven RP");

  try {
    await repairTicketCategories(readyClient);
  } catch (error) {
    console.error("[TICKETS] Startup category repair failed:", error);
  }

  try {
    await ensureTicketPanel(readyClient);
  } catch (error) {
    console.error("[TICKETS] Startup panel setup failed:", error);
  }
});

// Keep interaction handling idempotent. If the same event is accidentally
// delivered twice to this process, only the first delivery is allowed to act.
const processedInteractionIds = new Set();
const MAX_PROCESSED_INTERACTIONS = 5000;

// Handle interactions.
client.on(Events.InteractionCreate, async interaction => {
  if (processedInteractionIds.has(interaction.id)) return;
  processedInteractionIds.add(interaction.id);

  if (processedInteractionIds.size > MAX_PROCESSED_INTERACTIONS) {
    const oldestId = processedInteractionIds.values().next().value;
    processedInteractionIds.delete(oldestId);
  }

  console.log(
    "[INTERACTION RECEIVED] ID: " + interaction.id +
    " | Type: " + interaction.type +
    " | Name: " + (interaction.commandName || interaction.customId || "Unknown") +
    " | User: " + (interaction.user?.tag || "Unknown")
  );

  try {
    const handledByTickets = await handleTicketInteraction(interaction);
    if (handledByTickets) return;
  } catch (error) {
    console.error("[TICKETS] Interaction failed:", error);
    await replyV2(
      interaction,
      "The ticket action could not be completed. Check the bot permissions, Ticket Staff role, and ticket category configuration."
    ).catch(replyError => console.error("[TICKETS] Could not send error response:", replyError));
    return;
  }

  if (interaction.isButton()) {
    try {
      await handleButton(interaction);
    } catch (error) {
      console.error("[BUTTON] Interaction failed:", error);
      await replyV2(
        interaction,
        "That button could not be processed. Check the bot permissions and configuration."
      ).catch(replyError => console.error("[BUTTON] Could not send error response:", replyError));
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) {
    await replyV2(interaction, "That command is not available.");
    return;
  }

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error("[COMMAND] /" + interaction.commandName + " failed:", error);

    // Do not send a second message if the command already replied. If it
    // deferred, replyV2 edits that one acknowledgement rather than follow-up.
    await replyV2(
      interaction,
      "Something went wrong while running that command. The error has been logged."
    ).catch(replyError => console.error("[COMMAND] Could not send error response:", replyError));
  }
});

// Server events.
client.on(Events.GuildCreate, guild => {
  console.log(`➕ Joined server: ${guild.name} (${guild.id})`);
});

client.on(Events.GuildDelete, guild => {
  console.log(`➖ Left server: ${guild.name} (${guild.id})`);
});

client.on(Events.Error, error => {
  console.error("[DISCORD] Client error:", error);
});

process.on("unhandledRejection", error => {
  console.error("[PROCESS] Unhandled promise rejection:", error);
});

process.on("uncaughtException", error => {
  console.error("[PROCESS] Uncaught exception:", error);
  process.exit(1);
});

// Start the bot.
async function startBot() {
  try {
    console.log("[STARTUP] Starting Discord bot...");
    console.log("[STARTUP] Node version:", process.version);

    await registerSlashCommands();

    console.log("[STARTUP] Connecting to Discord...");

    await client.login(process.env.DISCORD_TOKEN);
  } catch (error) {
    console.error("[STARTUP] Failed to start the bot:", error);
    process.exitCode = 1;
  }
}

startBot();
