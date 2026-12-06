const {
  SlashCommandBuilder,
  PermissionFlagsBits
} = require("discord.js");
const { getWarnings } = require("../lib/storage");
const { replyV2 } = require("../lib/components-v2");

module.exports = [
  {
    data: new SlashCommandBuilder()
      .setName("ping")
      .setDescription("Check whether the bot is responding."),
    async execute(interaction) {
      await replyV2(
        interaction,
        "## 🏓 Pong!\nAPI latency: **" + Math.round(interaction.client.ws.ping) + "ms**"
      );
    }
  },
  {
    data: new SlashCommandBuilder()
      .setName("help")
      .setDescription("Show the bot's available commands."),
    async execute(interaction) {
      const text = [
        "## Multifunction Bot — Commands",
        "",
        "**General**",
        "\`/ping\` — Check bot latency",
        "\`/help\` — Show this help menu",
        "\`/serverinfo\` — Show server details",
        "\`/userinfo\` — Show information about a member",
        "\`/avatar\` — Show a member's avatar",
        "\`/ticketpanel channel\` — Post the Online Support ticket panel (Manage Server)",
        "",
        "**Management**",
        "\`/embed\` — Post a custom Components V2 message with optional link buttons",
        "\`/rolebutton\` — Post a role button",
        "\`/replybutton\` — Post a private-response button",
        "\`/approveapplication\` — Approve a division application",
        "\`/denyapplication\` — Deny a division application",
        "",
        "**Moderation**",
        "\`/kick\` — Kick a member",
        "\`/ban\` — Ban a member",
        "\`/timeout\` — Timeout a member",
        "\`/warn\` — Issue a recorded warning",
        "\`/warnings\` — View a member's warnings",
        "\`/purge\` — Delete recent messages"
      ].join("\n");

      await replyV2(interaction, text);
    }
  },
  {
    data: new SlashCommandBuilder()
      .setName("serverinfo")
      .setDescription("Show information about this server."),
    async execute(interaction) {
      const guild = interaction.guild;
      const text = [
        "## " + guild.name,
        "**Server ID:** \`" + guild.id + "\`",
        "**Members:** \`" + guild.memberCount + "\`",
        "**Created:** <t:" + Math.floor(guild.createdTimestamp / 1000) + ":D>",
        guild.iconURL({ size: 256 }) ? "[Server icon](" + guild.iconURL({ size: 256 }) + ")" : ""
      ].filter(Boolean).join("\n");

      await replyV2(interaction, text);
    }
  },
  {
    data: new SlashCommandBuilder()
      .setName("userinfo")
      .setDescription("Show information about a server member.")
      .addUserOption(option => option.setName("user").setDescription("Member to inspect").setRequired(false)),
    async execute(interaction) {
      const user = interaction.options.getUser("user") ?? interaction.user;
      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      const text = [
        "## " + user.tag,
        "**User ID:** \`" + user.id + "\`",
        "**Account created:** <t:" + Math.floor(user.createdTimestamp / 1000) + ":D>",
        "**Joined server:** " + (member ? "<t:" + Math.floor(member.joinedTimestamp / 1000) + ":D>" : "Not available"),
        "[Avatar](" + user.displayAvatarURL({ size: 1024 }) + ")"
      ].join("\n");

      await replyV2(interaction, text);
    }
  },
  {
    data: new SlashCommandBuilder()
      .setName("avatar")
      .setDescription("Display a member's avatar.")
      .addUserOption(option => option.setName("user").setDescription("Member whose avatar to show").setRequired(false)),
    async execute(interaction) {
      const user = interaction.options.getUser("user") ?? interaction.user;
      await replyV2(
        interaction,
        "## " + user.username + "'s avatar\n" + user.displayAvatarURL({ size: 1024 })
      );
    }
  },
  {
    data: new SlashCommandBuilder()
      .setName("warnings")
      .setDescription("View recorded warnings for a member.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption(option => option.setName("user").setDescription("Member to inspect").setRequired(true)),
    async execute(interaction) {
      const user = interaction.options.getUser("user", true);
      const warnings = getWarnings(interaction.guildId, user.id);
      const description = warnings.length
        ? warnings.slice(-10).map((item, index) =>
            "**" + (Math.max(1, warnings.length - 10) + index + 1) + ".** " +
            item.reason + " — <@" + item.moderatorId + ">"
          ).join("\n")
        : "No warnings recorded.";

      await replyV2(
        interaction,
        "## Warnings for " + user.tag + "\n**Total:** " + warnings.length + "\n\n" + description
      );
    }
  }
];
