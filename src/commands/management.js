const {
  SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ChannelType, PermissionFlagsBits
} = require("discord.js");
const { resolveRobloxUser, acceptPendingGroupRequest } = require("../lib/roblox");
const { COMPONENTS_V2, EPHEMERAL, createContainer, replyV2, editReplyV2 } = require("../lib/components-v2");

const divisions = [
  "Executive Staff", "Department of State", "Central Intelligence Agency",
  "Appeals Team", "Moderation Department", "Judicial Department",
  "National Guard", "Metropolitan Police Department", "2nd Federal Engineering Corps"
];
const subDivisions = ["UD", "TD", "DSS", "OFA", "BDA", "OCI", "372nd Military Police Company", "34th Infantry Division", "RTI", "113th Air Wing"];
const allowedSubs = {
  "Executive Staff": ["UD", "TD"],
  "Department of State": ["DSS", "OFA", "BDA", "OCI"],
  "National Guard": ["372nd Military Police Company", "34th Infantry Division", "RTI", "113th Air Wing"]
};
const txt = (i, n) => i.options.getString(n);

function makeCardText(title, description, extras = []) {
  return [
    title ? "## " + title : "",
    description || "",
    ...extras
  ].filter(Boolean).join("\n\n");
}
function makeEmbedText(i, title, description) {
  const extras = [];
  if (txt(i, "author")) {
    extras.push("**" + txt(i, "author") + "**" +
      (txt(i, "author_url") ? " — " + txt(i, "author_url") : ""));
  } else if (txt(i, "author_url")) {
    throw new Error("Provide an author name when using author_url.");
  }
  for (let n = 1; n <= 3; n++) {
    const suffix = n === 1 ? "" : String(n);
    const name = txt(i, "field" + suffix + "_name");
    const value = txt(i, "field" + suffix + "_value");
    if (name || value) {
      if (!name || !value) throw new Error("Provide both name and value for embed field " + n + ".");
      extras.push("**" + name + "**\n" + value);
    }
  }
  if (txt(i, "image_url")) extras.push("[Image](" + txt(i, "image_url") + ")");
  if (txt(i, "thumbnail_url")) extras.push("[Thumbnail](" + txt(i, "thumbnail_url") + ")");
  if (txt(i, "footer")) extras.push("-# " + txt(i, "footer") +
    (txt(i, "footer_icon") ? " · " + txt(i, "footer_icon") : ""));
  if (i.options.getBoolean("timestamp")) extras.push("-# " + new Date().toISOString());
  return makeCardText(title, description, extras);
}
function getDestination(i) {
  const channel = i.options.getChannel("channel", true);
  if (![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) throw new Error("Choose a text or announcement channel.");
  const perms = channel.permissionsFor(i.guild.members.me);
  if (!perms?.has(PermissionFlagsBits.SendMessages)) throw new Error("I need Send Messages permission in that channel.");
  return channel;
}
function getApplication(i) {
  const division = txt(i, "division");
  const sub = txt(i, "subdivision");
  if (sub && !(allowedSubs[division] || []).includes(sub)) throw new Error("That sub-division does not belong to the selected division. Choose a matching sub-division or leave it blank.");
  return {
    division, sub, discordUser: i.options.getUser("user", true),
    reason: txt(i, "reason"), groupId: txt(i, "group_id"),
    robloxUsername: txt(i, "roblox_username")
  };
}
function applicationText(d, approved, robloxId, actor) {
  return [
    "## " + (approved ? "Application Approved" : "Application Denied"),
    approved
      ? "Congratulations <@" + d.discordUser.id + ">! Your application has been approved."
      : "Your application for **" + d.division + "** has been denied.",
    "",
    "**Division:** " + d.division,
    "**Sub-Division:** " + (d.sub || "Not applicable"),
    "**Discord User:** <@" + d.discordUser.id + ">",
    "**Roblox Account:** [" + d.robloxUsername + "](https://www.roblox.com/users/" + robloxId + "/profile)",
    "**Reason:** " + d.reason,
    "**Group ID:** " + d.groupId,
    "",
    "-# Decision by " + actor
  ].join("\n");
}

const commands = [
  {
    data: new SlashCommandBuilder().setName("embed").setDescription("Create and send a custom embed with link buttons.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addChannelOption(o => o.setName("channel").setDescription("Where to send the embed").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true))
      .addStringOption(o => o.setName("title").setDescription("Embed title").setMaxLength(256))
      .addStringOption(o => o.setName("description").setDescription("Embed description").setMaxLength(4000))
      .addStringOption(o => o.setName("color").setDescription("HEX color, e.g. 5865F2"))
      .addStringOption(o => o.setName("footer").setDescription("Footer text").setMaxLength(2048))
      .addStringOption(o => o.setName("footer_icon").setDescription("Footer icon URL"))
      .addStringOption(o => o.setName("author").setDescription("Author name").setMaxLength(256))
      .addStringOption(o => o.setName("author_url").setDescription("Author hyperlink URL"))
      .addStringOption(o => o.setName("image_url").setDescription("Large image URL"))
      .addStringOption(o => o.setName("thumbnail_url").setDescription("Thumbnail image URL"))
      .addBooleanOption(o => o.setName("timestamp").setDescription("Add the current timestamp"))
      .addStringOption(o => o.setName("field_name").setDescription("Field 1 name").setMaxLength(256))
      .addStringOption(o => o.setName("field_value").setDescription("Field 1 value").setMaxLength(1024))
      .addBooleanOption(o => o.setName("field_inline").setDescription("Display field 1 inline"))
      .addStringOption(o => o.setName("field2_name").setDescription("Field 2 name").setMaxLength(256))
      .addStringOption(o => o.setName("field2_value").setDescription("Field 2 value").setMaxLength(1024))
      .addBooleanOption(o => o.setName("field2_inline").setDescription("Display field 2 inline"))
      .addStringOption(o => o.setName("field3_name").setDescription("Field 3 name").setMaxLength(256))
      .addStringOption(o => o.setName("field3_value").setDescription("Field 3 value").setMaxLength(1024))
      .addBooleanOption(o => o.setName("field3_inline").setDescription("Display field 3 inline"))
      .addStringOption(o => o.setName("button1_label").setDescription("First link button label").setMaxLength(80))
      .addStringOption(o => o.setName("button1_url").setDescription("First link button URL"))
      .addStringOption(o => o.setName("button2_label").setDescription("Second link button label").setMaxLength(80))
      .addStringOption(o => o.setName("button2_url").setDescription("Second link button URL")),
    async execute(i) {
      const channel = getDestination(i);
      const color = String(txt(i, "color") || "5865F2").replace(/^#/, "");
      if (!/^[0-9a-fA-F]{6}$/.test(color)) throw new Error("Color must be a six-digit HEX value, e.g. 5865F2.");
      const text = makeEmbedText(i, txt(i, "title"), txt(i, "description"));
      const buttons = [];
      for (let n = 1; n <= 2; n++) {
        const label = txt(i, "button" + n + "_label"), url = txt(i, "button" + n + "_url");
        if (label || url) {
          if (!label || !url || !/^https?:\/\/\S+$/i.test(url)) throw new Error("Each link button needs a label and valid http(s) URL.");
          buttons.push(new ButtonBuilder().setLabel(label).setStyle(ButtonStyle.Link).setURL(url));
        }
      }
      const rows = buttons.length ? [new ActionRowBuilder().addComponents(buttons)] : [];
      await i.deferReply({ flags: EPHEMERAL });
      await channel.send({
        components: [createContainer(text || " ", rows)],
        flags: COMPONENTS_V2,
        allowedMentions: { parse: [] }
      });
      await editReplyV2(i, "Embed-style Components V2 message sent to " + channel + ".");
    }
  },
  {
    data: new SlashCommandBuilder().setName("rolebutton").setDescription("Post a button that adds, removes, or toggles a role.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
      .addChannelOption(o => o.setName("channel").setDescription("Destination text channel").addChannelTypes(ChannelType.GuildText).setRequired(true))
      .addStringOption(o => o.setName("label").setDescription("Button label").setRequired(true).setMaxLength(80))
      .addRoleOption(o => o.setName("role").setDescription("Role affected").setRequired(true))
      .addStringOption(o => o.setName("action").setDescription("Button action").setRequired(true).addChoices({ name: "Toggle role", value: "toggle" }, { name: "Add role", value: "add" }, { name: "Remove role", value: "remove" }))
      .addStringOption(o => o.setName("title").setDescription("Optional embed title").setMaxLength(256))
      .addStringOption(o => o.setName("description").setDescription("Optional embed description").setMaxLength(4000)),
    async execute(i) {
      const channel = getDestination(i), role = i.options.getRole("role", true), action = txt(i, "action");
      if (role.managed || role.position >= i.guild.members.me.roles.highest.position) throw new Error("I cannot manage that role. Move my bot role above it.");
      const text = makeCardText(txt(i, "title") || "Role Selection", txt(i, "description") || "Click below to " + action + " **" + role.name + "**.");
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("role:" + action + ":" + role.id).setLabel(txt(i, "label")).setStyle(ButtonStyle.Primary));
      await i.deferReply({ flags: EPHEMERAL });
      await channel.send({
        components: [createContainer(text, [row])],
        flags: COMPONENTS_V2,
        allowedMentions: { parse: [] }
      });
      await editReplyV2(i, "Role button posted in " + channel + ".");
    }
  },
  {
    data: new SlashCommandBuilder().setName("replybutton").setDescription("Post a button that privately replies with a configured message.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addChannelOption(o => o.setName("channel").setDescription("Destination text channel").addChannelTypes(ChannelType.GuildText).setRequired(true))
      .addStringOption(o => o.setName("label").setDescription("Button label").setRequired(true).setMaxLength(80))
      .addStringOption(o => o.setName("response").setDescription("Private response").setRequired(true).setMaxLength(1800))
      .addStringOption(o => o.setName("title").setDescription("Optional embed title").setMaxLength(256))
      .addStringOption(o => o.setName("description").setDescription("Optional embed description").setMaxLength(4000)),
    async execute(i) {
      const channel = getDestination(i), token = Buffer.from(txt(i, "response"), "utf8").toString("base64url");
      if (token.length > 85) throw new Error("Shorten the response; it is too long for a button.");
      const text = makeCardText(txt(i, "title") || "More Information", txt(i, "description") || "Click below for more information.");
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("reply:" + token).setLabel(txt(i, "label")).setStyle(ButtonStyle.Secondary));
      await i.deferReply({ flags: EPHEMERAL });
      await channel.send({
        components: [createContainer(text, [row])],
        flags: COMPONENTS_V2,
        allowedMentions: { parse: [] }
      });
      await editReplyV2(i, "Reply button posted in " + channel + ".");
    }
  }
];

for (const commandName of ["approveapplication", "denyapplication"]) {
  commands.push({
    data: new SlashCommandBuilder().setName(commandName)
      .setDescription(commandName === "approveapplication" ? "Approve a division application." : "Deny a division application.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addStringOption(o => o.setName("division").setDescription("Division applied for").setRequired(true).addChoices(...divisions.map(v => ({ name: v, value: v }))))
      .addUserOption(o => o.setName("user").setDescription("Discord applicant").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("Reason for decision").setRequired(true).setMaxLength(1000))
      .addStringOption(o => o.setName("group_id").setDescription("Roblox group ID").setRequired(true).setMaxLength(30))
      .addStringOption(o => o.setName("roblox_username").setDescription("Applicant's Roblox username").setRequired(true).setMaxLength(20))
      .addChannelOption(o => o.setName("channel").setDescription("Channel where this decision embed will be posted").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true))
      .addStringOption(o => o.setName("subdivision").setDescription("Optional; must match the selected division").addChoices(...subDivisions.map(v => ({ name: v, value: v })))),
    async execute(i) {
      const d = getApplication(i);
      const channel = getDestination(i);
      if (!/^\d{1,20}$/.test(d.groupId)) throw new Error("Group ID must contain only digits.");
      await i.deferReply({ flags: EPHEMERAL });
      const robloxUser = await resolveRobloxUser(d.robloxUsername);
      const approved = commandName === "approveapplication";
      const rows = [];
      if (approved) {
        const groupUrl = "https://www.roblox.com/communities/" + d.groupId;
        rows.push(new ActionRowBuilder().addComponents(
          new ButtonBuilder().setLabel("Request the Roblox Group").setStyle(ButtonStyle.Link).setURL(groupUrl),
          new ButtonBuilder().setLabel("Accept Me").setStyle(ButtonStyle.Primary).setCustomId("appaccept:" + d.groupId + ":" + robloxUser.id + ":" + d.discordUser.id)
        ));
      }
      await channel.send({
        components: [createContainer(applicationText(d, approved, robloxUser.id, i.user.tag), rows)],
        flags: COMPONENTS_V2,
        allowedMentions: { parse: [], users: [d.discordUser.id] }
      });
      await editReplyV2(i, (approved ? "Approved" : "Denied") + " application for " + d.discordUser + " (" + robloxUser.name + ") in " + channel + ".");
    }
  });
}

async function handleButton(i) {
  if (!i.isButton()) return false;
  const [kind, ...parts] = i.customId.split(":");

  if (kind === "role") {
    const [action, roleId] = parts;
    const member = await i.guild.members.fetch(i.user.id);
    const role = await i.guild.roles.fetch(roleId);

    if (!role || role.managed || role.position >= i.guild.members.me.roles.highest.position) {
      await replyV2(i, "That role is unavailable or above my highest role.");
      return true;
    }

    const has = member.roles.cache.has(roleId);
    if ((action === "add" && has) || (action === "remove" && !has)) {
      await replyV2(i, has ? "You already have that role." : "You do not have that role.");
      return true;
    }

    await i.deferReply({ flags: EPHEMERAL });
    const remove = action === "remove" || (action === "toggle" && has);
    if (remove) await member.roles.remove(role);
    else await member.roles.add(role);

    await replyV2(i, (remove ? "Removed " : "Added ") + "**" + role.name + "**.");
    return true;
  }

  if (kind === "reply") {
    await replyV2(i, Buffer.from(parts.join(":"), "base64url").toString("utf8"));
    return true;
  }

  if (kind === "appaccept") {
    const [groupId, robloxUserId, discordUserId] = parts;
    if (i.user.id !== discordUserId) {
      await replyV2(i, "This acceptance button belongs to the applicant named in the approval.");
      return true;
    }

    await i.deferReply({ flags: COMPONENTS_V2 | EPHEMERAL });
    try {
      const result = await acceptPendingGroupRequest(groupId, robloxUserId);
      await editReplyV2(i, result);

      const groupButton = new ButtonBuilder()
        .setLabel("Request the Roblox Group")
        .setStyle(ButtonStyle.Link)
        .setURL("https://www.roblox.com/communities/" + groupId);
      const acceptedButton = new ButtonBuilder()
        .setLabel("Accepted")
        .setStyle(ButtonStyle.Success)
        .setCustomId("appdone:" + groupId + ":" + robloxUserId + ":" + discordUserId)
        .setDisabled(true);

      const existingContainer = i.message.components?.find(component => component.type === 17);
      const existingText = (existingContainer?.components || [])
        .filter(component => component.type === 10 && typeof component.content === "string")
        .map(component => component.content)
        .join("\n") || "Application status";

      await i.message.edit({
        components: [createContainer(existingText, [
          new ActionRowBuilder().addComponents(groupButton, acceptedButton)
        ])]
      }).catch(error => console.warn("[BUTTON] Could not update accepted application message:", error.message));
    } catch (error) {
      await editReplyV2(i, "I couldn't accept the Roblox group request: " + error.message);
    }
    return true;
  }

  if (kind === "appdone") {
    await replyV2(i, "This application has already been processed.");
    return true;
  }

  return false;
}

module.exports = commands;
module.exports.handleButton = handleButton;
