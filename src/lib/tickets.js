const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, ContainerBuilder,
  FileBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits, StringSelectMenuBuilder,
  TextDisplayBuilder, TextInputBuilder, TextInputStyle
} = require("discord.js");

const V2 = MessageFlags.IsComponentsV2 ?? (1 << 15);
const EPHEMERAL = MessageFlags.Ephemeral ?? 64;
const STAFF_ROLE = () => process.env.TICKET_STAFF_ROLE_ID || "1579018101968871494";
const DEFAULT_CATEGORY_ID = "1578604032086245576";
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const MAX_ARCHIVE_BYTES = 9 * 1024 * 1024;

const TYPES = [
  { id:"discord_report", title:"Discord Report", description:"Report a Discord member, message, or incident", emoji:{id:"1578238085450174596",name:"nf_bookmark"}, priority:"normal", platform:"discord", fields:[
    {id:"reported_identity",label:"Reported user Discord identity",placeholder:"User ID or @mention",required:true,style:"short",max:100},
    {id:"reason",label:"Reason for Report",required:true,style:"paragraph",max:1500},
    {id:"evidence",label:"Evidence",placeholder:"Links, screenshots, or other evidence",required:true,style:"paragraph",max:3000}
  ]},
  { id:"discord_appeal", title:"Discord Appeal", description:"Appeal a Discord moderation action", emoji:{id:"1578238065208590498",name:"nf_pillar"}, priority:"normal", platform:"discord", fields:[
    {id:"your_identity",label:"Your Discord identity",placeholder:"User ID or @mention",required:true,style:"short",max:100},
    {id:"reason",label:"Reason for Appeal",required:true,style:"paragraph",max:1500},
    {id:"evidence",label:"Evidence",placeholder:"Any evidence supporting your appeal",required:true,style:"paragraph",max:3000}
  ]},
  { id:"discord_support", title:"Discord Support", description:"Get help with Discord", emoji:{id:"1578236658845880331",name:"nf_text_bubble"}, priority:"normal", platform:"discord", fields:[
    {id:"subject",label:"Subject",placeholder:"Summarize what you need help with",required:true,style:"short",max:200},
    {id:"details",label:"Details",placeholder:"Include all relevant details",required:true,style:"paragraph",max:3500}
  ]},
  { id:"game_report", title:"Game Report", description:"Report a player or in-game incident", emoji:{id:"1578238085450174596",name:"nf_bookmark"}, priority:"normal", platform:"roblox", fields:[
    {id:"reported_identity",label:"Reported user Roblox identity",placeholder:"Username, user ID, or profile URL",required:true,style:"short",max:200},
    {id:"server",label:"Game Server · optional",placeholder:"121d-4446 or #121d-4446",required:false,style:"short",max:100},
    {id:"reason",label:"Reason for Report",required:true,style:"paragraph",max:1500},
    {id:"evidence",label:"Evidence",placeholder:"Links, screenshots, or other evidence",required:true,style:"paragraph",max:3000}
  ]},
  { id:"game_appeal", title:"Game Appeal", description:"Appeal an in-game moderation action", emoji:{id:"1578238065208590498",name:"nf_pillar"}, priority:"normal", platform:"roblox", fields:[
    {id:"your_identity",label:"Your Roblox identity",placeholder:"Username, user ID, or profile URL",required:true,style:"short",max:200},
    {id:"reason",label:"Reason for Appeal",required:true,style:"paragraph",max:1500},
    {id:"evidence",label:"Evidence",placeholder:"Any evidence supporting your appeal",required:false,style:"paragraph",max:3000}
  ]},
  { id:"game_support", title:"Game Support", description:"Get help with gameplay or your account", emoji:{id:"1579011832524312628",name:"fn_gear"}, priority:"normal", platform:"roblox", fields:[
    {id:"subject",label:"Subject",placeholder:"Summarize what you need help with",required:true,style:"short",max:200},
    {id:"details",label:"Details",placeholder:"Include all relevant details",required:true,style:"paragraph",max:3500}
  ]},
  { id:"staff_report", title:"Staff Report", description:"Privately report a staff member to leadership", emoji:{id:"1578238085450174596",name:"nf_bookmark"}, priority:"high", platform:"discord", fields:[
    {id:"reported_identity",label:"Reported user Discord identity",placeholder:"User ID or @mention",required:true,style:"short",max:100},
    {id:"reason",label:"Reason for Report",required:true,style:"paragraph",max:1500},
    {id:"evidence",label:"Evidence",placeholder:"Links, screenshots, or other evidence",required:true,style:"paragraph",max:3000}
  ]},
  { id:"emergency_hotline", title:"Emergency Hotline", description:"Private urgent contact with leadership", emoji:{id:"1579010596622442636",name:"fn_error"}, priority:"urgent", platform:"leadership", fields:[
    {id:"subject",label:"Urgent Subject",placeholder:"Summarize the urgent leadership matter",required:true,style:"short",max:200},
    {id:"details",label:"Urgent Details",placeholder:"Include all relevant details and contact context",required:true,style:"paragraph",max:3500}
  ]}
];

function splitText(value, limit = 3900) {
  const result = [];
  let current = "";
  for (let line of String(value).split("\n")) {
    while (line.length > limit) {
      if (current) result.push(current);
      current = "";
      result.push(line.slice(0, limit));
      line = line.slice(limit);
    }
    const next = current ? current + "\n" + line : line;
    if (next.length > limit) {
      if (current) result.push(current);
      current = line;
    } else current = next;
  }
  if (current || !result.length) result.push(current || " ");
  return result;
}

function containerFor(text) {
  const box = new ContainerBuilder();
  for (const part of splitText(text)) {
    box.addTextDisplayComponents(new TextDisplayBuilder().setContent(part));
  }
  return box;
}

function ticketComponents(text) {
  return {
    components: [containerFor(text)],
    flags: V2,
    allowedMentions: { parse: [] }
  };
}

function ticketMessage(text, ephemeral = false) {
  return {
    ...ticketComponents(text),
    flags:V2 | (ephemeral ? EPHEMERAL : 0)
  };
}

async function replyTicket(interaction, text, ephemeral = true) {
  const payload = ticketMessage(text, ephemeral);
  if (interaction.deferred) {
    return interaction.editReply({
      components: payload.components,
      flags: V2,
      allowedMentions: payload.allowedMentions
    });
  }
  if (interaction.replied) return null;
  return interaction.reply(payload);
}

function buildTicketPanelPayload() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId("ticket:select")
    .setPlaceholder("Choose a ticket type")
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(TYPES.map(type => ({
      label: type.title,
      description: type.description,
      value: type.id,
      emoji: type.emoji
    })));

  const panel = new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent([
      "## <:nf_paper:1578236742341754930> Online Support",
      "Choose the option that best matches your request. A private channel will be created for you and the appropriate staff team.",
      "",
      "Please provide complete and accurate details when prompted.",
      "",
      "-# Abuse of the ticket system may result in moderation"
    ].join("\n")))
    .addActionRowComponents(new ActionRowBuilder().addComponents(menu));

  return { components:[panel], flags:V2 };
}


function containsTicketSelect(components = []) {
  return components.some(component => {
    const customId = component.customId || component.custom_id;
    if (customId === "ticket:select") return true;
    return containsTicketSelect(component.components || []);
  });
}

function isTicketPanelMessage(message, botUserId) {
  return message.author?.id === botUserId &&
    message.flags?.has?.(V2) &&
    containsTicketSelect(message.components || []);
}

async function findTicketPanelInChannel(channel, botUserId, scanHistory = true) {
  let before;

  do {
    const batch = await channel.messages.fetch({
      limit: 100,
      ...(before ? { before } : {})
    }).catch(() => null);

    if (!batch?.size) return null;

    const existing = batch.find(message => isTicketPanelMessage(message, botUserId));
    if (existing) return existing;

    if (!scanHistory || batch.size < 100) return null;
    before = batch.reduce((oldest, message) =>
      !oldest || message.createdTimestamp < oldest.createdTimestamp ? message : oldest
    ).id;
  } while (before);

  return null;
}

async function findExistingTicketPanel(client) {
  for (const guild of client.guilds.cache.values()) {
    const channels = await guild.channels.fetch().catch(() => guild.channels.cache);

    for (const channel of channels.values()) {
      if (channel.type !== ChannelType.GuildText) continue;

      const existing = await findTicketPanelInChannel(channel, client.user.id, false);
      if (existing) return { channel, message: existing };
    }
  }

  return null;
}

/**
 * Keep exactly one ticket panel in service. An existing panel is edited in
 * place, so normal process restarts and Altare redeploys do not post duplicates.
 * TICKET_PANEL_CHANNEL_ID is only needed when no panel has ever been posted.
 */
async function ensureTicketPanel(client) {
  const configuredChannelId = String(process.env.TICKET_PANEL_CHANNEL_ID || "").trim();
  let channel = null;
  let existingPanel = null;

  if (configuredChannelId) {
    channel = await client.channels.fetch(configuredChannelId).catch(() => null);

    if (!channel || channel.type !== ChannelType.GuildText) {
      console.error("[TICKETS] TICKET_PANEL_CHANNEL_ID does not point to a text channel:", configuredChannelId);
      return false;
    }

    existingPanel = await findTicketPanelInChannel(channel, client.user.id, true);
  } else {
    const found = await findExistingTicketPanel(client);
    if (found) {
      channel = found.channel;
      existingPanel = found.message;
    }
  }

  if (!channel) {
    console.warn("[TICKETS] No existing ticket panel was found. Set TICKET_PANEL_CHANNEL_ID in Altare to choose where the first panel should be posted.");
    return false;
  }

  const permissions = channel.permissionsFor(client.user);
  if (!permissions?.has(PermissionFlagsBits.ViewChannel) ||
      !permissions?.has(PermissionFlagsBits.SendMessages) ||
      !permissions?.has(PermissionFlagsBits.ReadMessageHistory)) {
    console.error("[TICKETS] I need View Channel, Send Messages, and Read Message History in the ticket panel channel:", channel.id);
    return false;
  }

  if (existingPanel) {
    await existingPanel.edit(buildTicketPanelPayload());
    console.log("[TICKETS] Updated the existing Online Support panel in #" + channel.name + ".");
    return true;
  }

  await channel.send(buildTicketPanelPayload());
  console.log("[TICKETS] Posted the Online Support panel in #" + channel.name + ".");
  return true;
}

function makeModal(type) {
  const modal = new ModalBuilder()
    .setCustomId("ticket:modal:" + type.id)
    .setTitle(type.title);

  for (const field of type.fields) {
    const input = new TextInputBuilder()
      .setCustomId(field.id)
      .setLabel(field.label)
      .setStyle(field.style === "short" ? TextInputStyle.Short : TextInputStyle.Paragraph)
      .setRequired(field.required)
      .setMaxLength(field.max || 3500);

    if (field.placeholder) input.setPlaceholder(field.placeholder);
    if (field.required) input.setMinLength(1);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }
  return modal;
}

function writeMeta(meta) {
  return "ticket:v1:" + JSON.stringify(meta);
}

function readMeta(channel) {
  if (!channel?.topic || !channel.topic.startsWith("ticket:v1:")) return null;
  try { return JSON.parse(channel.topic.slice("ticket:v1:".length)); }
  catch { return null; }
}

async function repairTicketCategories(client) {
  let moved = 0;

  for (const guild of client.guilds.cache.values()) {
    const category = await guild.channels.fetch(DEFAULT_CATEGORY_ID).catch(() => null);
    if (!category || category.type !== ChannelType.GuildCategory) continue;

    const channels = await guild.channels.fetch().catch(() => guild.channels.cache);
    for (const channel of channels.values()) {
      if (
        channel.type !== ChannelType.GuildText ||
        !channel.topic?.startsWith("ticket:v1:") ||
        channel.parentId === category.id
      ) {
        continue;
      }

      try {
        await channel.setParent(category.id, { lockPermissions: false });
        const verified = await guild.channels.fetch(channel.id, { force: true });
        if (verified?.parentId !== category.id) {
          throw new Error("Channel parent is still " + (verified?.parentId || "none"));
        }
        moved += 1;
        console.log("[TICKETS] Moved existing ticket " + channel.id + " under category " + category.id);
      } catch (error) {
        console.error("[TICKETS] Could not move existing ticket " + channel.id + ":", error.message);
      }
    }
  }

  if (moved > 0) {
    console.log("[TICKETS] Repaired category placement for " + moved + " existing ticket channel(s).");
  }
  return moved;
}

function isStaff(interaction) {
  const roles = interaction.member?.roles;
  if (roles?.cache) return roles.cache.has(STAFF_ROLE());
  if (Array.isArray(roles)) return roles.includes(STAFF_ROLE());
  return false;
}

function channelPart(value) {
  return String(value || "member").toLowerCase()
    .replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-")
    .replace(/^-|-$/g, "").slice(0, 22) || "member";
}

function robloxId(value) {
  const input = String(value || "");
  const match = input.match(/roblox\.com\/users\/(\d+)/i);
  if (match) return match[1];
  return /^\d{1,20}$/.test(input.trim()) ? input.trim() : null;
}

async function resolveRobloxIdentity(value) {
  const fallback = { name:value, id:robloxId(value) || "Not available" };
  const id = robloxId(value);
  if (id) {
    try {
      const response = await fetch("https://users.roblox.com/v1/users/" + id, {signal:AbortSignal.timeout(8000)});
      if (response.ok) {
        const user = await response.json();
        return {name:user.name || value, id:String(user.id || id)};
      }
    } catch {}
    return fallback;
  }
  try {
    const user = await require("./roblox").resolveRobloxUser(String(value).trim());
    return {name:user.name, id:String(user.id)};
  } catch { return fallback; }
}

function emoji(guild, name, fallback) {
  const match = guild?.emojis?.cache?.find(item => item.name === name);
  return match ? match.toString() : fallback;
}

function inlineCode(value) {
  const mark = String.fromCharCode(96);
  return mark + String(value).replace(/`/g, "") + mark;
}

function ticketDetails(type, interaction, answers, robloxProfile, ticketChannelId) {
  const identity = type.fields.find(field =>
    field.id === "reported_identity" || field.id === "your_identity"
  );

  let heading = "Support";
  if (type.id === "staff_report") heading = "Staff Report";
  else if (type.id === "emergency_hotline") heading = "Emergency Hotline";
  else if (type.id.endsWith("_appeal")) heading = "Appeal";
  else if (type.id.endsWith("_report")) heading = "Report";

  // Appeals from Roblox use the Roblox username supplied in the form.
  // Other ticket headings use the Discord username of the person opening it.
  const headingName = type.platform === "roblox" && type.id.endsWith("_appeal")
    ? (robloxProfile?.name || answers[identity?.id] || interaction.user.username)
    : interaction.user.username;

  const requestLines = [
    "### <:nf_paper:1578236742341754930> " + heading + ": " + headingName,
    "<:nf_info:1578236724608503868> **Request details**",
    "**User** <@" + interaction.user.id + ">"
  ];

  if (type.platform === "roblox" && robloxProfile?.id && robloxProfile.id !== "Not available") {
    requestLines.push("**Roblox ID** " + inlineCode(robloxProfile.id));
  } else {
    requestLines.push("**Discord ID** " + inlineCode(interaction.user.id));
  }

  for (const field of type.fields) {
    const answer = answers[field.id] || "None provided";

    if (field.id === "your_identity") {
      // The ticket opener and platform identity are already shown above.
      continue;
    }

    if (field.id === "reported_identity") {
      if (type.platform === "roblox" && robloxProfile) {
        requestLines.push("**Reported User** " + robloxProfile.name);
        requestLines.push("**Roblox ID** " + inlineCode(robloxProfile.id));
      } else {
        requestLines.push("**Reported User** " + answer);
      }
      continue;
    }

    requestLines.push("**" + field.label + "** " + answer);
  }

  const metadataLines = [
    "<:nf_bell:1578236706031665153> **Support team** <@&" + STAFF_ROLE() + "> (" + inlineCode(STAFF_ROLE()) + ")",
    "<:nf_user:1578236682355089458> **Opened by** <@" + interaction.user.id + "> (" + inlineCode(interaction.user.id) + ")",
    "<:nf_text_bubble:1578236658845880331> **Channel** <#" + ticketChannelId + "> (" + inlineCode(ticketChannelId) + ")",
    "<:nf_list:1578236639187046491> **Type** " + inlineCode(type.title),
    "<:nf_filter:1578236619822075914> **Priority** " + inlineCode(type.priority.charAt(0).toUpperCase() + type.priority.slice(1)),
    "<:nf_clock:1578236600058515498> **Status** " + inlineCode("open")
  ];

  return {
    requestDetails: requestLines.join("\n"),
    metadata: metadataLines.join("\n")
  };
}

async function createTicket(interaction, type) {
  await interaction.deferReply({ flags: EPHEMERAL });
  const guild = interaction.guild;
  if (!guild) throw new Error("Tickets can only be opened in a server.");

  const staffId = STAFF_ROLE();
  const staffRole = await guild.roles.fetch(staffId).catch(() => null);
  if (!staffRole) throw new Error("The Ticket Staff role was not found. Check TICKET_STAFF_ROLE_ID (" + staffId + ").");

  const existing = guild.channels.cache.find(channel => {
    if (channel.type !== ChannelType.GuildText) return false;
    const meta = readMeta(channel);
    return meta && meta.owner === interaction.user.id && meta.type === type.id && meta.status === "open";
  });
  if (existing) {
    await interaction.editReply(ticketComponents("You already have an open " + type.title + " ticket: " + existing));
    return;
  }

  const answers = {};
  for (const field of type.fields) answers[field.id] = interaction.fields.getTextInputValue(field.id).trim();

  let profile = null;
  const identity = type.fields.find(field => field.id === "reported_identity" || field.id === "your_identity");
  if (type.platform === "roblox" && identity) profile = await resolveRobloxIdentity(answers[identity.id]);

  const bot = guild.members.me || await guild.members.fetchMe();
  const overwrites = [
    {id:guild.roles.everyone.id, deny:[PermissionFlagsBits.ViewChannel]},
    {id:interaction.user.id, allow:[
      PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles,
      PermissionFlagsBits.EmbedLinks
    ]},
    {id:staffId, allow:[
      PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles,
      PermissionFlagsBits.EmbedLinks
    ]},
    {id:bot.id, allow:[
      PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles,
      PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageChannels,
      PermissionFlagsBits.ManageMessages
    ]}
  ];

  const meta = {
    owner:interaction.user.id, type:type.id, title:type.title, priority:type.priority,
    status:"open", claimedBy:null, message:null, openedAt:new Date().toISOString()
  };
  const name = channelPart(type.id.replace(/_/g, "-")) + "-" + channelPart(interaction.user.username);
  const options = {
    name:name.slice(0, 90), type:ChannelType.GuildText, topic:writeMeta(meta),
    permissionOverwrites:overwrites
  };
  const categoryId = DEFAULT_CATEGORY_ID;
  const category = await guild.channels.fetch(categoryId).catch(() => null);
  if (!category || category.type !== ChannelType.GuildCategory) {
    throw new Error("The configured ticket category is unavailable or is not a category: " + categoryId);
  }
  options.parent = category.id;

  const channel = await guild.channels.create(options);
  try {
    // Set the parent again explicitly and verify the returned channel.
    await channel.setParent(category.id, { lockPermissions: false });
    const verifiedChannel = await guild.channels.fetch(channel.id, { force: true });
    if (!verifiedChannel || verifiedChannel.parentId !== category.id) {
      throw new Error(
        "Ticket channel was created, but Discord did not place it under category " +
        category.id + ". Actual parent: " + (verifiedChannel?.parentId || "none")
      );
    }
    console.log("[TICKETS] Created " + channel.id + " under category " + category.id);

    const closeButton = new ButtonBuilder()
      .setCustomId("ticket:close")
      .setLabel("Close")
      .setEmoji({ id: "1578238377852018739", name: "nf_cross" })
      .setStyle(ButtonStyle.Danger);
    const toolsButton = new ButtonBuilder()
      .setCustomId("ticket:tools")
      .setLabel("Ticket Tools")
      .setEmoji({ id: "1579011832524312628", name: "fn_gear" })
      .setStyle(ButtonStyle.Secondary);

    const details = ticketDetails(type, interaction, answers, profile, channel.id);
    const detailsContainer = new ContainerBuilder();

    for (const part of splitText(details.requestDetails)) {
      detailsContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(part)
      );
    }

    detailsContainer
      .addSeparatorComponents({
        type: 14,
        divider: true,
        spacing: 1
      })
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(details.metadata)
      )
      .addActionRowComponents(
        new ActionRowBuilder().addComponents(closeButton, toolsButton)
      );

    const detailsMessage = await channel.send({
      components:[detailsContainer],
      flags:V2,
      allowedMentions:{parse:[], users:[interaction.user.id], roles:[staffId]}
    });
    meta.message = detailsMessage.id;
    await channel.setTopic(writeMeta(meta));
    await interaction.editReply(ticketComponents("Your ticket has been opened: " + channel));
  } catch (error) {
    await channel.delete("Ticket setup failed").catch(() => {});
    throw error;
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}

function safeFilename(value) {
  return String(value || "attachment").replace(/[\\/:*?"<>|]/g,"_")
    .replace(/\s+/g,"_").slice(0,100) || "attachment";
}

function humanBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

async function createTranscript(channel) {
  const messages = [];
  let before;
  while (true) {
    const batch = await channel.messages.fetch({limit:100, ...(before ? {before} : {})});
    if (!batch.size) break;
    const page = Array.from(batch.values());
    messages.push(...page);
    const oldest = page.reduce((a,b) => a.createdTimestamp <= b.createdTimestamp ? a : b);
    if (batch.size < 100) break;
    before = oldest.id;
  }
  messages.sort((a,b) => a.createdTimestamp - b.createdTimestamp);

  const participants = new Map();
  for (const message of messages) {
    if (!message.author) continue;
    const person = participants.get(message.author.id) || {
      id:message.author.id, username:message.author.tag || message.author.username || "Unknown",
      bot:Boolean(message.author.bot), count:0
    };
    person.count += 1;
    participants.set(message.author.id, person);
  }

  const {ZipArchive} = await import("archiver");
  const archive = new ZipArchive({zlib:{level:9}});
  const chunks = [];
  const done = new Promise((resolve,reject) => {
    archive.on("data", chunk => chunks.push(chunk));
    archive.on("end", resolve);
    archive.on("error", reject);
    archive.on("warning", error => {
      if (error.code === "ENOENT") console.warn("[TICKETS] Transcript warning:", error.message);
      else reject(error);
    });
  });

  const attachments = [];
  for (const message of messages) {
    for (const attachment of message.attachments.values()) attachments.push({messageId:message.id, attachment});
  }

  const saved = new Map();
  let savedCount = 0;
  let skippedCount = 0;
  let bytesSaved = 0;

  for (const item of attachments) {
    const file = item.attachment;
    let allowedHost = false;
    try {
      const host = new URL(file.url).hostname.toLowerCase();
      allowedHost = host === "cdn.discordapp.com" || host === "media.discordapp.net";
    } catch {}

    if (!allowedHost || file.size > MAX_ATTACHMENT_BYTES || bytesSaved + file.size > MAX_ATTACHMENT_BYTES) {
      skippedCount += 1;
      continue;
    }
    try {
      const response = await fetch(file.url, {signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw new Error("HTTP " + response.status);
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > MAX_ATTACHMENT_BYTES || bytesSaved + buffer.length > MAX_ATTACHMENT_BYTES) {
        skippedCount += 1;
        continue;
      }
      const path = "attachments/" + item.messageId + "-" + safeFilename(file.name);
      archive.append(buffer, {name:path});
      saved.set(file.id, path);
      bytesSaved += buffer.length;
      savedCount += 1;
    } catch (error) {
      console.warn("[TICKETS] Attachment download failed:", error.message);
      skippedCount += 1;
    }
  }

  const messageHtml = messages.map(message => {
    const author = message.member?.displayName || message.author?.globalName ||
      message.author?.username || "Unknown user";
    const authorId = message.author?.id || "unknown";
    const text = message.content
      ? escapeHtml(message.content).replace(/\r?\n/g,"<br>")
      : "<em>No text content</em>";

    const embedHtml = message.embeds.map(embed => {
      const sections = [];
      if (embed.author?.name) sections.push("<strong>" + escapeHtml(embed.author.name) + "</strong>");
      if (embed.title) sections.push("<strong>" + escapeHtml(embed.title) + "</strong>");
      if (embed.description) sections.push("<div>" + escapeHtml(embed.description).replace(/\r?\n/g,"<br>") + "</div>");
      if (embed.fields?.length) {
        sections.push(embed.fields.map(field =>
          "<div><strong>" + escapeHtml(field.name) + "</strong><br>" +
          escapeHtml(field.value).replace(/\r?\n/g,"<br>") + "</div>"
        ).join(""));
      }
      if (embed.image?.url) sections.push('<img src="' + escapeHtml(embed.image.url) + '" alt="Embed image" style="max-width:600px;max-height:450px">');
      if (embed.thumbnail?.url) sections.push('<img src="' + escapeHtml(embed.thumbnail.url) + '" alt="Embed thumbnail" style="max-width:200px;max-height:200px">');
      if (embed.footer?.text) sections.push("<small>" + escapeHtml(embed.footer.text) + "</small>");
      return sections.length ? '<div class="embed">' + sections.join("") + "</div>" : "";
    }).join("");

    const attachmentHtml = Array.from(message.attachments.values()).map(file => {
      const path = saved.get(file.id);
      const label = escapeHtml(file.name || "Attachment");
      if (path && (file.contentType || "").startsWith("image/")) {
        return '<div class="attachment"><a href="' + path + '">' + label +
          '</a><br><img src="' + path + '" alt="' + label + '"></div>';
      }
      if (path) return '<div class="attachment"><a href="' + path + '">' + label + " (saved)</a></div>";
      return '<div class="attachment"><a href="' + escapeHtml(file.url) + '">' +
        label + " (not included in archive)</a></div>";
    }).join("");

    return '<article class="message"><div class="meta"><strong>' + escapeHtml(author) +
      '</strong> <span>(' + escapeHtml(authorId) + ") · " +
      escapeHtml(new Date(message.createdTimestamp).toISOString()) +
      (message.editedTimestamp ? " · edited" : "") +
      '</span></div><div class="content">' + text + embedHtml + attachmentHtml +
      "</div></article>";
  }).join("\n");

  const html = [
    "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">",
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">",
    "<title>Ticket transcript - " + escapeHtml(channel.name) + "</title>",
    "<style>body{font:14px/1.5 Arial,sans-serif;background:#171717;color:#eee;margin:0;padding:24px}",
    "h1{font-size:20px}.sub{color:#aaa;margin-bottom:24px}.message{padding:12px 0;border-bottom:1px solid #333;overflow-wrap:anywhere}",
    ".meta span{color:#999;font-size:12px}.content{margin-top:6px}.embed{border-left:3px solid #5865f2;padding:8px 12px;margin:8px 0;background:#202020}",
    ".attachment{margin:8px 0}.attachment img{display:block;max-width:600px;max-height:450px;margin-top:6px}a{color:#8ea1ff}</style>",
    "</head><body><h1>Ticket transcript</h1><div class=\"sub\">" +
      escapeHtml(channel.name) + " · " + messages.length + " messages · Generated " +
      new Date().toISOString() + "</div>" + messageHtml + "</body></html>"
  ].join("\n");

  archive.append(html, {name:"transcript.html"});
  await archive.finalize();
  await done;

  return {
    buffer:Buffer.concat(chunks), messages,
    participants:Array.from(participants.values()),
    savedCount, skippedCount
  };
}

const closingTicketIds = new Set();

async function closeTicket(interaction) {
  const channel = interaction.channel;
  const meta = readMeta(channel);

  if (!meta) {
    await replyTicket(interaction, "This is not a ticket channel.");
    return;
  }
  if (closingTicketIds.has(channel.id)) {
    await replyTicket(interaction, "This ticket is already being closed.");
    return;
  }

  closingTicketIds.add(channel.id);
  try {
    await interaction.deferUpdate();

    let transcriptDelivered = false;
    let transcriptError = null;

    // Build and DM the transcript before deleting the channel.
    try {
      const transcript = await createTranscript(channel);
      const participantLines = transcript.participants.map(person =>
        "<@" + person.id + "> (" + inlineCode(person.id) + ") · " +
        inlineCode(person.count) + " · " + (person.bot ? "Bot" : "Member")
      );

      const dmLines = [
        "### <:nf_paper:1574877092561289360> Ticket transcript",
        "<:nf_user:1574877125918330910> **Participants**",
        ...(participantLines.length ? participantLines : ["No participants recorded."]),
        "",
        "<:nf_user:1574877125918330910> **Ticket owner** <@" + meta.owner + "> (" + inlineCode(meta.owner) + ")",
        "<:nf_paper:1574877092561289360> **Channel** " + inlineCode(channel.name) + " (" + inlineCode(channel.id) + ")",
        "<:nf_list:1574877068544446575> **Panel** " + inlineCode(meta.title),
        "<:nf_text_bubble:1574877117089579120> **Messages** " + inlineCode(transcript.messages.length),
        "<:nf_archive:1574877008880738395> **Attachments saved** " + inlineCode(transcript.savedCount),
        "<:nf_ghost:1574877050886693108> **Attachments skipped** " + inlineCode(transcript.skippedCount),
        "<:nf_archive:1574877008880738395> **Archive size** " + inlineCode(humanBytes(transcript.buffer.length))
      ];

      if (transcript.buffer.length > MAX_ARCHIVE_BYTES) {
        throw new Error("The transcript archive exceeds the configured upload safety limit.");
      }

      const owner = await interaction.client.users.fetch(meta.owner);
      const archiveName = "ticket-" + channel.id + "-transcript.zip";
      const transcriptContainer = containerFor(dmLines.join("\n"))
        .addFileComponents(new FileBuilder().setURL("attachment://" + archiveName));

      await owner.send({
        components: [transcriptContainer],
        files: [{
          attachment: transcript.buffer,
          name: archiveName
        }],
        flags: V2,
        allowedMentions: { parse: [] }
      });

      transcriptDelivered = true;
    } catch (error) {
      transcriptError = error;
      console.warn("[TICKETS] Transcript could not be delivered before channel deletion:", error.message);
    }

    // Deletion is the actual close action, even when transcript delivery fails.
    try {
      await channel.delete("Ticket closed by " + interaction.user.tag + " (" + interaction.user.id + ")");
      const resultText = transcriptDelivered
        ? "Ticket closed. The transcript was sent to the ticket owner's DMs, and this channel has been deleted."
        : "Ticket closed and this channel has been deleted. The transcript could not be sent: " +
          (transcriptError?.message || "Unknown error") + ".";
      await interaction.followUp(ticketMessage(resultText, true)).catch(error =>
        console.warn("[TICKETS] Could not send the close confirmation:", error.message)
      );
    } catch (deleteError) {
      console.error("[TICKETS] Could not delete ticket channel:", deleteError);
      const resultText = "The transcript " + (transcriptDelivered ? "was sent" : "could not be sent") +
        ", but I could not delete this channel: " + deleteError.message +
        ". Check that the bot has Manage Channels permission.";
      await interaction.followUp(ticketMessage(resultText, true)).catch(() => {});
    }
  } finally {
    closingTicketIds.delete(channel.id);
  }
}

async function ticketTools(interaction) {
  const meta = readMeta(interaction.channel);
  if (!meta) {
    await replyTicket(interaction,"This is not a ticket channel.");
    return;
  }
  if (!isStaff(interaction)) {
    await replyTicket(interaction,"Only members of the Ticket Staff role can use Ticket Tools.");
    return;
  }
  if (meta.status !== "open") {
    await replyTicket(interaction,"This ticket is closed.");
    return;
  }
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("ticket:claim").setLabel("Claim").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("ticket:requestclose").setLabel("Request to Close").setStyle(ButtonStyle.Secondary)
  );
  const toolsContainer = containerFor("Ticket Staff tools")
    .addActionRowComponents(row);
  await interaction.reply({components:[toolsContainer],flags:EPHEMERAL | V2,allowedMentions:{parse:[]}});
}

async function claimTicket(interaction) {
  const meta = readMeta(interaction.channel);
  if (!meta) {
    await replyTicket(interaction,"This is not a ticket channel.");
    return;
  }
  if (!isStaff(interaction)) {
    await replyTicket(interaction,"Only members of the Ticket Staff role can claim tickets.");
    return;
  }
  if (meta.status !== "open") {
    await replyTicket(interaction,"This ticket is closed.");
    return;
  }
  if (meta.claimedBy) {
    await replyTicket(interaction,meta.claimedBy === interaction.user.id
      ? "You have already claimed this ticket."
      : "This ticket has already been claimed by <@" + meta.claimedBy + ">.");
    return;
  }

  // One public Components V2 announcement is the response to this button.
  await interaction.deferUpdate();
  meta.claimedBy = interaction.user.id;
  await interaction.channel.setTopic(writeMeta(meta));
  await interaction.channel.send({
    ...ticketMessage("This ticket has been claimed by <@" + interaction.user.id + ">"),
    allowedMentions: { parse: [], users: [interaction.user.id] }
  });
}

async function requestCloseModal(interaction) {
  const meta = readMeta(interaction.channel);
  if (!meta || meta.status !== "open") {
    await replyTicket(interaction,"This ticket is not open.");
    return;
  }
  if (!isStaff(interaction)) {
    await replyTicket(interaction,"Only members of the Ticket Staff role can request closure.");
    return;
  }

  const input = new TextInputBuilder()
    .setCustomId("button")
    .setLabel("Message to the ticket owner")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMinLength(1)
    .setMaxLength(1500)
    .setPlaceholder("Explain why you are requesting to close this ticket.");

  await interaction.showModal(new ModalBuilder()
    .setCustomId("ticket:requestclosemodal:" + interaction.channel.id)
    .setTitle("Request to Close")
    .addComponents(new ActionRowBuilder().addComponents(input)));
}

async function submitRequestClose(interaction, channelId) {
  if (!isStaff(interaction)) {
    await replyTicket(interaction,"Only members of the Ticket Staff role can request closure.");
    return;
  }
  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
  const meta = readMeta(channel);
  if (!channel || !meta || meta.status !== "open") {
    await replyTicket(interaction,"This ticket is no longer open.");
    return;
  }

  await interaction.deferReply({ flags: EPHEMERAL });
  const message = interaction.fields.getTextInputValue("button").trim();
  const close = new ButtonBuilder().setCustomId("ticket:close").setLabel("Close")
    .setEmoji("✖").setStyle(ButtonStyle.Danger);

  const requestContainer = containerFor([
    "### " + emoji(interaction.guild, "nf_bell", "🔔") + " Request to Close",
    "Requested by <@" + interaction.user.id + ">.",
    "",
    message
  ].join("\n")).addActionRowComponents(new ActionRowBuilder().addComponents(close));

  await channel.send({
    components: [requestContainer],
    flags: V2,
    allowedMentions: { parse: [], users: [interaction.user.id] }
  });
  // The public V2 request is the response; remove the temporary ephemeral ack.
  await interaction.deleteReply().catch(() => {});
}

async function handleTicketInteraction(interaction) {
  if (interaction.isStringSelectMenu() && interaction.customId === "ticket:select") {
    const type = TYPES.find(item => item.id === interaction.values[0]);
    if (!type) {
      await replyTicket(interaction,"That ticket type is not available.");
      return true;
    }
    await interaction.showModal(makeModal(type));
    return true;
  }

  if (interaction.isModalSubmit()) {
    const parts = interaction.customId.split(":");
    if (parts[0] !== "ticket") return false;
    if (parts[1] === "modal") {
      const type = TYPES.find(item => item.id === parts[2]);
      if (!type) {
        await replyTicket(interaction,"That ticket form is no longer available.");
        return true;
      }
      await createTicket(interaction,type);
      return true;
    }
    if (parts[1] === "requestclosemodal" && parts[2]) {
      await submitRequestClose(interaction,parts[2]);
      return true;
    }
    return false;
  }

  if (!interaction.isButton()) return false;
  if (interaction.customId === "ticket:close") {
    await closeTicket(interaction);
    return true;
  }
  if (interaction.customId === "ticket:tools") {
    await ticketTools(interaction);
    return true;
  }
  if (interaction.customId === "ticket:claim") {
    await claimTicket(interaction);
    return true;
  }
  if (interaction.customId === "ticket:requestclose") {
    await requestCloseModal(interaction);
    return true;
  }
  return false;
}

module.exports = {
  buildTicketPanelPayload,
  ensureTicketPanel,
  handleTicketInteraction,
  repairTicketCategories,
  ticketMessage
};
